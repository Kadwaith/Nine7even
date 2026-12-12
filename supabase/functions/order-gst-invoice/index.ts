import { handleCors, jsonResponse } from '../_shared/cors.ts';
import { getAdminClient, getAuthenticatedUser, isStaffUser } from '../_shared/supabaseAdmin.ts';
import { sendLoggedEmail } from '../send-email/index.ts';

Deno.serve(async (req: Request) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const admin = getAdminClient();
    const user = await getAuthenticatedUser(req);
    const serviceToken = req.headers.get('x-internal-service-key') ?? '';
    const isInternal = Boolean(
      serviceToken && serviceToken === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    );

    if (!isInternal && (!user || !(await isStaffUser(admin, user.id)))) {
      return jsonResponse({ error: 'Admin or Finance Admin permission required.' }, 403);
    }

    const body = (await req.json().catch(() => ({}))) as {
      action?: 'generate' | 'credit_note' | 'resend_email';
      orderId?: string;
      invoiceId?: string;
    };

    const action = body.action ?? 'generate';

    if (action === 'generate') {
      if (!body.orderId) return jsonResponse({ error: 'orderId is required.' }, 400);

      const { data: invoiceId, error: rpcErr } = await admin.rpc('generate_gst_invoice_for_order', {
        p_order_id: body.orderId,
        p_issue_immediately: true,
      });
      if (rpcErr || !invoiceId) {
        return jsonResponse({ error: rpcErr?.message ?? 'Could not generate GST invoice.' }, 400);
      }

      const { data: inv } = await admin
        .from('gst_invoices')
        .select('*')
        .eq('id', invoiceId)
        .single();
      const { data: fin } = await admin
        .from('finance_settings')
        .select('auto_email_invoice')
        .eq('id', 'default')
        .maybeSingle();

      let emailResult: { sent: boolean; status: string; error?: string } | null = null;
      if (inv && inv.customer_email && (fin?.auto_email_invoice ?? true)) {
        const siteUrl = Deno.env.get('PUBLIC_SITE_URL') ?? 'https://nine7even.in';
        emailResult = await sendLoggedEmail(admin, {
          orderId: inv.order_id,
          invoiceId: inv.id,
          recipientEmail: inv.customer_email,
          recipientRole: 'customer',
          templateKey: 'gst_invoice',
          idempotencyKey: `gst-invoice:${inv.id}`,
          subject: `Tax Invoice ${inv.invoice_number} for Order ${inv.order_number} | NINE7EVEN®`,
          heading: `GST Tax Invoice ${inv.invoice_number}`,
          summary: `Your official GST Tax Invoice for order ${inv.order_number} is attached below.`,
          details: [
            { label: 'Invoice Number', value: String(inv.invoice_number) },
            { label: 'Order Number', value: String(inv.order_number) },
            { label: 'Issue Date', value: String(inv.issue_date) },
            {
              label: 'Taxable Value',
              value: `Rs.${Number(inv.taxable_value_total_inr).toFixed(2)}`,
            },
            { label: 'Total GST', value: `Rs.${Number(inv.tax_total_inr).toFixed(2)}` },
            { label: 'Grand Total', value: `Rs.${Number(inv.grand_total_inr).toFixed(2)}` },
          ],
          ctaLabel: 'View Order & Account',
          ctaUrl: `${siteUrl}/account`,
        });

        await admin
          .from('gst_invoices')
          .update({
            email_delivery_status: emailResult.sent ? 'sent' : 'failed',
            emailed_at: emailResult.sent ? new Date().toISOString() : inv.emailed_at,
            email_retry_count: Number(inv.email_retry_count ?? 0) + 1,
            email_last_error: emailResult.error ?? '',
          })
          .eq('id', inv.id);
      }

      return jsonResponse({ invoiceId, invoice: inv, email: emailResult });
    }

    if (action === 'resend_email') {
      if (!body.invoiceId) return jsonResponse({ error: 'invoiceId is required.' }, 400);
      const { data: inv } = await admin
        .from('gst_invoices')
        .select('*')
        .eq('id', body.invoiceId)
        .single();
      if (!inv) return jsonResponse({ error: 'Invoice not found.' }, 404);
      if (!inv.customer_email)
        return jsonResponse({ error: 'Invoice has no customer email.' }, 400);

      const retryNum = Number(inv.email_retry_count ?? 0) + 1;
      const siteUrl = Deno.env.get('PUBLIC_SITE_URL') ?? 'https://nine7even.in';
      const emailResult = await sendLoggedEmail(admin, {
        orderId: inv.order_id,
        invoiceId: inv.id,
        recipientEmail: inv.customer_email,
        recipientRole: 'customer',
        templateKey: 'gst_invoice',
        idempotencyKey: `gst-invoice:${inv.id}:retry-${retryNum}`,
        subject: `Tax Invoice ${inv.invoice_number} for Order ${inv.order_number} | NINE7EVEN®`,
        heading: `GST Tax Invoice ${inv.invoice_number}`,
        summary: `Copy of your GST Tax Invoice for order ${inv.order_number}.`,
        details: [
          { label: 'Invoice Number', value: String(inv.invoice_number) },
          { label: 'Order Number', value: String(inv.order_number) },
          { label: 'Grand Total', value: `Rs.${Number(inv.grand_total_inr).toFixed(2)}` },
        ],
        ctaLabel: 'View Account',
        ctaUrl: `${siteUrl}/account`,
      });

      await admin
        .from('gst_invoices')
        .update({
          email_delivery_status: emailResult.sent ? 'sent' : 'failed',
          emailed_at: emailResult.sent ? new Date().toISOString() : inv.emailed_at,
          email_retry_count: retryNum,
          email_last_error: emailResult.error ?? '',
        })
        .eq('id', inv.id);

      return jsonResponse({ invoiceId: inv.id, email: emailResult });
    }

    if (action === 'credit_note') {
      if (!body.invoiceId) return jsonResponse({ error: 'invoiceId is required.' }, 400);
      const { data: orig } = await admin
        .from('gst_invoices')
        .select('*')
        .eq('id', body.invoiceId)
        .single();
      if (!orig) return jsonResponse({ error: 'Original invoice not found.' }, 404);

      const { data: existingCn } = await admin
        .from('gst_invoices')
        .select('*')
        .eq('parent_invoice_id', orig.id)
        .eq('invoice_type', 'credit_note')
        .maybeSingle();
      if (existingCn) return jsonResponse({ creditNote: existingCn, alreadyExists: true });

      const { data: fin } = await admin
        .from('finance_settings')
        .select('financial_year_label, next_invoice_seq')
        .eq('id', 'default')
        .single();
      const seq = Number(fin?.next_invoice_seq ?? 1);
      await admin
        .from('finance_settings')
        .update({ next_invoice_seq: seq + 1 })
        .eq('id', 'default');

      const fy = (fin?.financial_year_label ?? '').trim();
      const cnNumber = fy
        ? `CN/${fy}/${String(seq).padStart(4, '0')}`
        : `CN/${String(seq).padStart(4, '0')}`;

      const { data: created, error: insErr } = await admin
        .from('gst_invoices')
        .insert({
          invoice_number: cnNumber,
          invoice_type: 'credit_note',
          parent_invoice_id: orig.id,
          order_id: orig.order_id,
          order_number: orig.order_number,
          financial_year: orig.financial_year,
          seller_snapshot: orig.seller_snapshot,
          customer_name: orig.customer_name,
          customer_email: orig.customer_email,
          customer_gstin: orig.customer_gstin,
          billing_address: orig.billing_address,
          place_of_supply_state: orig.place_of_supply_state,
          place_of_supply_code: orig.place_of_supply_code,
          supply_type: orig.supply_type,
          pricing_mode: orig.pricing_mode,
          line_items: orig.line_items,
          shipping_inr: orig.shipping_inr,
          shipping_taxable: orig.shipping_taxable,
          shipping_sac_code: orig.shipping_sac_code,
          shipping_gst_rate_percent: orig.shipping_gst_rate_percent,
          shipping_tax_inr: orig.shipping_tax_inr,
          taxable_value_total_inr: orig.taxable_value_total_inr,
          cgst_total_inr: orig.cgst_total_inr,
          sgst_total_inr: orig.sgst_total_inr,
          igst_total_inr: orig.igst_total_inr,
          tax_total_inr: orig.tax_total_inr,
          discount_total_inr: orig.discount_total_inr,
          grand_total_inr: orig.grand_total_inr,
          status: 'issued',
          notes: `GST Credit Note against Tax Invoice ${orig.invoice_number}`,
          issued_at: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (insErr) return jsonResponse({ error: insErr.message }, 400);

      await admin.from('gst_invoices').update({ status: 'credited' }).eq('id', orig.id);
      return jsonResponse({ creditNote: created });
    }

    return jsonResponse({ error: 'Unsupported action.' }, 400);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Invoice automation error.' },
      500
    );
  }
});
