import { sleep } from 'k6';

export function retryWithBackoff(operation, options = {}) {
  const { attempts = 3, initialDelayMs = 500, factor = 2 } = options;
  let delay = initialDelayMs;
  let result = { response: null, body: null };

  for (let attempt = 1; attempt <= attempts; attempt++) {
    result = operation() || { response: null, body: null };
    const response = result.response;
    const body = result.body || {};
    const errorText = String(body.error || body.message || '').toLowerCase();
    const shouldRetry = response && (response.status === 409 || response.status === 429 || /conflict|unavailable|held|booked|timeout/.test(errorText));

    if (!shouldRetry || attempt === attempts) {
      return result;
    }

    sleep(delay / 1000);
    delay *= factor;
  }

  return result;
}
