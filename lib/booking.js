import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL, VENUE_ID } from '../config/config.js';
import { buildJsonHeaders, safeJson } from './helpers.js';

function postJson(url, payload, token) {
  const response = http.post(url, JSON.stringify(payload), buildJsonHeaders(token));
  return {
    response,
    body: safeJson(response)
  };
}

function normalizeSeatPayload(seats) {
  if (!Array.isArray(seats)) {
    return [];
  }
  return seats
    .map(seat => ({
      seatId: seat.seatId || seat.id || seat.code || seat.ticketId || seat.ticket_id,
      ticketId: seat.ticketId || seat.ticket_id || seat.seatId || seat.id || seat.code,
      label: seat.label || seat.code || seat.seatId || seat.id || seat.ticketId
    }))
    .filter(seat => seat.seatId);
}

export function getAvailability(eventId, token) {
  const url = `${BASE_URL}/events/${eventId}/availability`;
  const response = http.get(url, buildJsonHeaders(token));
  check(response, {
    'availability fetched': () => response.status === 200
  });
  return {
    response,
    body: safeJson(response)
  };
}

export function createBookingSession(eventId, token, user) {
  const url = `${BASE_URL}/events/${eventId}/booking-sessions`;
  const result = postJson(url, {
    eventId,
    customer: {
      email: user.email,
      displayName: user.displayName || user.email
    },
    context: {
      source: 'k6'
    }
  }, token);

  check(result.response, {
    'booking session created': () => result.response.status === 201 || result.response.status === 200
  });

  return result;
}

let _seatMapCache = null;
export function getSeatMap(token) {
  if (_seatMapCache) return _seatMapCache;
  try {
    const url = `${BASE_URL}/venues/${VENUE_ID}/seat-map`;
    const response = http.get(url, buildJsonHeaders(token));
    const body = safeJson(response);
    const map = {};
    if (body && Array.isArray(body.seats)) {
      body.seats.forEach(s => {
        const label = s.label || s.code || s.seatLabel;
        const id = s.seatId || s.id || s.ticketId;
        if (label && id) map[label] = id;
      });
    }
    _seatMapCache = map;
    return map;
  } catch (e) {
    return {};
  }
}

export function holdSeats(eventId, sessionId, seats, token) {
  const url = `${BASE_URL}/events/${eventId}/booking-sessions/${sessionId}/holds`;
  // map labels to seatId using seat-map when available
  const seatMap = getSeatMap(token);
  const normalized = normalizeSeatPayload(seats).map(s => {
    const mappedId = seatMap[s.label] || s.seatId || s.ticketId;
    return {
      seatId: mappedId,
      ticketId: s.ticketId,
      label: s.label
    };
  }).filter(s => s.seatId || s.ticketId);

  const seat = normalized[0] || {};
  const payload = {
    sessionId,
    seatId: seat.seatId,
    ticketId: seat.ticketId || seat.seatId
  };
  const result = postJson(url, payload, token);

  check(result.response, {
    'seat hold response': () => result.response.status === 200 || result.response.status === 201
  });

  return result;
}

export function createDraftOrder(eventId, sessionId, seats, token, billing) {
  const url = `${BASE_URL}/events/${eventId}/booking-sessions/${sessionId}/draft-order`;
  const response = http.get(url, buildJsonHeaders(token));
  const result = {
    response,
    body: safeJson(response)
  };

  check(result.response, {
    'draft order fetched': () => result.response.status === 200
  });

  return result;
}

export function finalizeBooking(eventId, sessionId, draftId, opaqueData, billing, token) {
  const url = `${BASE_URL}/events/${eventId}/booking-sessions/${sessionId}/finalize`;
  const nameParts = (billing.cardHolder || '').trim().split(/\s+/);
  const firstName = billing.firstName || nameParts.shift() || 'Test';
  const lastName = billing.lastName || nameParts.join(' ') || 'Card';
  const payload = {
    opaqueDataDescriptor: opaqueData?.dataDescriptor || opaqueData?.descriptor,
    opaqueDataValue: opaqueData?.dataValue || opaqueData?.value,
    billingInfo: {
      firstName,
      lastName,
      address: billing.address || '123 Test St',
      city: billing.city || 'Test City',
      state: billing.state || 'CA',
      zip: billing.zip || '90001',
      country: billing.country || 'US'
    }
  };

  if (draftId) {
    payload.draftId = draftId;
  }

  const result = postJson(url, payload, token);

  if (String(__ENV.SINGLE_USER).toLowerCase() === 'true') {
    try {
      console.log('finalizeBooking: POST', url);
      try { console.log('finalizeBooking: payload ->', JSON.stringify(payload)); } catch (e) {}
      try { console.log('finalizeBooking: response.status ->', result.response && result.response.status); } catch (e) {}
      try { console.log('finalizeBooking: response.body ->', result.response && result.response.body ? String(result.response.body) : '(empty)'); } catch (e) {}
      try { console.log('finalizeBooking: parsed body ->', result.body ? JSON.stringify(result.body) : '(null)'); } catch (e) {}
    } catch (e) {}
  }

  // If finalization fails, log the response for diagnosis
  if (!(result.response && (result.response.status === 200 || result.response.status === 201))) {
    try {
      console.log('finalizeBooking: FAILED status ->', result.response && result.response.status);
      try { console.log('finalizeBooking: FAILED body ->', result.response && result.response.body ? String(result.response.body) : '(empty)'); } catch (e) {}
      try { console.log('finalizeBooking: FAILED parsed ->', result.body ? JSON.stringify(result.body) : '(null)'); } catch (e) {}
    } catch (e) {}
  }

  check(result.response, {
    'booking finalized': () => result.response.status === 200 || result.response.status === 201
  });

  return result;
}
