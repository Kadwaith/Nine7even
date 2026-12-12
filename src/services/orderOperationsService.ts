import { getSupabaseClient } from '@/lib/supabase';
import { getGstInvoiceById, mapGstInvoiceRow } from '@/services/gstService';
import type { GstInvoiceRecord } from '@/types';

export interface ShipmentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  provider: string;
  courierName: string;
  awbCode: string;
  trackingUrl: string;
  status: string;
  codAmountInr: number;
  createdAt: string;
}

export interface ShipmentEventRecord {
  id: string;
  statusCode: string;
  title: string;
  description: string;
  location: string;
  occurredAt: string;
  source: string;
}

export interface EmailLogRecord {
  id: string;
  orderId: string | null;
  invoiceId: string | null;
  recipientEmail: string;
  recipientRole: 'customer' | 'admin';
  templateKey: string;
  subject: string;
  provider: string;
  status: 'queued' | 'sent' | 'failed';
  attempts: number;
  errorMessage: string;
  sentAt: string | null;
  createdAt: string;
}

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Supabase client is not configured.');
  return supabase;
}

export async function generateOrFetchOrderGstInvoice(orderId: string): Promise<GstInvoiceRecord> {
  const supabase = requireClient();

  // Prefer Edge Function so auto-email also runs server-side when configured
  try {
    const { data, error } = await supabase.functions.invoke<{
      invoiceId?: string;
      invoice?: Record<string, unknown>;
      error?: string;
    }>('order-gst-invoice', {
      body: { action: 'generate', orderId },
    });
    if (!error && data?.invoice) {
      return mapGstInvoiceRow(data.invoice);
    }
    if (!error && data?.invoiceId) {
      const inv = await getGstInvoiceById(data.invoiceId);
      if (inv) return inv;
    }
  } catch {
    // Fallback cleanly to SQL RPC if Edge Function isn't deployed yet
  }

  const { data: invoiceId, error: rpcErr } = await supabase.rpc('generate_gst_invoice_for_order', {
    p_order_id: orderId,
    p_issue_immediately: true,
  });
  if (rpcErr || !invoiceId) {
    throw new Error(rpcErr?.message || 'Unable to generate GST invoice from this order.');
  }

  const inv = await getGstInvoiceById(String(invoiceId));
  if (!inv) throw new Error('GST invoice was generated but could not be loaded.');
  return inv;
}

export async function fetchOrderGstInvoice(orderId: string): Promise<GstInvoiceRecord | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from('gst_invoices')
    .select('*')
    .eq('order_id', orderId)
    .neq('status', 'cancelled')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? mapGstInvoiceRow(data as Record<string, unknown>) : null;
}

export async function resendInvoiceEmail(
  invoiceId: string
): Promise<{ sent: boolean; message: string }> {
  const supabase = requireClient();
  const { data, error } = await supabase.functions.invoke<{
    email?: { sent?: boolean; error?: string };
    error?: string;
  }>('order-gst-invoice', {
    body: { action: 'resend_email', invoiceId },
  });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  const sent = Boolean(data?.email?.sent);
  return {
    sent,
    message: sent
      ? 'GST Tax Invoice email delivered.'
      : data?.email?.error ||
        'Email logged as failed — check server transactional email secret configuration.',
  };
}

export async function issueOrderCreditNote(invoiceId: string): Promise<{ message: string }> {
  const supabase = requireClient();
  const { data, error } = await supabase.functions.invoke<{
    alreadyExists?: boolean;
    creditNote?: { invoice_number?: string };
    error?: string;
  }>('order-gst-invoice', {
    body: { action: 'credit_note', invoiceId },
  });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
  return {
    message: data?.alreadyExists
      ? `Credit Note ${data.creditNote?.invoice_number ?? ''} already issued.`
      : `Issued GST Credit Note ${data?.creditNote?.invoice_number ?? ''}.`,
  };
}

export async function fetchOrderShipmentAndLogs(orderId: string): Promise<{
  shipment: ShipmentRecord | null;
  events: ShipmentEventRecord[];
  emailLogs: EmailLogRecord[];
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { shipment: null, events: [], emailLogs: [] };

  const [shipRes, evtRes, logRes] = await Promise.all([
    supabase.from('shipments').select('*').eq('order_id', orderId).maybeSingle(),
    supabase
      .from('shipment_events')
      .select('*')
      .eq('order_id', orderId)
      .order('occurred_at', { ascending: false }),
    supabase
      .from('email_logs')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false }),
  ]);

  const s = shipRes.data as Record<string, unknown> | null;
  return {
    shipment: s
      ? {
          id: String(s.id),
          orderId: String(s.order_id),
          orderNumber: String(s.order_number ?? ''),
          provider: String(s.provider ?? 'manual'),
          courierName: String(s.courier_name ?? ''),
          awbCode: String(s.awb_code ?? ''),
          trackingUrl: String(s.tracking_url ?? ''),
          status: String(s.status ?? 'draft'),
          codAmountInr: Number(s.cod_amount_inr ?? 0),
          createdAt: String(s.created_at ?? ''),
        }
      : null,
    events: ((evtRes.data ?? []) as Array<Record<string, unknown>>).map((e) => ({
      id: String(e.id),
      statusCode: String(e.status_code ?? ''),
      title: String(e.title ?? ''),
      description: String(e.description ?? ''),
      location: String(e.location ?? ''),
      occurredAt: String(e.occurred_at ?? ''),
      source: String(e.source ?? 'admin'),
    })),
    emailLogs: ((logRes.data ?? []) as Array<Record<string, unknown>>).map((l) => ({
      id: String(l.id),
      orderId: (l.order_id as string | null) ?? null,
      invoiceId: (l.invoice_id as string | null) ?? null,
      recipientEmail: String(l.recipient_email ?? ''),
      recipientRole: l.recipient_role === 'admin' ? 'admin' : 'customer',
      templateKey: String(l.template_key ?? ''),
      subject: String(l.subject ?? ''),
      provider: String(l.provider ?? 'unconfigured'),
      status: (l.status as EmailLogRecord['status']) ?? 'queued',
      attempts: Number(l.attempts ?? 1),
      errorMessage: String(l.error_message ?? ''),
      sentAt: (l.sent_at as string | null) ?? null,
      createdAt: String(l.created_at ?? ''),
    })),
  };
}

export async function bookOrderShipment(input: {
  orderId: string;
  courierName?: string;
  awbCode?: string;
  trackingUrl?: string;
}): Promise<ShipmentRecord> {
  const supabase = requireClient();
  const { data, error } = await supabase.functions.invoke<{
    shipment?: Record<string, unknown>;
    error?: string;
  }>('shipping-ops', {
    body: { action: 'book_shipment', ...input },
  });
  if (error) throw new Error(error.message);
  if (data?.error || !data?.shipment) {
    throw new Error(data?.error || 'Could not book shipment.');
  }
  const s = data.shipment;
  return {
    id: String(s.id),
    orderId: String(s.order_id),
    orderNumber: String(s.order_number ?? ''),
    provider: String(s.provider ?? 'manual'),
    courierName: String(s.courier_name ?? ''),
    awbCode: String(s.awb_code ?? ''),
    trackingUrl: String(s.tracking_url ?? ''),
    status: String(s.status ?? 'booked'),
    codAmountInr: Number(s.cod_amount_inr ?? 0),
    createdAt: String(s.created_at ?? ''),
  };
}

export async function updateOrderShipmentMilestone(input: {
  orderId: string;
  status: string;
  title: string;
  description?: string;
  location?: string;
}): Promise<void> {
  const supabase = requireClient();
  const { data, error } = await supabase.functions.invoke<{ error?: string }>('shipping-ops', {
    body: { action: 'update_milestone', ...input },
  });
  if (error) throw new Error(error.message);
  if (data?.error) throw new Error(data.error);
}

export async function retryEmailDelivery(
  logId: string
): Promise<{ sent: boolean; error?: string }> {
  const supabase = requireClient();
  const { data, error } = await supabase.functions.invoke<{
    sent?: boolean;
    error?: string;
  }>('send-email', {
    body: { action: 'retry_log', logId },
  });
  if (error) throw new Error(error.message);
  return { sent: Boolean(data?.sent), error: data?.error };
}

export async function triggerOrderConfirmationEmails(orderId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.functions.invoke('send-email', {
      body: { action: 'send_order_confirmation', orderId },
    });
  } catch {
    // Non-blocking post-checkout dispatch
  }
}
