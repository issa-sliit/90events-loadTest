export const BASE_URL = __ENV.BASE_URL || 'https://api.dev.90events.com/api/v1';
export const LOGIN_PATH = __ENV.LOGIN_PATH || '/auth/login';
export const EVENT_ID = __ENV.EVENT_ID || 'e5a8fd62-bbca-4ba4-bf19-aa7b4e611af2';
export const VENUE_ID = __ENV.VENUE_ID || '9af06d7b-bd2e-4e3b-92db-ffbffdcf19de';
export const PAYMENT_PATH = __ENV.PAYMENT_PATH || '/payments/authorize';
export const PAYMENT_ENABLED = String(__ENV.PAYMENT_ENABLED || 'true').toLowerCase() !== 'false';
export const AUTHORIZE_NET_API = __ENV.AUTHORIZE_NET_API || 'https://apitest.authorize.net/xml/v1/request.api';
export const AUTHORIZE_NET_LOGIN_ID = __ENV.AUTHORIZE_NET_LOGIN_ID || '';
export const AUTHORIZE_NET_CLIENT_KEY = __ENV.AUTHORIZE_NET_CLIENT_KEY || '';
export const AUTHORIZE_NET_TRANSACTION_KEY = __ENV.AUTHORIZE_NET_TRANSACTION_KEY || '';
export const AUTHORIZE_NET_DESCRIPTOR = __ENV.AUTHORIZE_NET_DESCRIPTOR || 'COMMON.ACCEPT.INAPP.PAYMENT';
export const USER_FILE = __ENV.USER_FILE || 'data/users.csv';
export const BILLING_FILE = __ENV.BILLING_FILE || 'data/billing.csv';
export const REQUEST_TIMEOUT = Number(__ENV.REQUEST_TIMEOUT) || 12000;
export const SEAT_COUNT = Number(__ENV.SEAT_COUNT) || 2;

export const API_HEADERS = {
  'Content-Type': 'application/json',
  Accept: 'application/json'
};
