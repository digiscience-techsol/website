/** V-212: SERP pack for “ai readiness assessment template free” on governance scorecard */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../ai-governance-readiness-scorecard.html', import.meta.url), 'utf8');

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

test('ai-governance-readiness-scorecard.html: readiness-template SERP pack (V-212)', () => {
  const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
  assert.match(title, /free ai readiness assessment template/i);
  assert.match(title, /12 governance questions/i);
  const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
  assert.match(desc, /ai readiness assessment template/i);
  assert.match(desc, /not a pdf/i);
  assert.ok(desc.length >= 120 && desc.length <= 165, `meta length ${desc.length}`);
  assert.match(html, /<h1>[\s\S]*ai readiness assessment template/i);
  assert.match(html, /class="serp-lead"/);
  assert.match(html, /id="ai-readiness-assessment-template-faq"/);
  assert.match(html, /id="scorecard-serp-facts"/);
  assert.match(html, /scorecard_serp_v212/);
  assert.match(html, /sample-solution-assessment/);
  assert.match(html, /synthetic/);
  assert.doesNotMatch(html, /href="\/solution-assessment"/);
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  const graph = JSON.parse(block)['@graph'];
  const app = graph.find((n) => n['@type'] === 'WebApplication');
  assert.match(app?.name || '', /readiness assessment template/i);
  assert.equal(app?.dateModified, '2026-12-10');
  const mainEntity = faqFromHtml();
  assert.ok(mainEntity.length >= 6, `expected ≥6 FAQ items, got ${mainEntity.length}`);
  const templateFaq = mainEntity.find((q) => /what is an ai readiness assessment template/i.test(q.name));
  assert.ok(templateFaq, 'missing template-definition FAQ in JSON-LD');
  const summaries = [...html.matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) => norm(m[1]));
  const body = norm(html);
  for (const q of mainEntity) {
    const name = norm(q.name);
    const answer = norm(q.acceptedAnswer?.text || '');
    assert.ok(
      summaries.some((s) => s.includes(name) || name.includes(s) || norm(q.name).includes('audit') && s.includes('audit')),
      `missing summary for: ${q.name}`,
    );
    assert.ok(body.includes(answer.slice(0, 35)), `answer not visible for: ${q.name}`);
  }
});