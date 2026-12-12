import { handleCors, jsonResponse } from '../_shared/cors.ts';
import { getAdminClient, getAuthenticatedUser, isStaffUser } from '../_shared/supabaseAdmin.ts';
import { sendLoggedEmail } from '../send-email/index.ts';

type ShipmentStatus =
  | 'draft'
  | 'booked'
  | 'pickup_scheduled'
  | 'in_transit'
  | 'out_for_delivery'
  | 'delivered'
  | 'exception'
  | 'rto'
  | 'cancelled';

function verifyConstantTime(expected: string, provided: string): boolean {
  if (!expected || !provided || expected.length !== provided.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  return diff === 0;
}

function mapOrderShipmentStatus(s: ShipmentStatus): string {
  switch (s) {
    case 'booked':
    case 'pickup_scheduled':
      return 'pending_pickup';
    case 'in_transit':
      return 'in_transit';
    case 'out_for_delivery':
      return 'out_for_delivery';
    case 'delivered':
      return 'delivered';
    case 'exception':
      return 'exception';
    case 'rto':
      return 'returned';
    case 'cancelled':
      return 'cancelled';
    default:
      return 'unfulfilled';
  }
}

async function getShiprocketToken(): Promise<string> {
  const explicitToken = Deno.env.get('SHIPPING_API_TOKEN') ?? '';
  if (explicitToken) return explicitToken;
  const email = Deno.env.get('SHIPROCKET_EMAIL') ?? '';
  const password = Deno.env.get('SHIPROCKET_PASSWORD') ?? '';
  if (!email || !password) {
    throw new Error(
      'Shiprocket credentials missing (set SHIPPING_API_TOKEN or SHIPROCKET_EMAIL + SHIPROCKET_PASSWORD).'
    );
  }
  const res = await fetch('https://apiv2.shiprocket.in/v1/external/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok || !data?.token) {
    throw new Error(data?.message || `Shiprocket auth failed (HTTP ${res.status}).`);
  }
  return String(data.token);
}

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const admin = getAdminClient();
    const url = new URL(req.url);
    const body = (await req.json().catch(() => ({}))) as {
      action?:
        'book_shipment' | 'schedule_pickup' | 'update_milestone' | 'sync_tracking' | 'webhook';
      orderId?: string;
      courierName?: string;
      awbCode?: string;
      trackingUrl?: string;
      status?: ShipmentStatus;
      title?: string;
      description?: string;
      location?: string;
      orderNumber?: string;
    };

    // Webhook handler uses constant-time shared secret instead of JWT
    if (body.action === 'webhook' || url.searchParams.get('webhook') === '1') {
      const secret = Deno.env.get('SHIPPING_WEBHOOK_SECRET') ?? '';
      const provided = req.headers.get('x-webhook-signature') ?? '';
      if (!verifyConstantTime(secret, provided)) {
        return jsonResponse({ error: 'Invalid shipping webhook signature.' }, 401);
      }

      const { data: ship } = await admin
        .from('shipments')
        .select('*')
        .eq('awb_code', body.awbCode ?? '')
        .maybeSingle();
      if (!ship) return jsonResponse({ error: 'Shipment AWB not found.' }, 404);

      const nextStatus: ShipmentStatus = body.status ?? 'in_transit';
      await admin.from('shipments').update({ status: nextStatus }).eq('id', ship.id);
      await admin.from('shipment_events').insert({
        shipment_id: ship.id,
        order_id: ship.order_id,
        status_code: nextStatus,
        title: body.title || nextStatus.replace(/_/g, ' ').toUpperCase(),
        description: body.description || 'Carrier webhook scan update.',
        location: body.location || '',
        source: 'webhook',
      });

      const orderPatch: Record<string, unknown> = {
        shipment_status: mapOrderShipmentStatus(nextStatus),
      };
      if (nextStatus === 'in_transit') {
        orderPatch.status = 'shipped';
        orderPatch.shipped_at = new Date().toISOString();
      } else if (nextStatus === 'delivered') {
        orderPatch.status = 'delivered';
        orderPatch.delivered_at = new Date().toISOString();
      }
      await admin.from('orders').update(orderPatch).eq('id', ship.order_id);

      return jsonResponse({ ok: true, status: nextStatus });
    }

    // All other actions require Admin or Finance Admin JWT
    const user = await getAuthenticatedUser(req);
    if (!user || !(await isStaffUser(admin, user.id))) {
      return jsonResponse({ error: 'Admin permission required.' }, 403);
    }

    if (!body.orderId) return jsonResponse({ error: 'orderId is required.' }, 400);
    const { data: order } = await admin.from('orders').select('*').eq('id', body.orderId).single();
    if (!order) return jsonResponse({ error: 'Order not found.' }, 404);

    if (body.action === 'book_shipment') {
      const configuredProvider = (Deno.env.get('SHIPPING_PROVIDER') ?? 'manual').toLowerCase();

      // External aggregator booking (Shiprocket) — assigns AWB strictly after API confirmation
      if (configuredProvider === 'shiprocket') {
        const token = await getShiprocketToken();
        const { data: items } = await admin
          .from('order_items')
          .select('*')
          .eq('order_id', order.id);
        const billing =
          order.billing_address && typeof order.billing_address === 'object'
            ? (order.billing_address as Record<string, unknown>)
            : {};
        const shipping =
          order.shipping_address && typeof order.shipping_address === 'object'
            ? (order.shipping_address as Record<string, unknown>)
            : {};
        const sameAsBilling = order.same_as_billing !== false;
        const srRes = await fetch('https://apiv2.shiprocket.in/v1/external/orders/create/adhoc', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            order_id: order.order_number,
            order_date: String(order.created_at).slice(0, 10),
            pickup_location: Deno.env.get('SHIPROCKET_PICKUP_LOCATION') ?? 'Primary',
            billing_customer_name: String(billing.fullName ?? order.customer_name),
            billing_last_name: '',
            billing_address: String(billing.addressLine1 ?? order.address_line1),
            billing_address_2: String(billing.addressLine2 ?? order.address_line2 ?? ''),
            billing_city: String(billing.city ?? order.city),
            billing_pincode: String(billing.postalCode ?? order.postal_code),
            billing_state: String(billing.state ?? order.state),
            billing_country: String(billing.country ?? order.country ?? 'India'),
            billing_email: order.customer_email,
            billing_phone: String(billing.phone ?? order.customer_phone),
            shipping_is_billing: sameAsBilling,
            ...(sameAsBilling
              ? {}
              : {
                  shipping_customer_name: String(shipping.fullName ?? order.customer_name),
                  shipping_last_name: '',
                  shipping_address: String(shipping.addressLine1 ?? order.address_line1),
                  shipping_address_2: String(shipping.addressLine2 ?? order.address_line2 ?? ''),
                  shipping_city: String(shipping.city ?? order.city),
                  shipping_pincode: String(shipping.postalCode ?? order.postal_code),
                  shipping_state: String(shipping.state ?? order.state),
                  shipping_country: String(shipping.country ?? order.country ?? 'India'),
                  shipping_email: order.customer_email,
                  shipping_phone: String(shipping.phone ?? order.customer_phone),
                }),
            order_items: (items ?? []).map((it: Record<string, unknown>) => ({
              name: String(it.product_name ?? 'Garment'),
              sku: String(it.variant_id ?? it.product_id ?? 'N7-SKU'),
              units: Number(it.quantity ?? 1),
              selling_price: Number(it.unit_price_inr ?? 0),
            })),
            payment_method: order.payment_method === 'cod' ? 'COD' : 'Prepaid',
            sub_total: Number(order.total_inr ?? 0),
            length: 30,
            breadth: 24,
            height: 6,
            weight: 0.5,
          }),
        });
        const srData = await srRes.json();
        if (!srRes.ok || !srData?.shipment_id) {
          return jsonResponse(
            { error: srData?.message || `Shiprocket booking failed (HTTP ${srRes.status}).` },
            400
          );
        }

        const awb = String(srData.awb_code ?? '');
        const shipStatus: ShipmentStatus = awb ? 'booked' : 'draft';
        const trackUrl = awb ? `https://shiprocket.co/tracking/${encodeURIComponent(awb)}` : '';

        const { data: saved } = await admin
          .from('shipments')
          .upsert(
            {
              order_id: order.id,
              order_number: order.order_number,
              provider: 'shiprocket',
              provider_shipment_id: String(srData.shipment_id),
              provider_order_id: String(srData.order_id ?? ''),
              courier_name: String(srData.courier_name ?? ''),
              awb_code: awb,
              tracking_url: trackUrl,
              cod_amount_inr: order.payment_method === 'cod' ? order.total_inr : 0,
              status: shipStatus,
              raw_provider_payload: srData,
            },
            { onConflict: 'order_id' }
          )
          .select('*')
          .single();

        await admin
          .from('orders')
          .update({
            shipping_provider: 'shiprocket',
            tracking_number: awb,
            tracking_url: trackUrl,
            shipment_status: mapOrderShipmentStatus(shipStatus),
          })
          .eq('id', order.id);

        if (saved) {
          await admin.from('shipment_events').insert({
            shipment_id: saved.id,
            order_id: order.id,
            status_code: shipStatus,
            title: awb ? `Courier Booked (${awb})` : 'Shiprocket Order Registered',
            description: srData.courier_name
              ? `Carrier: ${srData.courier_name}`
              : 'Awaiting AWB/pickup.',
            source: 'sync',
          });
        }

        return jsonResponse({ shipment: saved });
      }

      // Manual / direct carrier booking requires explicit admin-provided AWB + courier name (never fabricated)
      const manualCourier = (body.courierName ?? '').trim();
      const manualAwb = (body.awbCode ?? '').trim();
      if (!manualCourier || !manualAwb) {
        return jsonResponse(
          {
            error:
              'External shipping provider (SHIPPING_PROVIDER=shiprocket) is not configured. Enter a verified Courier Name and Tracking/AWB number to record a manual dispatch.',
          },
          400
        );
      }

      const trackUrl = (body.trackingUrl ?? '').trim();
      const { data: saved, error: shipErr } = await admin
        .from('shipments')
        .upsert(
          {
            order_id: order.id,
            order_number: order.order_number,
            provider: 'manual',
            courier_name: manualCourier,
            awb_code: manualAwb,
            tracking_url: trackUrl,
            cod_amount_inr: order.payment_method === 'cod' ? order.total_inr : 0,
            status: 'booked',
          },
          { onConflict: 'order_id' }
        )
        .select('*')
        .single();
      if (shipErr || !saved)
        return jsonResponse({ error: shipErr?.message ?? 'Save failed.' }, 400);

      await admin
        .from('orders')
        .update({
          shipping_provider: manualCourier,
          tracking_number: manualAwb,
          tracking_url: trackUrl,
          shipment_status: 'pending_pickup',
          status: order.status === 'pending' ? 'packed' : order.status,
        })
        .eq('id', order.id);

      await admin.from('shipment_events').insert({
        shipment_id: saved.id,
        order_id: order.id,
        status_code: 'booked',
        title: `Shipment Booked via ${manualCourier}`,
        description: `AWB: ${manualAwb}`,
        source: 'admin',
      });

      return jsonResponse({ shipment: saved });
    }

    if (body.action === 'update_milestone') {
      const nextStatus: ShipmentStatus = body.status ?? 'in_transit';
      const { data: ship } = await admin
        .from('shipments')
        .select('*')
        .eq('order_id', order.id)
        .maybeSingle();
      if (!ship) {
        return jsonResponse({ error: 'Book a shipment with a verified AWB first.' }, 400);
      }

      await admin.from('shipments').update({ status: nextStatus }).eq('id', ship.id);
      await admin.from('shipment_events').insert({
        shipment_id: ship.id,
        order_id: order.id,
        status_code: nextStatus,
        title: body.title || nextStatus.replace(/_/g, ' ').toUpperCase(),
        description: body.description || '',
        location: body.location || '',
        source: 'admin',
      });

      const orderPatch: Record<string, unknown> = {
        shipment_status: mapOrderShipmentStatus(nextStatus),
      };
      if (nextStatus === 'in_transit') {
        orderPatch.status = 'shipped';
        orderPatch.shipped_at = order.shipped_at ?? new Date().toISOString();
      } else if (nextStatus === 'delivered') {
        orderPatch.status = 'delivered';
        orderPatch.delivered_at = order.delivered_at ?? new Date().toISOString();
      }
      await admin.from('orders').update(orderPatch).eq('id', order.id);

      const siteUrl = Deno.env.get('PUBLIC_SITE_URL') ?? 'https://nine7even.in';
      if (nextStatus === 'in_transit') {
        await sendLoggedEmail(admin, {
          orderId: order.id,
          recipientEmail: order.customer_email,
          recipientRole: 'customer',
          templateKey: 'shipping_dispatched',
          idempotencyKey: `shipped:${order.id}`,
          subject: `Your NINE7EVEN® Order ${order.order_number} Has Shipped`,
          heading: `Dispatched — ${order.order_number}`,
          summary: `Your pieces have left our studio via ${ship.courier_name || 'courier'}.`,
          details: [
            { label: 'Courier', value: ship.courier_name || 'Studio Dispatch' },
            { label: 'Tracking AWB', value: ship.awb_code || 'Assigned' },
            { label: 'Status', value: 'In Transit' },
          ],
          ctaLabel: 'Track Package',
          ctaUrl:
            ship.tracking_url ||
            `${siteUrl}/track-order?order=${encodeURIComponent(String(order.order_number))}`,
        });
      } else if (nextStatus === 'delivered') {
        await sendLoggedEmail(admin, {
          orderId: order.id,
          recipientEmail: order.customer_email,
          recipientRole: 'customer',
          templateKey: 'order_delivered',
          idempotencyKey: `delivered:${order.id}`,
          subject: `Delivered — Order ${order.order_number} | NINE7EVEN®`,
          heading: `Delivered — ${order.order_number}`,
          summary: 'Your NINE7EVEN® package has been marked delivered.',
          details: [
            { label: 'Order Number', value: String(order.order_number) },
            { label: 'Tracking AWB', value: ship.awb_code || 'Recorded' },
          ],
          ctaLabel: 'View Order',
          ctaUrl: `${siteUrl}/track-order?order=${encodeURIComponent(String(order.order_number))}`,
        });
      }

      return jsonResponse({ ok: true, status: nextStatus });
    }

    return jsonResponse({ error: 'Unsupported shipping action.' }, 400);
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Shipping ops error.' }, 500);
  }
});
