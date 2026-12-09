import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../ai-governance-consulting-india.html', import.meta.url), 'utf8');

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

test('ai-governance-consulting-india.html: SERP-lead + crawlable Readiness Report module', () => {
  const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
  assert.match(title, /AI Governance Consulting India/i);
  assert.match(title, /Readiness Report|FREE-AI|DPDP/i);
  const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
  assert.match(desc, /29,999|₹29,999/);
  assert.match(desc, /\$799|799/);
  assert.match(desc, /7 days/i);
  assert.ok(desc.length >= 120 && desc.length <= 165, `meta length ${desc.length}`);
  assert.match(html, /<h1>[\s\S]*AI governance consulting in India/i);
  assert.match(html, /class="serp-lead"/);
  assert.match(html, /id="service-facts"/);
  assert.match(html, /id="governance-consulting-faq"/);
  assert.match(html, /href="\/ai-readiness-report"/);
  assert.match(html, /digisciencetechsol\.com\/ai-readiness-report/);
  assert.doesNotMatch(html, /one senior consultant working about 40 hours/i);
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const graph = JSON.parse(block)['@graph'];
  const service = graph.find((n) => n['@type'] === 'Service');
  assert.ok(service?.offers?.length >= 2, 'Service offers with ai-readiness-report URLs');
  assert.ok(
    service.offers.every((o) => o.url === 'https://digisciencetechsol.com/ai-readiness-report'),
    'offer URLs must point at ai-readiness-report',
  );
  const mainEntity = faqFromHtml();
  assert.ok(mainEntity.length >= 7, `expected ≥7 FAQ items, got ${mainEntity.length}`);
  const body = norm(html);
  for (const q of mainEntity) {
    const answer = norm(q.acceptedAnswer?.text || '');
    assert.ok(body.includes(answer.slice(0, 40)), `answer not visible for: ${q.name}`);
  }
});