export const thresholds = {
  http_req_duration: ['p(95)<1500'],
  checks: ['rate>0.95'],
  booking_success_rate: ['rate>0.9'],
  failed_requests: ['rate<0.01']
};
