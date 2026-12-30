// Paste into Code by Zapier. Map a bare, public company domain to "domain".
const domain = typeof inputData.domain === 'string' ? inputData.domain.trim().toLowerCase() : '';
const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
if (domain.length > 253 || !/\.[a-z][a-z0-9-]*$/.test(domain) ||
    !domain.split('.').every(part => label.test(part))) {
  throw new Error('Enter a bare company domain such as hubspot.com.');
}

const response = await fetch('https://app.broadcastwell.com/api/v1/index/lookup?domain=' +
  encodeURIComponent(domain));
if (!response.ok) throw new Error('Index lookup failed with HTTP ' + response.status + '.');
const data = await response.json();
if (!data?.release?.release_id || !data.release.source || data.query?.domain !== domain ||
    typeof data.found !== 'boolean' || !data.framing) {
  throw new Error('Unexpected index response. Check the domain and release.');
}

const result = {
  domain,
  found: data.found,
  release: data.release.release_id,
  source: data.release.source,
  attribution: 'Broadcastwell Absence Index',
  framing: data.framing,
  response_json: JSON.stringify(data),
};
if (!data.found) {
  if (data.records?.length) throw new Error('Conflicting index response.');
  return { ...result, message: data.message || 'No record in this release.' };
}
if (!Array.isArray(data.records) || data.records.length === 0) {
  throw new Error('No records returned for a matched domain.');
}

function measured(metric) {
  return Number.isInteger(metric?.base) && metric.base > 0 && Number.isInteger(metric.count) &&
    metric.count >= 0 && metric.count <= metric.base;
}

const line_items = data.records.map(record => {
  if (!record?.category?.captured_on || !record.category.name || !record.name ||
      !record.index_url || !measured(record.named) || !measured(record.cited)) {
    throw new Error('Incomplete index record. Check the source before using the counts.');
  }
  return {
    company: record.name,
    category: record.category.name,
    observed: record.category.captured_on,
    named: record.named.count,
    named_base: record.named.base,
    cited: record.cited.count,
    cited_base: record.cited.base,
    count_note: record.count_note ?? '',
    cited_note: record.cited_note ?? '',
    evidence: record.index_url,
  };
});
return { ...result, line_items };
