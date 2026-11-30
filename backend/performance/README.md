# API performance baseline (k6)

This directory contains a small, read-only HTTP load test. It is intentionally
configurable so the same script can exercise the health endpoint or an
authenticated GET endpoint without embedding credentials or environment URLs.

## Run locally

Install k6, start the backend, then run:

```sh
k6 run backend/performance/api-load.js
```

Defaults: `http://localhost:3000/`, 5 virtual users, 1 minute.

## Configure a test

```sh
BASE_URL=https://staging.example.com \
PATH=/api/auth/me \
AUTH_COOKIE='token=<staging-session-token>' \
VUS=20 DURATION=3m \
k6 run backend/performance/api-load.js
```

Use a dedicated staging account and a read-only GET endpoint. The script sends
only GET requests and does not create or mutate business data. Do not put
credentials in shell history, CI logs, source control, or shared screenshots.

## Initial thresholds

- Failed requests: below 1%.
- p95 response time: below 500 ms.

These are starter guardrails, not production SLOs. Record baseline results
against the same deployment size, dataset, region, and endpoint before
comparing changes. Increase VUs gradually; coordinate any test against a
shared or production environment first.

## Current limitation

This first baseline measures end-to-end HTTP latency and error rate. It does
not yet isolate database query latency, concurrency contention, or queue
throughput. Those require seeded staging data, database instrumentation, and
the Redis/BullMQ worker introduced in roadmap item 15.
