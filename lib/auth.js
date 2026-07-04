import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE_URL, LOGIN_PATH } from '../config/config.js';
import { buildJsonHeaders, safeJson } from './helpers.js';

export function loginUser(user, options = {}) {
  const { debug = false, pauseMs = 0 } = options;
  const payload = JSON.stringify({ username: user.username, password: user.password });
  if (debug) {
    console.log('login: POST', `${BASE_URL}${LOGIN_PATH}`);
    console.log('login: payload', payload);
  }

  const url = `${BASE_URL}${LOGIN_PATH}`;
  const params = buildJsonHeaders();
  // Ensure Content-Type is explicitly set for raw JSON
  params.headers = Object.assign({}, params.headers, { 'Content-Type': 'application/json' });
  const response = http.request('POST', url, payload, params);
  const body = safeJson(response);

  if (response.status !== 200 || !body) {
    console.log('login failed', response.status, body || response.body);
  }

  if (debug) {
    try {
      console.log('login: response body', JSON.stringify(body, null, 2));
    } catch (e) {
      console.log('login: response raw body', response.body);
    }
    try { console.log('login: response headers', JSON.stringify(response.headers)); } catch (e) {}
  }

  check(response, {
    'login response 200': () => response.status === 200,
    'login token received': () => Boolean(body?.accessToken || body?.token || body?.access_token || body?.jwt)
  });

  if (!body?.accessToken && !body?.token && !body?.access_token && !body?.jwt) {
    console.log('login payload response', JSON.stringify(body));
  }

  if (debug && pauseMs > 0) {
    console.log(`login: pausing for ${pauseMs}ms for inspection`);
    sleep(pauseMs / 1000);
  }

  return body?.accessToken || body?.token || body?.access_token || body?.jwt || '';
}
