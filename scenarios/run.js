import { SharedArray } from 'k6/data';
import exec from 'k6/execution';
import http from 'k6/http';
import { check } from 'k6';
import { Rate } from 'k6/metrics';
import { mainUrl } from '../scripts/settings.js';
import { browse, name as browseName } from '../scripts/operations/browse.js';
import { search, name as searchName } from '../scripts/operations/search.js';
import { register, name as registerName } from '../scripts/operations/register.js';

const data = new SharedArray('AOS test data', () => [JSON.parse(open('../scripts/data/catalog.json'))]);
const availabilityFailed = new Rate('availability_failed');
const mode = __ENV.PROFILE || 'smoke';
const units = Number(__ENV.LOAD_UNITS || '1');
const workload = { browse: 6, search: 3, register: 1 };
const thresholds = { availability_failed: ['rate==0'] };

for (const [name, p95] of [[browseName, 1000], [searchName, 1000], [registerName, 2000]]) {
  thresholds['transaction_failed{transaction:' + name + '}'] = [mode === 'smoke' ? 'rate==0' : 'rate<0.01'];
  thresholds['transaction_duration{transaction:' + name + '}'] = ['p(95)<=' + p95];
}

if (!['smoke', 'capacity', 'soak'].includes(mode)) throw new Error('Unknown PROFILE');
if (!Number.isInteger(units) || units < 1 || units > 320) throw new Error('LOAD_UNITS must be 1..320');

const smoke = mode === 'smoke';
const duration = mode === 'soak' ? '90m' : (__ENV.PLATEAU_DURATION || '2m');
const scenarios = {};
for (const [operation, rate] of Object.entries(workload)) {
  scenarios[operation] = smoke
    ? { executor: 'shared-iterations', vus: 1, iterations: 5, maxDuration: '1m', exec: operation }
    : {
      executor: 'constant-arrival-rate',
      rate: units * rate,
      timeUnit: '10s',
      duration,
      preAllocatedVUs: Math.max(5, Math.ceil(units * rate * 0.2)),
      maxVUs: Math.max(10, Math.ceil(units * rate * 0.6)),
      gracefulStop: '15s',
      exec: operation,
    };
  thresholds['iterations{scenario:' + operation + '}'] = ['count>0'];
  if (!smoke) thresholds['dropped_iterations{scenario:' + operation + '}'] = ['count==0'];
}
scenarios.availability = smoke
  ? { executor: 'shared-iterations', vus: 1, iterations: 1, maxDuration: '15s', exec: 'availability' }
  : {
    executor: 'constant-arrival-rate', rate: 1, timeUnit: '15s', duration,
    preAllocatedVUs: 1, gracefulStop: '5s', exec: 'availability',
  };
if (!smoke) thresholds['dropped_iterations{scenario:availability}'] = ['count==0'];
thresholds['iterations{scenario:availability}'] = [mode === 'soak' ? 'count==360' : 'count>0'];

export const options = {
  scenarios,
  thresholds,
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
};

export function browseOperation() {
  const products = data[0].products;
  browse(products[exec.scenario.iterationInTest % products.length]);
}

export function searchOperation() {
  const terms = data[0].queries;
  search(terms[exec.scenario.iterationInTest % terms.length]);
}

export function registerOperation() {
  register(data[0].account);
}

export { browseOperation as browse, searchOperation as search, registerOperation as register };

export function availability() {
  const response = http.get(mainUrl + '/', { redirects: 0, timeout: '5s', tags: { name: 'GET /' } });
  const available = check(response, {
    'AOS home status and marker': (r) => r.status === 200 && /Advantage Shopping|advantageonlineshopping|app\.js/i.test(r.body || ''),
  });
  availabilityFailed.add(!available);
}

export function teardown() {
  availability();
}

export function handleSummary(summary) {
  const resultFile = __ENV.RESULT_FILE;
  if (!resultFile) return { stdout: JSON.stringify(summary.metrics, null, 2) + '\n' };
  return {
    [resultFile]: JSON.stringify({
      profile: mode, loadUnits: units, completedAt: new Date().toISOString(),
      k6: summary,
    }, null, 2) + '\n',
    stdout: 'k6 summary written to ' + resultFile + '\n',
  };
}
