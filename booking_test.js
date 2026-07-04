import { group, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { scenarios } from './config/scenarios.js';
import { thresholds } from './config/thresholds.js';
import { EVENT_ID, SEAT_COUNT, USER_FILE, BILLING_FILE, PAYMENT_ENABLED } from './config/config.js';
import { parseCSV } from './lib/helpers.js';
import { loginUser } from './lib/auth.js';
import { getAvailability, createBookingSession, holdSeats, createDraftOrder, finalizeBooking } from './lib/booking.js';
import { authorizePayment } from './lib/payment.js';
import { selectSeats } from './lib/seatSelector.js';
import { retryWithBackoff } from './lib/retry.js';
import * as metrics from './lib/metrics.js';

const rawUsers = open(`./${USER_FILE}`);
const rawBilling = open(`./${BILLING_FILE}`);
export const users = new SharedArray('users', () => parseCSV(rawUsers));
export const billingAccounts = new SharedArray('billingAccounts', () => parseCSV(rawBilling));

export const options = {
  scenarios,
  thresholds,
  ext: {
    loadimpact: {
      name: '90events-loadtest'
    }
  }
};

export function booking() {
  const user = users[(__VU - 1) % users.length] || users[0];
  const billing = billingAccounts[Math.floor(Math.random() * billingAccounts.length)] || billingAccounts[0];
  const transactionStart = Date.now();

  group('booking workflow', () => {
    const token = loginUser(user, { debug: __ENV.SINGLE_USER === 'true', pauseMs: __ENV.SINGLE_USER === 'true' ? 15000 : 0 });
    if (!token) {
      metrics.recordFailedRequest();
      return;
    }

    const availabilityResult = getAvailability(EVENT_ID, token);
    if (!availabilityResult?.response || availabilityResult.response.status !== 200) {
      metrics.recordFailedRequest();
      return;
    }

    const seats = selectSeats(availabilityResult.body, SEAT_COUNT);
    if (!seats.length) {
      metrics.recordFailedRequest();
      return;
    }

    const sessionResult = createBookingSession(EVENT_ID, token, user);
    const sessionId = sessionResult?.body?.id || sessionResult?.body?.bookingSessionId || sessionResult?.body?.sessionId;
    if (!sessionId) {
      metrics.recordFailedRequest();
      return;
    }

    const holdResult = retryWithBackoff(() => holdSeats(EVENT_ID, sessionId, seats, token), {
      attempts: 3,
      initialDelayMs: 500
    });
    if (!holdResult?.response || holdResult.response.status >= 400) {
      metrics.recordFailedRequest();
      return;
    }

    const draftResult = retryWithBackoff(() => createDraftOrder(EVENT_ID, sessionId, seats, token, billing), {
      attempts: 3,
      initialDelayMs: 500
    });
    if (!draftResult?.response || draftResult.response.status >= 400) {
      metrics.recordFailedRequest();
      return;
    }

    if (!PAYMENT_ENABLED) {
      metrics.recordBookingSuccess(true);
      return;
    }

    const paymentResult = authorizePayment(billing);
    const opaqueData = paymentResult?.body?.securePaymentContainerResponse?.opaqueData || paymentResult?.body?.opaqueData;
    if (!paymentResult?.response || paymentResult.response.status >= 400 || !opaqueData) {
      metrics.recordFailedRequest();
      return;
    }

    const finalizeResult = finalizeBooking(EVENT_ID, sessionId, draftResult.body?.id || draftResult.body?.draftId, opaqueData, billing, token);
    const success = Boolean(
      finalizeResult?.response &&
      finalizeResult.response.status >= 200 &&
      finalizeResult.response.status < 300 &&
      (finalizeResult.body?.orderId || finalizeResult.body?.confirmationId || finalizeResult.body?.status === 'confirmed')
    );

    metrics.recordBookingSuccess(success);
    if (!success) {
      metrics.recordFailedRequest();
    }
  });

  metrics.recordBookingDuration(Date.now() - transactionStart);
  sleep(Math.random() * 2 + 1);
}
