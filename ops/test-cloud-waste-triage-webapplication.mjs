// V-191: WebApplication JSON-LD on /cloud-waste-triage (no fake ratings)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function graphFromHtml(html) {
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(block, 'expected JSON-LD script');
  const data = JSON.parse(block[1]);
  return data['@graph'] ?? [data];
}

test('cloud-waste-triage.html: WebApplication FinanceApplication JSON-LD', () => {
  const html = readFileSync(new URL('../cloud-waste-triage.html', import.meta.url), 'utf8');
  const graph = graphFromHtml(html);
  const app = graph.find((n) => n['@type'] === 'WebApplication');
  assert.ok(app, 'WebApplication node missing from @graph');
  assert.equal(app['@id'], 'https://digisciencetechsol.com/cloud-waste-triage#app');
  assert.equal(app.applicationCategory, 'FinanceApplication');
  assert.equal(app.isAccessibleForFree, true);
  assert.equal(app.offers?.price, '0');
  assert.equal(app.url, 'https://digisciencetechsol.com/cloud-waste-triage');
  assert.match(app.browserRequirements || '', /javascript/i);
  const blob = JSON.stringify(app);
  assert.ok(!app.aggregateRating, 'must not include fake aggregateRating');
  assert.ok(!app.review, 'must not include fabricated review');
  assert.ok(!/"reviewCount"|"ratingValue"/i.test(blob), 'no rating fields in WebApplication');
});