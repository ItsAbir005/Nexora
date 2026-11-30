import http from "k6/http";
import { check } from "k6";
import { Rate, Trend } from "k6/metrics";

const failures = new Rate("api_failures");
const requestDuration = new Trend("api_request_duration", true);

const baseUrl = (__ENV.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const path = __ENV.PATH || "/";
const cookie = __ENV.AUTH_COOKIE || "";
const vus = Number(__ENV.VUS || 5);
const duration = __ENV.DURATION || "1m";

export const options = {
  vus,
  duration,
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
    api_failures: ["rate<0.01"],
  },
};

export default function () {
  const headers = cookie ? { Cookie: cookie } : {};
  const response = http.get(`${baseUrl}${path}`, {
    headers,
    tags: { endpoint: path },
  });

  const ok = check(response, {
    "GET returned a successful response": (res) => res.status >= 200 && res.status < 400,
  });

  failures.add(!ok);
  requestDuration.add(response.timings.duration);
}
