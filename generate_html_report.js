const fs = require('fs');
const path = 'reports/results.json';
const out = 'reports/report.html';
if (!fs.existsSync(path)) {
  console.error('Missing JSON report:', path);
  process.exit(1);
}
const lines = fs.readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean);
const checks = {};
const requestStats = {};
const httpReqs = {};
const httpFailed = {};
const bookingDur = [];
const bookingSuccess = [];
const httpDur = [];
const failedRequests = [];
let vusMax = 0;
let lastTime = '';
let totalIterations = 0;
let dataReceived = 0;
let dataSent = 0;
let totalRequestCount = 0;
let totalFailedRequestCount = 0;
for (const line of lines) {
  const obj = JSON.parse(line);
  if (obj.type !== 'Point') continue;
  const d = obj.data;
  if (d.time) lastTime = d.time;
  const metric = obj.metric;
  switch (metric) {
    case 'checks': {
      const name = d.tags?.check || 'unknown';
      if (!checks[name]) checks[name] = { pass: 0, fail: 0 };
      if (d.value === 1) checks[name].pass += 1;
      else checks[name].fail += 1;
      break;
    }
    case 'http_reqs': {
      const name = d.tags?.name || d.tags?.url || 'unknown';
      const method = d.tags?.method || 'UNKNOWN';
      const status = d.tags?.status || 'unknown';
      const key = `${method} ${name}`;
      requestStats[key] = requestStats[key] || { name, method, statusCounts: {}, count: 0, failed: 0, durations: [] };
      requestStats[key].count += 1;
      requestStats[key].statusCounts[status] = (requestStats[key].statusCounts[status] || 0) + 1;
      httpReqs[status] = (httpReqs[status] || 0) + 1;
      totalRequestCount += 1;
      if (d.value > 0 && d.tags?.status === '200') {
        // no-op
      }
      break;
    }
    case 'http_req_failed': {
      const name = d.tags?.name || d.tags?.url || 'unknown';
      const method = d.tags?.method || 'UNKNOWN';
      const status = d.tags?.status || 'unknown';
      const key = `${method} ${name}`;
      requestStats[key] = requestStats[key] || { name, method, statusCounts: {}, count: 0, failed: 0, durations: [] };
      requestStats[key].failed += 1;
      httpFailed[status] = (httpFailed[status] || 0) + 1;
      totalFailedRequestCount += 1;
      break;
    }
    case 'http_req_duration': {
      const name = d.tags?.name || d.tags?.url || 'unknown';
      const method = d.tags?.method || 'UNKNOWN';
      const key = `${method} ${name}`;
      requestStats[key] = requestStats[key] || { name, method, statusCounts: {}, count: 0, failed: 0, durations: [] };
      requestStats[key].durations.push(d.value);
      httpDur.push(d.value);
      break;
    }
    case 'booking_duration':
      bookingDur.push(d.value);
      break;
    case 'booking_success_rate':
      bookingSuccess.push(d.value);
      break;
    case 'failed_requests':
      failedRequests.push(d.value);
      break;
    case 'vus_max':
      vusMax = Math.max(vusMax, d.value || 0);
      break;
    case 'iterations':
      totalIterations = d.value || totalIterations;
      break;
    case 'data_received':
      dataReceived = d.value || dataReceived;
      break;
    case 'data_sent':
      dataSent = d.value || dataSent;
      break;
    default:
      break;
  }
}
const quantile = (a, q) => {
  if (!a.length) return 0;
  const sorted = a.slice().sort((x, y) => x - y);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))));
  return sorted[idx];
};
const sum = a => a.reduce((acc, value) => acc + value, 0);
const fmt = value => Number(value || 0).toFixed(2);
const checkRate = ({ pass, fail }) => {
  const total = pass + fail;
  if (!total) return '0.00%';
  return `${((pass / total) * 100).toFixed(2)}%`;
};
const requestRate = stat => {
  if (!stat.count) return '0.00%';
  return `${(((stat.count - stat.failed) / stat.count) * 100).toFixed(2)}%`;
};
const avg = a => (a.length ? sum(a) / a.length : 0);
const paymentCheck = checks['payment tokenized'] || checks['payment tokenized'] || { pass: 0, fail: 0 };
const paymentSuccessText = paymentCheck.pass || paymentCheck.fail
  ? `${paymentCheck.pass} passed, ${paymentCheck.fail} failed`
  : 'No payment check data';
const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>k6 Load Test Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 24px; color: #222; }
    h1, h2 { color: #0b4a87; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 20px; }
    th, td { border: 1px solid #ccc; padding: 8px; text-align: left; }
    th { background: #f0f4fb; }
    .metric { display: inline-block; margin-right: 24px; margin-bottom: 12px; }
    .code { font-family: monospace; background: #f8f8f8; padding: 2px 4px; }
  </style>
</head>
<body>
  <h1>k6 Load Test Report</h1>
  <p>Generated from <span class="code">reports/results.json</span></p>
  <h2>Summary</h2>
  <div class="metric"><strong>Last sample:</strong> ${lastTime}</div>
  <div class="metric"><strong>Max VUs:</strong> ${vusMax}</div>
  <div class="metric"><strong>Total iterations:</strong> ${totalIterations}</div>
  <div class="metric"><strong>Total requests:</strong> ${totalRequestCount}</div>
  <div class="metric"><strong>Total failed requests:</strong> ${totalFailedRequestCount}</div>
  <div class="metric"><strong>Data received:</strong> ${dataReceived} bytes</div>
  <div class="metric"><strong>Data sent:</strong> ${dataSent} bytes</div>
  <h2>Request Summary</h2>
  <table>
    <thead><tr><th>Endpoint</th><th>Method</th><th>Requests</th><th>Failed</th><th>Success rate</th><th>Avg duration</th></tr></thead>
    <tbody>
      ${Object.values(requestStats)
        .sort((a, b) => b.count - a.count)
        .map(stat => `<tr><td>${stat.name}</td><td>${stat.method}</td><td>${stat.count}</td><td>${stat.failed}</td><td>${requestRate(stat)}</td><td>${fmt(avg(stat.durations))} ms</td></tr>`)
        .join('')}
    </tbody>
  </table>
  <h2>Checks Summary</h2>
  <table>
    <thead><tr><th>Check</th><th>Pass</th><th>Fail</th><th>Pass rate</th></tr></thead>
    <tbody>
      ${Object.entries(checks)
        .map(([name, stat]) => `<tr><td>${name}</td><td>${stat.pass}</td><td>${stat.fail}</td><td>${checkRate(stat)}</td></tr>`)
        .join('')}
    </tbody>
  </table>
  <h2>Final Payment Status</h2>
  <p>${paymentSuccessText}</p>
  <h2>Booking Metrics</h2>
  <table>
    <thead><tr><th>Metric</th><th>Value</th></tr></thead>
    <tbody>
      <tr><td>Booking count</td><td>${bookingDur.length}</td></tr>
      <tr><td>Booking success count</td><td>${bookingSuccess.filter(v => v === 1).length}</td></tr>
      <tr><td>Booking failure count</td><td>${bookingSuccess.filter(v => v !== 1).length}</td></tr>
      <tr><td>Avg booking duration</td><td>${fmt(avg(bookingDur))} ms</td></tr>
      <tr><td>p90 booking duration</td><td>${fmt(quantile(bookingDur, 0.9))} ms</td></tr>
      <tr><td>p95 booking duration</td><td>${fmt(quantile(bookingDur, 0.95))} ms</td></tr>
      <tr><td>Max booking duration</td><td>${fmt(Math.max(...bookingDur) || 0)} ms</td></tr>
    </tbody>
  </table>
  <h2>Request Duration Summary</h2>
  <table>
    <thead><tr><th>Metric</th><th>Value</th></tr></thead>
    <tbody>
      <tr><td>Measured requests</td><td>${httpDur.length}</td></tr>
      <tr><td>Average request duration</td><td>${fmt(avg(httpDur))} ms</td></tr>
      <tr><td>p90 request duration</td><td>${fmt(quantile(httpDur, 0.9))} ms</td></tr>
      <tr><td>p95 request duration</td><td>${fmt(quantile(httpDur, 0.95))} ms</td></tr>
      <tr><td>Max request duration</td><td>${fmt(Math.max(...httpDur) || 0)} ms</td></tr>
    </tbody>
  </table>
</body>
</html>`;
fs.writeFileSync(out, html, 'utf8');
console.log('HTML report written to', out);
