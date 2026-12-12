import { FileText, Mail, Printer, RefreshCw, RotateCcw, Truck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import {
  bookOrderShipment,
  type EmailLogRecord,
  fetchOrderGstInvoice,
  fetchOrderShipmentAndLogs,
  generateOrFetchOrderGstInvoice,
  issueOrderCreditNote,
  resendInvoiceEmail,
  retryEmailDelivery,
  type ShipmentEventRecord,
  type ShipmentRecord,
  updateOrderShipmentMilestone,
} from '@/services/orderOperationsService';
import type { StoredTestOrder } from '@/services/orderService';
import type { GstInvoiceRecord } from '@/types';
import { formatCurrencyInr } from '@/utils/format';
import { openGstInvoicePrintWindow } from '@/utils/gstInvoicePrint';

interface OrderAutomationPanelProps {
  order: StoredTestOrder;
  onOrderMutated: () => Promise<void>;
}

export function OrderAutomationPanel({ order, onOrderMutated }: OrderAutomationPanelProps) {
  const [invoice, setInvoice] = useState<GstInvoiceRecord | null>(null);
  const [shipment, setShipment] = useState<ShipmentRecord | null>(null);
  const [events, setEvents] = useState<ShipmentEventRecord[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogRecord[]>([]);
  const [courierName, setCourierName] = useState(order.shippingProvider || '');
  const [awbCode, setAwbCode] = useState(order.trackingNumber || '');
  const [trackingUrl, setTrackingUrl] = useState(order.trackingUrl || '');
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOps = useCallback(async () => {
    try {
      const [inv, ops] = await Promise.all([
        fetchOrderGstInvoice(order.id),
        fetchOrderShipmentAndLogs(order.id),
      ]);
      setInvoice(inv);
      setShipment(ops.shipment);
      setEvents(ops.events);
      setEmailLogs(ops.emailLogs);
      if (ops.shipment) {
        setCourierName(ops.shipment.courierName);
        setAwbCode(ops.shipment.awbCode);
        setTrackingUrl(ops.shipment.trackingUrl);
      }
    } catch {
      // Ignore quietly if v4 migration isn't applied yet
    }
  }, [order.id]);

  useEffect(() => {
    let active = true;
    void Promise.all([fetchOrderGstInvoice(order.id), fetchOrderShipmentAndLogs(order.id)])
      .then(([inv, ops]) => {
        if (!active) return;
        setInvoice(inv);
        setShipment(ops.shipment);
        setEvents(ops.events);
        setEmailLogs(ops.emailLogs);
        if (ops.shipment) {
          setCourierName(ops.shipment.courierName);
          setAwbCode(ops.shipment.awbCode);
          setTrackingUrl(ops.shipment.trackingUrl);
        }
      })
      .catch(() => {
        // Ignore quietly if v4 migration isn't applied yet
      });
    return () => {
      active = false;
    };
  }, [order.id]);

  const handleGenerateInvoice = async () => {
    setBusy('invoice');
    setError(null);
    setFeedback(null);
    try {
      const inv = await generateOrFetchOrderGstInvoice(order.id);
      setInvoice(inv);
      setFeedback(`GST Tax Invoice ${inv.invoiceNumber} linked to order ${order.orderNumber}.`);
      await Promise.all([loadOps(), onOrderMutated()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate GST invoice.');
    } finally {
      setBusy(null);
    }
  };

  const handleResendInvoice = async () => {
    if (!invoice) return;
    setBusy('resend');
    setError(null);
    setFeedback(null);
    try {
      const res = await resendInvoiceEmail(invoice.id);
      setFeedback(res.message);
      await loadOps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend invoice email.');
    } finally {
      setBusy(null);
    }
  };

  const handleCreditNote = async () => {
    if (!invoice) return;
    setBusy('cn');
    setError(null);
    setFeedback(null);
    try {
      const res = await issueOrderCreditNote(invoice.id);
      setFeedback(res.message);
      await loadOps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to issue Credit Note.');
    } finally {
      setBusy(null);
    }
  };

  const handleBookShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('ship');
    setError(null);
    setFeedback(null);
    try {
      const s = await bookOrderShipment({
        orderId: order.id,
        courierName,
        awbCode,
        trackingUrl,
      });
      setShipment(s);
      setFeedback(`Shipment booked (${s.courierName} · AWB ${s.awbCode}).`);
      await Promise.all([loadOps(), onOrderMutated()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to book shipment.');
    } finally {
      setBusy(null);
    }
  };

  const handleMilestone = async (status: string, title: string) => {
    setBusy(`mile-${status}`);
    setError(null);
    setFeedback(null);
    try {
      await updateOrderShipmentMilestone({
        orderId: order.id,
        status,
        title,
      });
      setFeedback(`Updated shipment milestone to "${title}".`);
      await Promise.all([loadOps(), onOrderMutated()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update milestone.');
    } finally {
      setBusy(null);
    }
  };

  const handleRetryEmail = async (logId: string) => {
    setBusy(`email-${logId}`);
    setError(null);
    setFeedback(null);
    try {
      const res = await retryEmailDelivery(logId);
      setFeedback(res.sent ? 'Email retry succeeded.' : res.error || 'Email retry failed.');
      await loadOps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email retry failed.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4 border-t border-brand-border pt-4 text-xs">
      {feedback && (
        <div role="status" className="border border-brand-black bg-brand-offwhite p-2.5">
          {feedback}
        </div>
      )}
      {error && (
        <div role="alert" className="border border-red-300 bg-red-50 p-2.5 text-red-900">
          {error}
        </div>
      )}

      {/* 1. Payment & Automated GST Invoicing */}
      <section className="space-y-2 border border-brand-border bg-brand-offwhite p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-display flex items-center gap-1.5 font-extrabold uppercase text-brand-black">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Payment &amp; GST Tax Invoice</span>
          </p>
          <Badge tone={order.paymentStatus === 'paid' ? 'dark' : 'outline'}>
            {order.paymentMethod.toUpperCase()} · {order.paymentStatus}
          </Badge>
        </div>

        {invoice ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-brand-black">
                {invoice.invoiceNumber} ({invoice.status})
              </span>
              <span>
                GST: {formatCurrencyInr(invoice.taxTotalInr)} · Total:{' '}
                <strong>{formatCurrencyInr(invoice.grandTotalInr)}</strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const ok = openGstInvoicePrintWindow(invoice);
                  if (!ok) setError('Allow pop-ups to download / print the GST invoice PDF.');
                }}
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>PDF / Print</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void handleResendInvoice()}
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{busy === 'resend' ? 'Sending...' : 'Resend Invoice'}</span>
              </Button>
              {invoice.status === 'issued' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() => void handleCreditNote()}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{busy === 'cn' ? 'Issuing...' : 'Credit Note'}</span>
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-brand-muted">
              No GST Tax Invoice generated yet for this order.
            </span>
            <Button
              type="button"
              size="sm"
              disabled={busy !== null}
              onClick={() => void handleGenerateInvoice()}
            >
              {busy === 'invoice' ? 'Generating...' : 'Auto-Generate GST Invoice'}
            </Button>
          </div>
        )}
      </section>

      {/* 2. Shipping, AWB & Milestones */}
      <section className="space-y-2 border border-brand-border bg-brand-offwhite p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="font-display flex items-center gap-1.5 font-extrabold uppercase text-brand-black">
            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Shipping &amp; Tracking</span>
          </p>
          <Badge tone={shipment ? 'dark' : 'muted'}>
            {shipment ? shipment.status : order.shipmentStatus || 'unfulfilled'}
          </Badge>
        </div>

        <form
          onSubmit={(e) => void handleBookShipment(e)}
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        >
          <input
            type="text"
            value={courierName}
            onChange={(e) => setCourierName(e.target.value)}
            placeholder="Courier (e.g. Delhivery / BlueDart)"
            className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
          />
          <input
            type="text"
            value={awbCode}
            onChange={(e) => setAwbCode(e.target.value)}
            placeholder="Verified AWB / Tracking #"
            className="rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
          />
          <input
            type="url"
            value={trackingUrl}
            onChange={(e) => setTrackingUrl(e.target.value)}
            placeholder="Tracking URL (optional)"
            className="sm:col-span-2 rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs"
          />
          <div className="sm:col-span-2 flex flex-wrap gap-1.5">
            <Button type="submit" size="sm" disabled={busy !== null}>
              {busy === 'ship' ? 'Booking...' : shipment ? 'Update AWB / Carrier' : 'Book Shipment'}
            </Button>
            {shipment && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() => void handleMilestone('in_transit', 'Dispatched In Transit')}
                >
                  Mark Shipped
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() => void handleMilestone('delivered', 'Delivered to Customer')}
                >
                  Mark Delivered
                </Button>
              </>
            )}
          </div>
        </form>

        {events.length > 0 && (
          <ul className="space-y-1 border-t border-brand-border pt-2">
            {events.slice(0, 4).map((ev) => (
              <li
                key={ev.id}
                className="flex items-center justify-between text-[11px] text-brand-muted"
              >
                <span>
                  <strong className="text-brand-black">{ev.title}</strong> · {ev.source}
                </span>
                <span>{new Date(ev.occurredAt).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. Email Delivery Log */}
      {emailLogs.length > 0 && (
        <section className="space-y-2 border border-brand-border bg-brand-offwhite p-3">
          <p className="font-display font-extrabold uppercase text-brand-black">
            Email Delivery Log ({emailLogs.length})
          </p>
          <ul className="space-y-1.5">
            {emailLogs.map((log) => (
              <li
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border/60 pb-1.5"
              >
                <div>
                  <p className="font-medium text-brand-black">
                    {log.templateKey} → {log.recipientEmail}
                  </p>
                  {log.errorMessage && (
                    <p className="text-[10px] text-red-700">{log.errorMessage}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge tone={log.status === 'sent' ? 'dark' : 'outline'}>
                    {log.status} ({log.attempts}x)
                  </Badge>
                  {log.status !== 'sent' && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void handleRetryEmail(log.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xs border border-brand-black px-2 py-0.5 font-display text-[10px] font-bold uppercase hover:bg-brand-white"
                    >
                      <RefreshCw className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
