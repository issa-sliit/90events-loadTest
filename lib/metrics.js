import { Rate, Trend } from 'k6/metrics';

export const bookingSuccessRate = new Rate('booking_success_rate');
export const failedRequests = new Rate('failed_requests');
export const bookingDuration = new Trend('booking_duration');

export function recordBookingSuccess(success) {
  bookingSuccessRate.add(Boolean(success));
}

export function recordFailedRequest() {
  failedRequests.add(1);
}

export function recordBookingDuration(durationMs) {
  bookingDuration.add(durationMs);
}
