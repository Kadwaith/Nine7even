import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { handleCors, jsonResponse } from '../_shared/cors.ts';
import { getAdminClient, getAuthenticatedUser, isStaffUser } from '../_shared/supabaseAdmin.ts';

export type EmailTemplateKey =
  | 'order_confirmation'
  | 'payment_confirmed'
  | 'gst_invoice'
  | 'shipping_dispatched'
  | 'order_delivered'
  | 'admin_new_order';

interface SendTemplateInput {
  orderId?: string | null;
  invoiceId?: string | null;
  recipientEmail: string;
  recipientRole: 'customer' | 'admin';
  templateKey: EmailTemplateKey;
  idempotencyKey: string;
  subject: string;
  heading: string;
  summary: string;
  details: Array<{ label: string; value: string }>;
  ctaLabel?: string;
  ctaUrl?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMinimalEmailHtml(input: SendTemplateInput): string {
  const rows = input.details
    .map(
      (d) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e5e5;color:#666;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(
          d.label
        )}</td><td style="padding:8px 0;border-bottom:1px solid #e5e5e5;color:#0a0a0a;font-size:13px;font-weight:600;text-align:right;">${escapeHtml(
          d.value
        )}</td></tr>`
    )
    .join('');

  const cta = input.ctaUrl
    ? `<div style="margin-top:24px;"><a href="${escapeHtml(
        input.ctaUrl
      )}" style="display:inline-block;background:#0a0a0a;color:#ffffff;padding:12px 24px;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">${escapeHtml(
        input.ctaLabel || 'View Order'
      )}</a></div>`
    : '';

  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f7f7f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0a0a0a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e5;padding:32px;">
    <div style="font-size:16px;font-weight:900;letter-spacing:0.18em;text-transform:uppercase;border-bottom:2px solid #0a0a0a;padding-bottom:16px;margin-bottom:24px;">NINE7EVEN® STUDIO</div>
    <h1 style="margin:0 0 12px;font-size:20px;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;">${escapeHtml(
      input.heading
    )}</h1>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#333;">${escapeHtml(
      input.summary
    )}</p>
    <table style="width:100%;border-collapse:collapse;">${rows}</table>
    ${cta}
    <p style="margin:28px 0 0;padding-top:16px;border-top:1px solid #e5e5e5;font-size:11px;color:#777;">Quietly different. Built to outlast the noise cycle. For help, reply or visit Track Order.</p>
  </div>
</body></html>`;
}

async function dispatchToProvider(
  provider: string,
  apiKey: string,
  fromEmail: string,
  toEmail: string,
  subject: string,
  html: string
): Promise<{ messageId: string }> {
  if (provider === 'postmark') {
    const res = await fetch('https://api.postmarkapp.com/email', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Postmark-Server-Token': apiKey,
      },
      body: JSON.stringify({
        From: fromEmail,
        To: toEmail,
        Subject: subject,
        HtmlBody: html,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.Message || `Postmark HTTP ${res.status}`);
    return { messageId: String(data?.MessageID ?? '') };
  }

  if (provider === 'zeptomail') {
    const res = await fetch('https://api.zeptomail.in/v1.1/email', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: apiKey.startsWith('Zoho-enczapikey') ? apiKey : `Zoho-enczapikey ${apiKey}`,
      },
      body: JSON.stringify({
        from: { address: fromEmail },
        to: [{ email_address: { address: toEmail } }],
        subject,
        htmlbody: html,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.message || `ZeptoMail HTTP ${res.status}`);
    return { messageId: String(data?.request_id ?? '') };
  }

  // Resend default
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject,
      html,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.message || `Resend HTTP ${res.status}`);
  return { messageId: String(data?.id ?? '') };
}

export async function sendLoggedEmail(
  admin: SupabaseClient,
  input: SendTemplateInput
): Promise<{
  sent: boolean;
  skippedDuplicate?: boolean;
  status: string;
  error?: string;
  logId?: string;
}> {
  const { data: existing } = await admin
    .from('email_logs')
    .select('id, status, attempts')
    .eq('idempotency_key', input.idempotencyKey)
    .maybeSingle();

  if (existing && existing.status === 'sent') {
    return { sent: true, skippedDuplicate: true, status: 'sent', logId: existing.id };
  }

  const provider = (Deno.env.get('EMAIL_PROVIDER') ?? 'resend').toLowerCase();
  const apiKey = Deno.env.get('EMAIL_API_KEY') ?? '';
  const fromEmail = Deno.env.get('EMAIL_FROM') ?? 'NINE7EVEN <orders@nine7even.in>';
  const html = renderMinimalEmailHtml(input);

  let logId = existing?.id as string | undefined;
  const attempts = existing ? Number(existing.attempts ?? 1) + 1 : 1;

  if (!apiKey) {
    const reason = 'EMAIL_API_KEY secret is not configured in Supabase Edge Function Secrets.';
    if (logId) {
      await admin
        .from('email_logs')
        .update({
          provider: 'unconfigured',
          status: 'failed',
          attempts,
          error_message: reason,
        })
        .eq('id', logId);
    } else {
      const { data: inserted } = await admin
        .from('email_logs')
        .insert({
          order_id: input.orderId ?? null,
          invoice_id: input.invoiceId ?? null,
          recipient_email: input.recipientEmail,
          recipient_role: input.recipientRole,
          template_key: input.templateKey,
          subject: input.subject,
          provider: 'unconfigured',
          idempotency_key: input.idempotencyKey,
          status: 'failed',
          attempts,
          error_message: reason,
          payload: { details: input.details },
        })
        .select('id')
        .single();
      logId = inserted?.id;
    }
    return { sent: false, status: 'failed', error: reason, logId };
  }

  try {
    const res = await dispatchToProvider(
      provider,
      apiKey,
      fromEmail,
      input.recipientEmail,
      input.subject,
      html
    );
    const nowIso = new Date().toISOString();
    if (logId) {
      await admin
        .from('email_logs')
        .update({
          provider,
          provider_message_id: res.messageId,
          status: 'sent',
          attempts,
          error_message: '',
          sent_at: nowIso,
        })
        .eq('id', logId);
    } else {
      const { data: inserted } = await admin
        .from('email_logs')
        .insert({
          order_id: input.orderId ?? null,
          invoice_id: input.invoiceId ?? null,
          recipient_email: input.recipientEmail,
          recipient_role: input.recipientRole,
          template_key: input.templateKey,
          subject: input.subject,
          provider,
          provider_message_id: res.messageId,
          idempotency_key: input.idempotencyKey,
          status: 'sent',
          attempts,
          sent_at: nowIso,
          payload: { details: input.details },
        })
        .select('id')
        .single();
      logId = inserted?.id;
    }
    return { sent: true, status: 'sent', logId };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Email provider request failed.';
    if (logId) {
      await admin
        .from('email_logs')
        .update({ provider, status: 'failed', attempts, error_message: message })
        .eq('id', logId);
    } else {
      const { data: inserted } = await admin
        .from('email_logs')
        .insert({
          order_id: input.orderId ?? null,
          invoice_id: input.invoiceId ?? null,
          recipient_email: input.recipientEmail,
          recipient_role: input.recipientRole,
          template_key: input.templateKey,
          subject: input.subject,
          provider,
          idempotency_key: input.idempotencyKey,
          status: 'failed',
          attempts,
          error_message: message,
          payload: { details: input.details },
        })
        .select('id')
        .single();
      logId = inserted?.id;
    }
    return { sent: false, status: 'failed', error: message, logId };
  }
}

if (import.meta.main) {
  Deno.serve(async (req: Request) => {
    const cors = handleCors(req);
    if (cors) return cors;

    try {
      const admin = getAdminClient();
      const user = await getAuthenticatedUser(req);
      const body = (await req.json().catch(() => ({}))) as {
        action?: 'retry_log' | 'send_order_confirmation';
        logId?: string;
        orderId?: string;
      };

      if (body.action === 'retry_log') {
        if (!user || !(await isStaffUser(admin, user.id))) {
          return jsonResponse({ error: 'Admin permission required to retry emails.' }, 403);
        }
        const { data: logRow } = await admin
          .from('email_logs')
          .select('*')
          .eq('id', body.logId ?? '')
          .maybeSingle();
        if (!logRow) return jsonResponse({ error: 'Email log entry not found.' }, 404);

        const details = Array.isArray((logRow.payload as { details?: unknown })?.details)
          ? (logRow.payload as { details: Array<{ label: string; value: string }> }).details
          : [];

        const result = await sendLoggedEmail(admin, {
          orderId: logRow.order_id,
          invoiceId: logRow.invoice_id,
          recipientEmail: logRow.recipient_email,
          recipientRole: logRow.recipient_role,
          templateKey: logRow.template_key,
          idempotencyKey: logRow.idempotency_key,
          subject: logRow.subject,
          heading: logRow.subject,
          summary: 'Retry delivery from NINE7EVEN® Studio operations console.',
          details,
        });
        return jsonResponse(result);
      }

      // Triggered post-checkout to send customer confirmation + admin alert
      if (body.action === 'send_order_confirmation' && body.orderId) {
        const { data: order } = await admin
          .from('orders')
          .select('*')
          .eq('id', body.orderId)
          .maybeSingle();
        if (!order) return jsonResponse({ error: 'Order not found.' }, 404);

        const siteUrl = Deno.env.get('PUBLIC_SITE_URL') ?? 'https://nine7even.in';
        const custRes = await sendLoggedEmail(admin, {
          orderId: order.id,
          recipientEmail: order.customer_email,
          recipientRole: 'customer',
          templateKey: 'order_confirmation',
          idempotencyKey: `order-confirm:${order.id}`,
          subject: `Order Confirmed — ${order.order_number} | NINE7EVEN®`,
          heading: `Order ${order.order_number} Recorded`,
          summary: `Thank you, ${order.customer_name}. Your ${String(
            order.payment_method
          ).toUpperCase()} order has been registered with our studio.`,
          details: [
            { label: 'Order Number', value: String(order.order_number) },
            { label: 'Payment Method', value: String(order.payment_method).toUpperCase() },
            { label: 'Payment Status', value: String(order.payment_status) },
            { label: 'Total', value: `Rs.${Number(order.total_inr).toLocaleString('en-IN')}` },
            { label: 'Destination', value: `${order.city}, ${order.state}` },
          ],
          ctaLabel: 'Track Order Status',
          ctaUrl: `${siteUrl}/track-order?order=${encodeURIComponent(String(order.order_number))}`,
        });

        const { data: fin } = await admin
          .from('finance_settings')
          .select('admin_alert_email')
          .eq('id', 'default')
          .maybeSingle();
        const alertEmail = Deno.env.get('ADMIN_ALERT_EMAIL') || fin?.admin_alert_email || '';
        if (alertEmail && !order.is_test_order) {
          await sendLoggedEmail(admin, {
            orderId: order.id,
            recipientEmail: alertEmail,
            recipientRole: 'admin',
            templateKey: 'admin_new_order',
            idempotencyKey: `admin-order:${order.id}`,
            subject: `New Order Alert — ${order.order_number} (Rs.${order.total_inr})`,
            heading: `New ${String(order.payment_method).toUpperCase()} Order`,
            summary: `${order.customer_name} placed order ${order.order_number}.`,
            details: [
              { label: 'Customer', value: `${order.customer_name} (${order.customer_email})` },
              { label: 'Total', value: `Rs.${Number(order.total_inr).toLocaleString('en-IN')}` },
              { label: 'Payment', value: `${order.payment_method} / ${order.payment_status}` },
            ],
            ctaLabel: 'Open Admin Orders',
            ctaUrl: `${siteUrl}/admin/orders`,
          });
        }

        return jsonResponse(custRes);
      }

      return jsonResponse({ error: 'Unsupported action.' }, 400);
    } catch (err) {
      return jsonResponse(
        { error: err instanceof Error ? err.message : 'Email service error.' },
        500
      );
    }
  });
}
