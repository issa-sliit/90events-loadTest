# 90events-loadTest

A production-style `k6` load testing repository for 90events booking workflows.

This project includes:
- Dynamic user login and JWT correlation
- Event availability and seat selection
- Booking session creation and draft order workflow
- Payment authorization flow
- Retry handling for seat conflicts
- Docker support and GitHub Actions CI
- JSON report output for automation

## Repository structure

- `booking_test.js` — main k6 test entrypoint
- `config/` — environment-driven scenario and API configuration
- `lib/` — reusable workflow modules for auth, booking, payment, and metrics
- `data/` — sample CSV feeders for users and billing
- `reports/` — generated test output
- `.github/workflows/` — CI workflow for running the load test

## Prerequisites

- `k6` installed locally: https://k6.io/docs/getting-started/installation
- Docker installed for containerized test runs
- Node.js is not required to execute the test, but `package.json` is included for convenience scripts

## Setup

1. Copy `.env.example` to `.env`.
2. Populate `data/users.csv` and `data/billing.csv` with test data.
3. Set any required environment variables before running.

## Run locally

### Run the default scenario

```bash
k6 run --out json=reports/results.json booking_test.js
```

### Run exactly 11 concurrent users

This repository currently defines a ramping scenario in `config/scenarios.js`, so the default test can use more than 11 VUs. To run exactly 11 concurrent users for a clearer 11-user booking load test, use:

```bash
k6 run -e PAYMENT_ENABLED=false --out json=reports/results.json booking_test.js
```

If you want single-user mode, use:

```bash
k6 run -e SINGLE_USER=true -e PAYMENT_ENABLED=false --out json=reports/results.json booking_test.js
```

If you want to make sure the script uses exactly 11 VUs, update `config/scenarios.js` to a fixed `constant-vus` scenario with `vus: 11`.

### Disable payment and keep only the booking flow

```bash
k6 run -e PAYMENT_ENABLED=false --out json=reports/results.json booking_test.js
```

## Then generate HTML:
```bash
node generate_html_report.js
```

## Run with Docker

```bash
docker-compose up --build --abort-on-container-exit
```

## Review results

- `reports/results.json` contains the k6 JSON result file.
- The JSON report can be translated into HTML via `node generate_html_report.js`.
- Open `reports/report.html` in a browser for a simple visual summary.
- Use a JSON viewer or CI pipeline to analyze transaction metrics and thresholds.

## GitHub Actions

The workflow in `.github/workflows/loadtest.yml` runs the test in a Docker container using secrets for sensitive configuration.

## Security

This repository intentionally does not include real credentials, tokens, or merchant keys. Always store secrets in environment variables or GitHub Actions secrets.
