import { Platform } from 'react-native';
import { Booking } from '@/types';
import {
  calculateOwnedArea,
  calculateSharePercentage,
  formatArea,
  formatCurrency,
  formatDate,
} from '@/utils/format';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPlotLabel(plotNumber?: string | null, plotId?: number): string {
  const raw = (plotNumber || '').trim();
  if (!raw) return `Plot #${plotId ?? ''}`;
  if (/^plot[\s#-]*\w+/i.test(raw)) {
    return raw.replace(/^plot\s*/i, 'Plot ');
  }
  return `Plot ${raw}`;
}

export function buildBookingInvoiceHtml(b: Booking): string {
  const invoiceNo = b.invoice_id || b.booking_ref || `BOOK-${b.id}`;
  const isProforma = !b.invoice_id;
  const totalUnits = b.total_fraction_units || 100;
  const sharePct = calculateSharePercentage(b.fraction_units, totalUnits);
  const ownedArea = calculateOwnedArea(
    b.plot_area_sqft || 0,
    b.fraction_units,
    totalUnits
  );
  const quotedNum = Number(b.quoted_amount || 0);
  const ratePerSqft = ownedArea > 0 ? quotedNum / ownedArea : 0;
  const plotLabel = formatPlotLabel(b.plot_number, b.plot);
  const projectLabel = b.project_name || 'MabRealities Land';
  const buyerName = b.username ? `@${b.username}` : `User #${b.user}`;
  const mode = b.emi_plan ? 'emi' : b.payment_mode || 'full';
  const emiMonths = b.emi_plan?.total_months || b.emi_months || 12;
  const modeLabel = mode === 'emi' ? `EMI (${emiMonths} Months)` : 'Full Payment';
  const methodLabel = (b.payment_method || 'Online').toUpperCase();

  const emiSection = b.emi_plan
    ? `
      <div class="section">
        <div class="section-title">EMI Schedule Summary</div>
        <div class="grid-3">
          <div><div class="label">Plan Status</div><div class="val">${escapeHtml(
            b.emi_plan.status.toUpperCase()
          )}</div></div>
          <div><div class="label">Installments Paid</div><div class="val">${
            b.emi_plan.paid_installments_count
          } / ${b.emi_plan.total_months}</div></div>
          <div><div class="label">Monthly Amount</div><div class="val">${escapeHtml(
            formatCurrency(b.emi_plan.monthly_amount)
          )}</div></div>
          <div><div class="label">Total Paid</div><div class="val">${escapeHtml(
            formatCurrency(b.emi_plan.total_paid_amount)
          )}</div></div>
          <div><div class="label">Remaining</div><div class="val">${escapeHtml(
            formatCurrency(
              Math.max(0, quotedNum - Number(b.emi_plan.total_paid_amount || 0))
            )
          )}</div></div>
          <div><div class="label">Next Due Date</div><div class="val">${escapeHtml(
            b.emi_plan.next_due_date ? formatDate(b.emi_plan.next_due_date) : '—'
          )}</div></div>
        </div>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(invoiceNo)} - MabRealities</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1d4d40; background: #f5f6f2; margin: 0; padding: 32px; }
    .sheet { max-width: 780px; margin: 0 auto; background: #ffffff; border: 1px solid #dce3da; border-radius: 16px; overflow: hidden; }
    .header { background: #1d4d40; color: #ffffff; padding: 28px 32px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .brand { font-size: 22px; font-weight: 700; letter-spacing: 0.5px; }
    .brand-sub { font-size: 10px; letter-spacing: 2px; color: #c6ad78; text-transform: uppercase; margin-top: 4px; }
    .inv-meta { text-align: right; }
    .inv-type { font-size: 11px; font-weight: 700; letter-spacing: 1.5px; color: #c6ad78; text-transform: uppercase; }
    .inv-no { font-size: 20px; font-weight: 700; margin-top: 4px; }
    .inv-date { font-size: 12px; opacity: 0.85; margin-top: 4px; }
    .body { padding: 28px 32px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .box { background: #f7f8f4; border: 1px solid #e7ebe4; border-radius: 12px; padding: 14px 16px; }
    .label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #5C6B62; }
    .val { font-size: 13px; font-weight: 700; color: #1d4d40; margin-top: 4px; }
    .sub { font-size: 12px; color: #5C6B62; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #5C6B62; border-bottom: 2px solid #dce3da; padding: 10px 8px; }
    td { font-size: 13px; padding: 14px 8px; border-bottom: 1px solid #e7ebe4; vertical-align: top; }
    .right { text-align: right; }
    .total-row { display: flex; justify-content: flex-end; margin-top: 16px; }
    .total-box { min-width: 260px; background: #f7f8f4; border: 1px solid #dce3da; border-radius: 12px; padding: 14px 18px; }
    .total-line { display: flex; justify-content: space-between; font-size: 12px; color: #5C6B62; margin-bottom: 6px; }
    .total-grand { display: flex; justify-content: space-between; font-size: 18px; font-weight: 700; color: #1d4d40; border-top: 1px solid #dce3da; padding-top: 8px; margin-top: 8px; }
    .section { margin-top: 22px; background: #f7f8f4; border: 1px solid #e7ebe4; border-radius: 12px; padding: 16px; }
    .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #b69d68; margin-bottom: 10px; }
    .footer { border-top: 1px solid #e7ebe4; padding: 16px 32px; font-size: 11px; color: #5C6B62; display: flex; justify-content: space-between; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .sheet { border: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">MabRealities</div>
        <div class="brand-sub">Plotted Living &amp; Registry</div>
      </div>
      <div class="inv-meta">
        <div class="inv-type">${isProforma ? 'Proforma Booking Receipt' : 'Official Payment Invoice'}</div>
        <div class="inv-no">${escapeHtml(invoiceNo)}</div>
        <div class="inv-date">Issued: ${escapeHtml(formatDate(b.updated_at || b.created_at))}</div>
      </div>
    </div>
    <div class="body">
      <div class="grid-2">
        <div class="box">
          <div class="label">Billed To</div>
          <div class="val">${escapeHtml(buyerName)} (User ID #${b.user})</div>
          ${b.user_email ? `<div class="sub">${escapeHtml(b.user_email)}</div>` : ''}
          ${b.user_phone ? `<div class="sub">${escapeHtml(b.user_phone)}</div>` : ''}
        </div>
        <div class="box">
          <div class="label">Booking &amp; Payment Info</div>
          <div class="val">Ref: ${escapeHtml(b.booking_ref || `#${b.id}`)}</div>
          <div class="sub">Status: ${escapeHtml(b.status.toUpperCase())} • Payment: ${escapeHtml((b.payment_status || 'pending').toUpperCase())}</div>
          <div class="sub">${escapeHtml(methodLabel)} • ${escapeHtml(modeLabel)}${b.reference_number ? ` • UTR: ${escapeHtml(b.reference_number)}` : ''}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Property &amp; Plot</th>
            <th>Fractional Share</th>
            <th>Area</th>
            <th class="right">Rate / sq.ft</th>
            <th class="right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <strong>${escapeHtml(projectLabel)} · ${escapeHtml(plotLabel)}</strong>
              ${b.layout_name ? `<div class="sub">${escapeHtml(b.layout_name)}</div>` : ''}
            </td>
            <td>${b.fraction_units} / ${totalUnits} units (${sharePct}%)</td>
            <td>${escapeHtml(formatArea(ownedArea))}</td>
            <td class="right">${ratePerSqft > 0 ? escapeHtml(formatCurrency(ratePerSqft)) : '—'}</td>
            <td class="right"><strong>${escapeHtml(formatCurrency(b.quoted_amount))}</strong></td>
          </tr>
        </tbody>
      </table>

      <div class="total-row">
        <div class="total-box">
          <div class="total-line"><span>Booking Date</span><span>${escapeHtml(formatDate(b.created_at))}</span></div>
          <div class="total-line"><span>Agreement Accepted</span><span>${escapeHtml(b.agreement_accepted_at ? formatDate(b.agreement_accepted_at) : 'Not accepted')}</span></div>
          <div class="total-line"><span>Lock-in End</span><span>${escapeHtml(b.lock_end_date ? formatDate(b.lock_end_date) : 'No lock-in')}</span></div>
          <div class="total-grand"><span>Total</span><span>${escapeHtml(formatCurrency(b.quoted_amount))}</span></div>
        </div>
      </div>

      ${emiSection}
    </div>
    <div class="footer">
      <span>MabRealities Fractional Plot Registry</span>
      <span>System-generated document • ${escapeHtml(invoiceNo)}</span>
    </div>
  </div>
</body>
</html>`;
}

export function printBookingInvoice(b: Booking): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'width=880,height=900');
  if (!win) return false;
  win.document.open();
  win.document.write(buildBookingInvoiceHtml(b));
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 250);
  return true;
}

export function downloadBookingInvoice(b: Booking): boolean {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return false;
  const html = buildBookingInvoiceHtml(b);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const filename = `${b.invoice_id || b.booking_ref || `booking-${b.id}`}.html`;
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}
