import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { beforeUserCreated, beforeUserSignedIn } from 'firebase-functions/v2/identity';
import * as logger from 'firebase-functions/logger';

initializeApp();

const SUPER_ADMIN_EMAIL = 'blanchonokreksk@gmail.com';

/**
 * 1. Blocking Auth Trigger: Automatically assigns `super_admin` custom claims
 *    whenever blanchonokreksk@gmail.com registers or signs in.
 */
export const assignSuperAdminClaimsOnCreate = beforeUserCreated((event) => {
  const email = (event.data?.email || '').trim().toLowerCase();
  if (email === SUPER_ADMIN_EMAIL) {
    logger.info('Assigning super_admin custom claims to official Super Admin', { email });
    return {
      customClaims: {
        admin: true,
        role: 'super_admin',
      },
    };
  }
  return {
    customClaims: {
      admin: false,
      role: 'user',
    },
  };
});

export const ensureSuperAdminClaimsOnSignIn = beforeUserSignedIn((event) => {
  const email = (event.data?.email || '').trim().toLowerCase();
  if (email === SUPER_ADMIN_EMAIL) {
    return {
      customClaims: {
        admin: true,
        role: 'super_admin',
      },
    };
  }
  return {};
});

/**
 * 2. Firestore Trigger: Backup automated fulfillment trigger if an order's
 *    `paymentStatus` transitions to `paid` directly in Firestore while
 *    `orderStatus` is still `pending_payment` or `verifying`.
 */
export const onOrderPaidTriggerFulfillment = onDocumentUpdated(
  'orders/{orderId}',
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    const justBecamePaid = before.paymentStatus !== 'paid' && after.paymentStatus === 'paid';
    const needsFulfillment =
      after.orderStatus === 'pending_payment' || after.orderStatus === 'verifying';

    if (!justBecamePaid || !needsFulfillment) return;

    const appUrl = process.env.APP_BASE_URL;
    const webhookSecret = process.env.SUPPLIER_WEBHOOK_SECRET;
    if (!appUrl || !webhookSecret) {
      logger.info('Order marked paid; handled by Next.js API fulfillment engine', {
        orderId: event.params.orderId,
      });
      return;
    }

    try {
      await fetch(`${appUrl}/api/admin/orders/fulfill-internal`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-secret': webhookSecret,
        },
        body: JSON.stringify({ orderId: event.params.orderId }),
      });
    } catch (err) {
      logger.error('Cloud Function fulfillment webhook error', err);
    }

    // Keep user role synced if super admin doc exists
    const db = getFirestore();
    const auth = getAuth();
    if (after.customerEmail?.toLowerCase() === SUPER_ADMIN_EMAIL && after.userId) {
      await auth.setCustomUserClaims(after.userId, { admin: true, role: 'super_admin' });
      await db.collection('users').doc(after.userId).set(
        { role: 'super_admin' },
        { merge: true }
      );
    }
  }
);
