import { handleCors, jsonResponse } from '../_shared/cors.ts';
import { getAdminClient } from '../_shared/supabaseAdmin.ts';
import { sendLoggedEmail } from '../send-email/index.ts';

async function verifyHmacSha256Hex(
  secret: string,
  rawBody: string,
  signatureHex: string
): Promise<boolean> {
  if (!secret || !signatureHex) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
  const expectedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (expectedHex.length !== signatureHex.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ signatureHex.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const secret = Deno.env.get('PAYMENT_WEBHOOK_SECRET') ?? '';
    const rawBody = await req.text();
    const signature =
      req.headers.get('x-razorpay-signature') ?? req.headers.get('x-webhook-signature') ?? '';

    const validSig = await verifyHmacSha256Hex(secret, rawBody, signature);
    if (!validSig) {
      return jsonResponse({ error: 'Unauthorized payment webhook signature.' }, 401);
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      orderNumber?: string;
      orderId?: string;
      paymentProvider?: string;
      paymentRef?: string;
    };

    const admin = getAdminClient();
    const orderNumber = (event.orderNumber ?? '').trim();
    const lookup = event.orderId
      ? await admin.from('orders').select('*').eq('id', event.orderId).maybeSingle()
      : await admin.from('orders').select('*').eq('order_number', orderNumber).maybeSingle();

    const order = lookup.data;
    if (!order) return jsonResponse({ error: 'Matching order not found.' }, 404);

    const eventName = (event.event ?? '').toLowerCase();
    const siteUrl = Deno.env.get('PUBLIC_SITE_URL') ?? 'https://nine7even.in';

    if (
      eventName === 'payment.captured' ||
      eventName === 'order.paid' ||
      eventName === 'payment.succeeded'
    ) {
      if (order.payment_status !== 'paid') {
        await admin
          .from('orders')
          .update({
            payment_status: 'paid',
            payment_provider: event.paymentProvider ?? order.payment_provider ?? 'gateway',
            payment_provider_ref: event.paymentRef ?? '',
            paid_at: new Date().toISOString(),
            status: order.status === 'pending' ? 'confirmed' : order.status,
          })
          .eq('id', order.id);
      }

      // Generate immutable GST Tax Invoice automatically once payment is verified
      const { data: invoiceId } = await admin.rpc('generate_gst_invoice_for_order', {
        p_order_id: order.id,
        p_issue_immediately: true,
      });

      await sendLoggedEmail(admin, {
        orderId: order.id,
        invoiceId: invoiceId ?? null,
        recipientEmail: order.customer_email,
        recipientRole: 'customer',
        templateKey: 'payment_confirmed',
        idempotencyKey: `payment-paid:${order.id}`,
        subject: `Payment Verified & Invoice Issued — ${order.order_number} | NINE7EVEN®`,
        heading: `Payment Verified — ${order.order_number}`,
        summary: `We have verified your payment for ${order.order_number}. Your order is now queued for fulfillment.`,
        details: [
          { label: 'Order Number', value: String(order.order_number) },
          { label: 'Amount Paid', value: `Rs.${Number(order.total_inr).toLocaleString('en-IN')}` },
          { label: 'Payment Ref', value: event.paymentRef || 'Verified' },
        ],
        ctaLabel: 'Track Order',
        ctaUrl: `${siteUrl}/track-order?order=${encodeURIComponent(String(order.order_number))}`,
      });

      return jsonResponse({ ok: true, orderId: order.id, paymentStatus: 'paid', invoiceId });
    }

    if (eventName === 'payment.failed') {
      await admin.from('orders').update({ payment_status: 'failed' }).eq('id', order.id);
      return jsonResponse({ ok: true, orderId: order.id, paymentStatus: 'failed' });
    }

    if (eventName === 'refund.processed') {
      await admin
        .from('orders')
        .update({ payment_status: 'refunded', status: 'cancelled' })
        .eq('id', order.id);
      return jsonResponse({ ok: true, orderId: order.id, paymentStatus: 'refunded' });
    }

    return jsonResponse({ ok: true, ignoredEvent: eventName });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Payment webhook error.' },
      500
    );
  }
});
