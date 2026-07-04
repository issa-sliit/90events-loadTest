import http from 'k6/http';
import { check } from 'k6';
import {
  AUTHORIZE_NET_API,
  AUTHORIZE_NET_LOGIN_ID,
  AUTHORIZE_NET_CLIENT_KEY,
  AUTHORIZE_NET_TRANSACTION_KEY
} from '../config/config.js';
import { safeJson } from './helpers.js';

function formatExpiry(expiry) {
  if (!expiry) return '';
  const parts = expiry.split('/').map(part => part.trim());
  if (parts.length === 2) {
    const month = parts[0].padStart(2, '0');
    const year = parts[1].length === 2 ? `20${parts[1]}` : parts[1];
    return `${month}${year}`;
  }
  const numeric = expiry.replace(/\D/g, '');
  if (numeric.length === 4) {
    return `${numeric.slice(0, 2)}20${numeric.slice(2)}`;
  }
  return numeric;
}

function buildAuthorizeNetPayload(billing) {
  const merchantAuthentication = { name: AUTHORIZE_NET_LOGIN_ID };
  if (AUTHORIZE_NET_CLIENT_KEY) {
    merchantAuthentication.clientKey = AUTHORIZE_NET_CLIENT_KEY;
  } else if (AUTHORIZE_NET_TRANSACTION_KEY) {
    merchantAuthentication.transactionKey = AUTHORIZE_NET_TRANSACTION_KEY;
  }

  return {
    securePaymentContainerRequest: {
      merchantAuthentication,
      data: {
        type: 'TOKEN',
        id: billing.id || Math.random().toString(36).slice(2),
        token: {
          cardNumber: billing.cardNumber,
          expirationDate: formatExpiry(billing.expiry),
          cardCode: billing.cvv
        }
      }
    }
  };
}

export function authorizePayment(billing) {
  const isAuthorizeNetEnabled = Boolean(
    AUTHORIZE_NET_LOGIN_ID && AUTHORIZE_NET_API &&
    (AUTHORIZE_NET_CLIENT_KEY || AUTHORIZE_NET_TRANSACTION_KEY)
  );
  if (!isAuthorizeNetEnabled) {
    const error = { response: null, body: null };
    return error;
  }

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
  const response = http.post(AUTHORIZE_NET_API, JSON.stringify(buildAuthorizeNetPayload(billing)), { headers, timeout: '12000ms' });
  const body = safeJson(response);
  // Robust parsing: handle object bodies, JSON strings, and XML fallbacks
  let parsedBody = null;
  const raw = response && response.body !== undefined ? response.body : '';
  const rawType = typeof raw;

  if (rawType === 'object' && raw !== null) {
    parsedBody = raw;
  } else if (rawType === 'string') {
    const text = raw.trim();
    // Try safeJson result first
    if (body) parsedBody = body;
    else {
      // JSON.parse if it looks like JSON
      if (text.startsWith('{') || text.startsWith('[')) {
        try {
          parsedBody = JSON.parse(text);
        } catch (e) {
          parsedBody = null;
        }
      }
    }
  } else {
    parsedBody = body || null;
  }

  let opaqueData = parsedBody?.securePaymentContainerResponse?.opaqueData || parsedBody?.opaqueData;

  // If still missing, try to extract XML <opaqueData> or <dataValue>/<dataDescriptor> from raw text
  if (!opaqueData) {
    const text = String(raw);
    const opaqueMatch = text.match(/<opaqueData>[\s\S]*?<dataDescriptor>([^<]+)<\/dataDescriptor>[\s\S]*?<dataValue>([^<]+)<\/dataValue>[\s\S]*?<\/opaqueData>/i);
    if (opaqueMatch) {
      opaqueData = {
        dataDescriptor: opaqueMatch[1],
        dataValue: opaqueMatch[2]
      };
    } else {
      const dataValueMatch = text.match(/<dataValue>([\s\S]*?)<\/dataValue>/i);
      const dataDescriptorMatch = text.match(/<dataDescriptor>([\s\S]*?)<\/dataDescriptor>/i);
      if (dataValueMatch) {
        opaqueData = {
          dataDescriptor: dataDescriptorMatch ? dataDescriptorMatch[1] : null,
          dataValue: dataValueMatch[1]
        };
      }
    }
  }

  // Extra fallback: try to find a JSON substring containing "opaqueData"
  if (!opaqueData && typeof raw === 'string') {
    const idx = raw.indexOf('"opaqueData"');
    if (idx !== -1) {
      const sub = raw.slice(idx - 1);
      try {
        const maybe = JSON.parse(sub);
        opaqueData = maybe?.opaqueData;
        if (!parsedBody) parsedBody = maybe;
      } catch (e) {
        // ignore
      }
    }
  }

  // During single-user debug, log details about the response body and extracted opaqueData
  if (String(__ENV.SINGLE_USER).toLowerCase() === 'true') {
    try {
      const bodyType = raw === null ? 'null' : typeof raw;
      console.log('authorizePayment: response.body type ->', bodyType);
      try { console.log('authorizePayment: parsedBody ->', parsedBody ? JSON.stringify(parsedBody) : '(null)'); } catch (e) {}
      try { console.log('authorizePayment: opaqueData ->', opaqueData ? JSON.stringify(opaqueData) : '(null)'); } catch (e) {}
    } catch (e) {
      // ignore logging errors
    }
  }

  const tokenized = response && response.status === 200 && opaqueData && opaqueData.dataValue;
  if (String(__ENV.SINGLE_USER).toLowerCase() === 'true') {
    try {
      console.log('authorizePayment: check ->', Boolean(tokenized), 'status=', response && response.status);
    } catch (e) {}
  }

  check(response, {
    'payment tokenized': () => tokenized
  });

  return {
    response,
    body: parsedBody || body,
    opaqueData
  };
}
