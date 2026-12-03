import { check, group } from 'k6';
import http from 'k6/http';
import { Rate, Trend } from 'k6/metrics';

const transactionDuration = new Trend('transaction_duration', true);
const transactionFailed = new Rate('transaction_failed');

export function transaction(name, operation) {
  return group(name, () => {
    const start = Date.now();
    let succeeded = false;
    try {
      succeeded = Boolean(operation());
      return succeeded;
    } finally {
      check(succeeded, { [name]: (value) => value });
      transactionDuration.add(Date.now() - start, { transaction: name });
      transactionFailed.add(!succeeded, { transaction: name });
    }
  });
}

export function jsonRequest(name, method, url, payload) {
  const body = payload === undefined ? null : JSON.stringify(payload);
  const response = http.request(method, url, body, {
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    redirects: 0,
    tags: { name },
    timeout: '5s',
  });
  if (response.status !== 200) return null;
  try {
    return response.json();
  } catch {
    return null;
  }
}
