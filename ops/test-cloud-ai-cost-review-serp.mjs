import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../cloud-ai-cost-review.html', import.meta.url), 'utf8');

function norm(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function faqFromHtml() {
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(block, 'expected JSON-LD script');
  const data = JSON.parse(block[1]);
  const graph = data['@graph'] ?? [data];
  const faq = graph.find((n) => n['@type'] === 'FAQPage');
  assert.ok(faq?.mainEntity?.length, 'FAQPage mainEntity missing');
  return faq.mainEntity;
}

test('cloud-ai-cost-review.html: query-first SERP pack', () => {
  const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
  assert.match(title, /fixed-price cloud.*aws cost audit/i);
  assert.match(title, /24,999/);
  assert.match(title, /\$499/);
  const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
  assert.match(desc, /fixed-price/i);
  assert.match(desc, /aws.*cost audit/i);
  assert.ok(desc.length >= 120 && desc.length <= 165, `meta length ${desc.length}`);
  assert.match(html, /<h1>[\s\S]*cloud.*aws cost audit/i);
  assert.match(html, /id="cost-review-faq"/);
  assert.match(html, /class="serp-lead"/);
  assert.match(html, /id="service-facts"/);
  assert.doesNotMatch(html, /ProfessionalService/);
  assert.match(html, /"@type":"Product"/);
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const graph = JSON.parse(block)['@graph'];
  const product = graph.find((n) => n['@type'] === 'Product');
  assert.equal(product?.offers?.length, 4, 'expected 4 Product offers (INR/USD core + optional monitoring)');
  assert.ok(product.offers.some((o) => o.price === '24999' && o.priceCurrency === 'INR'));
  assert.ok(product.offers.some((o) => o.price === '499' && o.priceCurrency === 'USD'));
  const mainEntity = faqFromHtml();
  assert.ok(mainEntity.length >= 7, `expected ≥7 FAQ items, got ${mainEntity.length}`);
  const summaries = [...html.matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) => norm(m[1]));
  const body = norm(html);
  for (const q of mainEntity) {
    const name = norm(q.name);
    const answer = norm(q.acceptedAnswer?.text || '');
    assert.ok(summaries.some((s) => s.includes(name) || name.includes(s)), `missing summary for: ${q.name}`);
    assert.ok(body.includes(answer.slice(0, 40)), `answer not visible for: ${q.name}`);
  }
  const priceFaq = mainEntity.find((q) => /fixed-price aws or cloud cost audit/i.test(q.name));
  assert.ok(priceFaq, 'missing fixed-price audit FAQ in JSON-LD');
});