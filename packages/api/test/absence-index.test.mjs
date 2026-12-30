import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = file => readFile(new URL('../examples/absence-index/' + file, import.meta.url), 'utf8');
const workflow = JSON.parse(await read('n8n.json'));
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const zap = new AsyncFunction('inputData', 'fetch', await read('zapier.js'));
const base = 'https://app.broadcastwell.com/api/v1/index/lookup';

// Fictional records and category names for offline tests only.
function sample() {
  return {
    found: true,
    query: { domain: 'company.example' },
    release: { release_id: 'sample', source: 'https://index.example/source', license: 'Sample' },
    framing: 'Observed answers in a fictional dataset.',
    records: [{
      name: 'Sample Company',
      index_url: 'https://index.example/sample',
      category: { name: 'Tools', captured_on: '2026-01-15' },
      named: { count: 2, base: 4, rate: 50, lower: 15, upper: 85 },
      cited: { count: 0, base: 4, rate: 0, lower: 0, upper: 49 },
      count_note: 'Corrected count.',
      cited_note: 'Requires a name and link.'
    }]
  };
}

const run = data => zap({ domain: 'company.example' }, async () => Response.json(data));

test('n8n is manual and only reads the index with one public query field', () => {
  const [trigger, lookup] = workflow.nodes;
  assert.equal(workflow.nodes.length, 2);
  assert.equal(workflow.active, false);
  assert.equal(trigger.type, 'n8n-nodes-base.manualTrigger');
  assert.deepEqual(workflow.connections, {
    [trigger.name]: { main: [[{ node: lookup.name, type: 'main', index: 0 }]] }
  });
  assert.equal(lookup.type, 'n8n-nodes-base.httpRequest');
  assert.equal(lookup.credentials, undefined);
  assert.deepEqual(lookup.parameters, {
    method: 'GET', url: base, authentication: 'none', sendQuery: true,
    queryParameters: { parameters: [{ name: 'domain', value: 'hubspot.com' }] }, options: {}
  });
});

test('Zapier makes one fixed GET with only a trimmed domain', async () => {
  const calls = [];
  await zap({ domain: ' Company.EXAMPLE ', other: 'ignored' }, async (...args) => {
    calls.push(args);
    return Response.json(sample());
  });
  assert.deepEqual(calls, [[base + '?domain=company.example']]);
});

test('rejects input with a path, email, query, port, IP or invalid labels before fetching', async () => {
  for (const domain of [undefined, 42, '', 'company', 'https://company.example',
    'company.example/private', 'company.example?x=y', 'a@company.example',
    'company.example:8080', '127.0.0.1', '-bad.example', 'a..example',
    'a'.repeat(64) + '.example', 'test.'.repeat(50) + 'example']) {
    await assert.rejects(zap({ domain }, () => assert.fail('Unexpected request')), /bare company/);
  }
});

test('retains each category, counts, exact source, intervals and correction notes', async () => {
  const data = sample();
  data.records.push({ ...data.records[0], category: { name: 'Bikes', captured_on: '2026-01-16' } });
  const result = await run(data);
  assert.equal(result.found, true);
  assert.equal(result.release, data.release.release_id);
  assert.equal(result.source, data.release.source);
  assert.equal(result.framing, data.framing);
  assert.deepEqual(JSON.parse(result.response_json), data);
  assert.equal(result.line_items.length, 2);
  assert.deepEqual(result.line_items[0], {
    company: 'Sample Company', category: 'Tools', observed: '2026-01-15',
    named: 2, named_base: 4, cited: 0, cited_base: 4,
    count_note: 'Corrected count.', cited_note: 'Requires a name and link.',
    evidence: data.records[0].index_url
  });
  assert.equal(result.line_items[1].category, 'Bikes');
});

test('missing coverage has no measurement, including no zero counts', async () => {
  const data = sample();
  delete data.records;
  data.found = false;
  data.message = 'Outside this sample.';
  const result = await run(data);
  assert.equal(result.found, false);
  assert.equal(result.message, data.message);
  assert.equal(result.line_items, undefined);
  assert.equal(result.named, undefined);
});

test('HTTP and malformed JSON failures propagate', async () => {
  await assert.rejects(zap({ domain: 'company.example' }, async () =>
    new Response('', { status: 429 })), /HTTP 429/);
  await assert.rejects(zap({ domain: 'company.example' }, async () =>
    new Response('invalid')), SyntaxError);
});

test('rejects missing provenance, contradictory coverage and invalid counts', async () => {
  for (const change of [
    d => { delete d.release.source; },
    d => { d.query.domain = 'elsewhere.example'; },
    d => { d.found = 'true'; },
    d => { d.found = false; },
    d => { d.records = []; },
    d => { delete d.records[0].category.captured_on; },
    d => { d.records[0].named.count = -1; },
    d => { d.records[0].named.count = 1.5; },
    d => { d.records[0].named.count = 5; },
    d => { d.records[0].cited.base = 0; },
    d => { delete d.records[0].cited; }
  ]) {
    const data = sample();
    change(data);
    await assert.rejects(run(data), /index|records/);
  }
});
