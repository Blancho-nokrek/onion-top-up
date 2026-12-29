import type { OrderTrackingProjection } from '@/types';
import { formatDateTime, SUPER_ADMIN_EMAIL } from '@/lib/utils';

export function downloadOrderInvoiceHtml(
  tracking: OrderTrackingProjection,
  voucherCode?: string | null
) {
  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Onion Top Up Invoice - ${tracking.orderNumber}</title>
<style>
  body { font-family: Arial, sans-serif; background:#0B0D12; color:#fff; padding:40px; }
  .box { max-width:640px; margin:0 auto; background:#131720; border:1px solid #FF6B00; border-radius:16px; padding:32px; }
  .brand { color:#FF6B00; font-size:24px; font-weight:800; }
  table { width:100%; border-collapse:collapse; margin-top:24px; }
  td { padding:10px 0; border-bottom:1px solid rgba(255,255,255,0.08); font-size:14px; }
  .right { text-align:right; font-weight:700; }
  .total { font-size:18px; color:#FF6B00; }
</style>
</head>
<body>
  <div class="box">
    <div class="brand">ONION TOP UP — OFFICIAL RECEIPT</div>
    <p style="color:#9CA3AF;font-size:12px;">24/7 Automated Gaming Top-Up Platform • Support: ${SUPER_ADMIN_EMAIL}</p>
    <table>
      <tr><td>Order Number</td><td class="right">${tracking.orderNumber}</td></tr>
      <tr><td>Date</td><td class="right">${formatDateTime(tracking.createdAt)}</td></tr>
      <tr><td>Game</td><td class="right">${tracking.gameTitle}</td></tr>
      <tr><td>Package</td><td class="right">${tracking.packageName}</td></tr>
      <tr><td>Target Player</td><td class="right">${tracking.verifiedPlayerName || tracking.maskedPlayerUid}</td></tr>
      <tr><td>Payment Method</td><td class="right">${tracking.paymentMethod.toUpperCase()} (${tracking.paymentStatus.toUpperCase()})</td></tr>
      <tr><td>Order Status</td><td class="right">${tracking.orderStatus.toUpperCase()}</td></tr>
      ${voucherCode ? `<tr><td>Digital Redeem Code / PIN</td><td class="right" style="color:#FFA94D;font-family:monospace;">${voucherCode}</td></tr>` : ''}
      <tr><td class="total">Total Paid</td><td class="right total">৳${Math.round(tracking.totalBdt)} ($${tracking.totalUsd.toFixed(2)})</td></tr>
    </table>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `OnionTopUp-Invoice-${tracking.orderNumber}.html`;
  a.click();
  URL.revokeObjectURL(url);
}
