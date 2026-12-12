import type { GstInvoiceRecord } from '@/types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function openGstInvoicePrintWindow(inv: GstInvoiceRecord): boolean {
  const win = window.open('', '_blank', 'width=960,height=800');
  if (!win) return false;

  const docLabel = inv.invoiceType === 'credit_note' ? 'GST CREDIT NOTE' : 'TAX INVOICE';
  const lineRows = inv.lineItems
    .map(
      (l, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${escapeHtml(l.description)}</td>
        <td>${escapeHtml(l.hsnSac || '—')}</td>
        <td style="text-align:right">${Number(l.qty ?? 1)}</td>
        <td style="text-align:right">₹${Number(l.unitPriceInr ?? 0).toFixed(2)}</td>
        <td style="text-align:right">₹${Number(l.taxableValueInr ?? 0).toFixed(2)}</td>
        <td style="text-align:right">${Number(l.gstRatePercent ?? 0)}%</td>
        <td style="text-align:right">${inv.supplyType === 'intra_state' ? `₹${Number(l.cgstInr ?? 0).toFixed(2)}` : '—'}</td>
        <td style="text-align:right">${inv.supplyType === 'intra_state' ? `₹${Number(l.sgstInr ?? 0).toFixed(2)}` : '—'}</td>
        <td style="text-align:right">${inv.supplyType === 'inter_state' ? `₹${Number(l.igstInr ?? 0).toFixed(2)}` : '—'}</td>
        <td style="text-align:right"><strong>₹${Number(l.lineTotalInr ?? 0).toFixed(2)}</strong></td>
      </tr>`
    )
    .join('');

  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docLabel)} ${escapeHtml(inv.invoiceNumber)}</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 32px; font-size: 12px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #111; padding-bottom: 16px; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
    .box { border: 1px solid #ccc; padding: 12px; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #ccc; padding: 6px 8px; }
    th { background: #f4f4f4; font-size: 11px; text-transform: uppercase; text-align: left; }
    .totals { width: 320px; margin-left: auto; margin-top: 16px; }
    .totals td { border: 1px solid #ccc; padding: 6px 8px; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  <button onclick="window.print()" style="margin-bottom:16px;padding:8px 16px;background:#111;color:#fff;border:none;cursor:pointer;">Print / Save as PDF</button>
  <div class="header">
    <div>
      <h1 style="margin:0;font-size:20px;">${escapeHtml(inv.sellerSnapshot.tradeName || inv.sellerSnapshot.legalName)}</h1>
      <div>${escapeHtml(inv.sellerSnapshot.legalName)}</div>
      <div>GSTIN: <strong>${escapeHtml(inv.sellerSnapshot.gstin || '—')}</strong>${inv.sellerSnapshot.pan ? ` · PAN: ${escapeHtml(inv.sellerSnapshot.pan)}` : ''}</div>
      <div>${escapeHtml(inv.sellerSnapshot.registeredAddress)}</div>
      <div>State: ${escapeHtml(inv.sellerSnapshot.registeredState)} (${escapeHtml(inv.sellerSnapshot.registeredStateCode)})</div>
    </div>
    <div style="text-align:right">
      <h2 style="margin:0;font-size:18px;">${escapeHtml(docLabel)}</h2>
      <div>Invoice #: <strong>${escapeHtml(inv.invoiceNumber)}</strong></div>
      <div>Issue Date: ${escapeHtml(inv.issueDate)}</div>
      <div>Status: ${escapeHtml(inv.status.toUpperCase())}</div>
      ${inv.orderNumber ? `<div>Order Ref: ${escapeHtml(inv.orderNumber)}</div>` : ''}
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <strong>Billed To:</strong><br/>
      ${escapeHtml(inv.customerName)}<br/>
      ${inv.customerGstin ? `Customer GSTIN: <strong>${escapeHtml(inv.customerGstin)}</strong><br/>` : ''}
      ${inv.customerEmail ? `${escapeHtml(inv.customerEmail)}<br/>` : ''}
      ${escapeHtml(inv.billingAddress)}
    </div>
    <div class="box">
      <strong>Supply &amp; Tax Basis:</strong><br/>
      Place of Supply: ${escapeHtml(inv.placeOfSupplyState)} (${escapeHtml(inv.placeOfSupplyCode)})<br/>
      Supply Type: ${inv.supplyType === 'intra_state' ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)'}<br/>
      Pricing Mode: ${inv.pricingMode === 'tax_inclusive' ? 'Tax-Inclusive' : 'Tax-Exclusive'}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th><th>Item Description</th><th>HSN/SAC</th><th>Qty</th><th>Rate</th><th>Taxable</th><th>GST %</th><th>CGST</th><th>SGST</th><th>IGST</th><th>Total</th>
      </tr>
    </thead>
    <tbody>
      ${lineRows}
      ${
        inv.shippingInr > 0
          ? `
      <tr>
        <td>—</td><td>Shipping &amp; Handling</td><td>${escapeHtml(inv.shippingSacCode || '996812')}</td>
        <td style="text-align:right">1</td><td style="text-align:right">₹${inv.shippingInr.toFixed(2)}</td>
        <td style="text-align:right">₹${(inv.pricingMode === 'tax_inclusive' ? Math.max(0, inv.shippingInr - inv.shippingTaxInr) : inv.shippingInr).toFixed(2)}</td>
        <td style="text-align:right">${inv.shippingTaxable ? inv.shippingGstRatePercent : 0}%</td>
        <td colspan="3" style="text-align:right">Shipping Tax: ₹${inv.shippingTaxInr.toFixed(2)}</td>
        <td style="text-align:right"><strong>₹${(inv.pricingMode === 'tax_inclusive' ? inv.shippingInr : inv.shippingInr + inv.shippingTaxInr).toFixed(2)}</strong></td>
      </tr>`
          : ''
      }
    </tbody>
  </table>
  <table class="totals">
    <tr><td>Total Taxable Value</td><td style="text-align:right">₹${inv.taxableValueTotalInr.toFixed(2)}</td></tr>
    <tr><td>Total CGST</td><td style="text-align:right">₹${inv.cgstTotalInr.toFixed(2)}</td></tr>
    <tr><td>Total SGST</td><td style="text-align:right">₹${inv.sgstTotalInr.toFixed(2)}</td></tr>
    <tr><td>Total IGST</td><td style="text-align:right">₹${inv.igstTotalInr.toFixed(2)}</td></tr>
    <tr><td><strong>Total GST Tax</strong></td><td style="text-align:right"><strong>₹${inv.taxTotalInr.toFixed(2)}</strong></td></tr>
    <tr><td><strong>Grand Total</strong></td><td style="text-align:right"><strong>₹${inv.grandTotalInr.toFixed(2)}</strong></td></tr>
  </table>
  <p style="margin-top:24px;color:#555;font-size:11px;">${escapeHtml(inv.notes || '')}</p>
</body>
</html>`);
  win.document.close();
  return true;
}
