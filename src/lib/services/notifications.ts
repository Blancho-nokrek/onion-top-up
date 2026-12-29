import nodemailer from 'nodemailer';
import type { Order } from '@/types';
import { formatPrice, SUPER_ADMIN_EMAIL } from '@/lib/utils';

export type NotificationEvent =
  | 'order_created'
  | 'payment_verified'
  | 'order_delivered'
  | 'order_failed_refunded'
  | 'admin_manual_payment_alert';

interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

function buildBrandedHtml(title: string, subtitle: string, bodyHtml: string): string {
  return `
  <div style="font-family:'Inter',Arial,sans-serif;background-color:#0B0D12;color:#FFFFFF;padding:32px 16px;">
    <div style="max-width:580px;margin:0 auto;background-color:#131720;border:1px solid rgba(255,107,0,0.3);border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#FF6B00 0%,#FF8C00 100%);padding:22px 28px;">
        <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#FFFFFF;">ONION TOP UP</div>
        <div style="font-size:12px;color:#FFF7ED;margin-top:4px;">24/7 Instant Automated Gaming Top-Up Platform</div>
      </div>
      <div style="padding:28px;">
        <h2 style="margin:0 0 6px;font-size:20px;color:#FFFFFF;">${title}</h2>
        <p style="margin:0 0 20px;font-size:14px;color:#9CA3AF;">${subtitle}</p>
        ${bodyHtml}
        <hr style="border:none;border-top:1px solid #242C3D;margin:24px 0;" />
        <p style="margin:0;font-size:12px;color:#9CA3AF;line-height:1.6;">
          Need help? Reply directly or contact our 24/7 support desk at
          <a href="mailto:${SUPER_ADMIN_EMAIL}" style="color:#FFA94D;text-decoration:none;">${SUPER_ADMIN_EMAIL}</a>.
        </p>
      </div>
    </div>
  </div>`;
}

function buildOrderSummaryTable(order: Order): string {
  const voucherRow = order.fulfillment?.voucherCode
    ? `<tr>
        <td style="padding:10px 0;color:#9CA3AF;">Redeem Voucher / PIN:</td>
        <td style="padding:10px 0;text-align:right;font-family:monospace;font-weight:700;color:#FFA94D;font-size:15px;">${order.fulfillment.voucherCode}</td>
      </tr>`
    : '';

  return `
  <table style="width:100%;border-collapse:collapse;font-size:14px;background:#0B0D12;border-radius:12px;padding:16px;">
    <tr>
      <td style="padding:10px 14px;color:#9CA3AF;">Order Number:</td>
      <td style="padding:10px 14px;text-align:right;font-weight:700;color:#FFFFFF;">${order.orderNumber}</td>
    </tr>
    <tr>
      <td style="padding:10px 14px;color:#9CA3AF;">Game & Package:</td>
      <td style="padding:10px 14px;text-align:right;color:#FFFFFF;">${order.gameTitle} — ${order.packageName}</td>
    </tr>
    <tr>
      <td style="padding:10px 14px;color:#9CA3AF;">Player Target:</td>
      <td style="padding:10px 14px;text-align:right;color:#FFFFFF;">${order.playerUid}${order.zoneId ? ` (${order.zoneId})` : ''}${order.verifiedPlayerName ? ` • ${order.verifiedPlayerName}` : ''}</td>
    </tr>
    <tr>
      <td style="padding:10px 14px;color:#9CA3AF;">Payment Method:</td>
      <td style="padding:10px 14px;text-align:right;color:#FFA94D;text-transform:uppercase;font-weight:600;">${order.paymentMethod}${order.trxId ? ` (TrxID: ${order.trxId})` : ''}</td>
    </tr>
    <tr>
      <td style="padding:10px 14px;color:#9CA3AF;">Total Paid:</td>
      <td style="padding:10px 14px;text-align:right;font-weight:700;color:#FF6B00;">${formatPrice(order.totalBdt, 'BDT')} ($${order.totalUsd.toFixed(2)})</td>
    </tr>
    ${voucherRow}
  </table>`;
}

async function dispatchEmail({ to, subject, html }: EmailPayload): Promise<boolean> {
  const fromName = process.env.EMAIL_FROM_NAME || 'Onion Top Up';
  const fromAddress = process.env.EMAIL_FROM_ADDRESS || SUPER_ADMIN_EMAIL;
  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER || SUPER_ADMIN_EMAIL;
  const smtpPass = process.env.SMTP_PASS;
  const resendApiKey = process.env.RESEND_API_KEY;

  try {
    // Option A: Nodemailer SMTP (Configured for blanchonokreksk@gmail.com)
    if (smtpHost && smtpPass && smtpPass !== 'your_16_char_gmail_app_password') {
      const port = Number(process.env.SMTP_PORT || 465);
      const secure = process.env.SMTP_SECURE !== 'false';
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      await transporter.sendMail({
        from: `"${fromName}" <${fromAddress}>`,
        to,
        replyTo: SUPER_ADMIN_EMAIL,
        subject,
        html,
      });
      return true;
    }

    // Option B: Resend HTTP API Fallback
    if (resendApiKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `${fromName} <${fromAddress}>`,
          to: [to],
          reply_to: SUPER_ADMIN_EMAIL,
          subject,
          html,
        }),
      });
      return res.ok;
    }

    // Graceful log in development when SMTP credentials are not yet set
    console.info(`[OnionTopUp Notification Simulated] To: ${to} | Subject: ${subject}`);
    return true;
  } catch (err) {
    console.error('[OnionTopUp Notification Error]', err);
    return false;
  }
}

export async function sendOrderNotification(
  event: NotificationEvent,
  order: Order
): Promise<void> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const trackUrl = `${appUrl}/track-order?order=${encodeURIComponent(order.orderNumber)}`;
  const adminEmail = process.env.ADMIN_ALERT_EMAIL || SUPER_ADMIN_EMAIL;

  const ctaButton = `
    <div style="margin-top:22px;text-align:center;">
      <a href="${trackUrl}" style="display:inline-block;background:linear-gradient(135deg,#FF6B00,#FF8C00);color:#FFFFFF;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:10px;font-size:14px;">
        Track Order Live
      </a>
    </div>`;

  if (event === 'order_created' && order.customerEmail) {
    await dispatchEmail({
      to: order.customerEmail,
      subject: `[Onion Top Up] Order Received — ${order.orderNumber}`,
      html: buildBrandedHtml(
        'Order Received!',
        `We have logged your ${order.gameTitle} top-up request.`,
        `${buildOrderSummaryTable(order)}${ctaButton}`
      ),
    });
  }

  if (event === 'payment_verified' && order.customerEmail) {
    await dispatchEmail({
      to: order.customerEmail,
      subject: `[Onion Top Up] Payment Verified — Delivering ${order.orderNumber}`,
      html: buildBrandedHtml(
        'Payment Confirmed — Auto-Delivering Now',
        'Our automated fulfillment engine is sending your currency right now.',
        `${buildOrderSummaryTable(order)}${ctaButton}`
      ),
    });
  }

  if (event === 'order_delivered' && order.customerEmail) {
    await dispatchEmail({
      to: order.customerEmail,
      subject: `[Onion Top Up] Delivered! ${order.packageName} (${order.orderNumber})`,
      html: buildBrandedHtml(
        'Top-Up Delivered Instantly!',
        `Your ${order.packageName} for ${order.gameTitle} has been credited.`,
        `${buildOrderSummaryTable(order)}${ctaButton}`
      ),
    });
  }

  if (event === 'order_failed_refunded' && order.customerEmail) {
    const refundNote = order.refundedToWallet
      ? `<p style="color:#FFA94D;font-size:14px;margin-top:16px;">Your full payment of <strong>${formatPrice(order.totalBdt, 'BDT')}</strong> has been automatically refunded to your <strong>Onion Wallet</strong> for instant reuse.</p>`
      : `<p style="color:#FFA94D;font-size:14px;margin-top:16px;">Our support team at ${SUPER_ADMIN_EMAIL} has been alerted to assist with your refund.</p>`;

    await dispatchEmail({
      to: order.customerEmail,
      subject: `[Onion Top Up] Fulfillment Issue & Refund Update — ${order.orderNumber}`,
      html: buildBrandedHtml(
        'Order Fulfillment Update',
        'We encountered a supplier issue while delivering your package.',
        `${buildOrderSummaryTable(order)}${refundNote}${ctaButton}`
      ),
    });
  }

  if (event === 'admin_manual_payment_alert') {
    await dispatchEmail({
      to: adminEmail,
      subject: `[ADMIN ACTION] Pending ${order.paymentMethod.toUpperCase()} Verification — ${order.orderNumber}`,
      html: buildBrandedHtml(
        'Manual Payment Verification Required',
        `A customer submitted a ${order.paymentMethod.toUpperCase()} (${order.paymentMode}) payment.`,
        `${buildOrderSummaryTable(order)}
        <div style="margin-top:20px;text-align:center;">
          <a href="${appUrl}/admin" style="display:inline-block;background:#FF6B00;color:#FFFFFF;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:10px;font-size:14px;">
            Open Admin Dashboard to Approve
          </a>
        </div>`
      ),
    });
  }
}
