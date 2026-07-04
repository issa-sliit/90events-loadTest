const fs = require('fs');
const path = 'reports/results.json';
if (!fs.existsSync(path)) {
  console.error('MISSING report file:', path);
  process.exit(1);
}
const lines = fs.readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean);
const checks = {};
const httpReqs = {};
const httpFailed = {};
const bookingDur = [];
const bookingSuccess = [];
const httpDur = [];
let vusMax = 0;
let lastTime = '';
const quantile = (a, q) => {
  if (!a.length) return 0;
  const s = a.slice().sort((x, y) => x - y);
  const idx = Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))));
  return s[idx];
};
for (const line of lines) {
  const obj = JSON.parse(line);
  if (obj.type !== 'Point') continue;
  const d = obj.data;
  if (d.time) lastTime = d.time;
  const metric = obj.metric;
  if (metric === 'checks') {
    const chk = d.tags?.check || 'unknown';
    if (!checks[chk]) checks[chk] = { pass: 0, fail: 0 };
    if (d.value === 1) checks[chk].pass += 1;
    else checks[chk].fail += 1;
  }
  if (metric === 'http_reqs') {
    const status = d.tags?.status || 'unknown';
    httpReqs[status] = (httpReqs[status] || 0) + 1;
  }
  if (metric === 'http_req_failed') {
    const status = d.tags?.status || 'unknown';
    httpFailed[status] = (httpFailed[status] || 0) + 1;
  }
  if (metric === 'booking_duration') bookingDur.push(d.value);
  if (metric === 'booking_success_rate') bookingSuccess.push(d.value);
  if (metric === 'http_req_duration') httpDur.push(d.value);
  if (metric === 'vus_max') vusMax = Math.max(vusMax, d.value || 0);
}
const sum = a => a.reduce((s, v) => s + v, 0);
const fmt = v => Number(v || 0).toFixed(2);
console.log('REPORT SUMMARY');
console.log('================');
console.log('last sample time:', lastTime);
console.log('vus_max:', vusMax);
console.log('http_reqs by status:', JSON.stringify(httpReqs));
console.log('http_req_failed by status:', JSON.stringify(httpFailed));
console.log('booking_duration count', bookingDur.length,
  'avg', fmt(sum(bookingDur) / Math.max(1, bookingDur.length)),
  'min', fmt(Math.min(...bookingDur) || 0),
  'p50', fmt(quantile(bookingDur, 0.5)),
  'p90', fmt(quantile(bookingDur, 0.9)),
  'p95', fmt(quantile(bookingDur, 0.95)),
  'max', fmt(Math.max(...bookingDur) || 0));
const successCount = bookingSuccess.filter(v => v === 1).length;
console.log('booking_success_rate', successCount, '/', bookingSuccess.length, '=', fmt(100 * successCount / Math.max(1, bookingSuccess.length)) + '%');
console.log('http_req_duration count', httpDur.length,
  'avg', fmt(sum(httpDur) / Math.max(1, httpDur.length)),
  'p90', fmt(quantile(httpDur, 0.9)),
  'p95', fmt(quantile(httpDur, 0.95)),
  'max', fmt(Math.max(...httpDur) || 0));
console.log('checks:');
for (const key of Object.keys(checks)) {
  const v = checks[key];
  console.log('  ', key, 'pass', v.pass, 'fail', v.fail);
}
