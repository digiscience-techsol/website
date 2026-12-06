import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const pages = ['cloudability-alternatives.html', 'aws-cost-explorer-alternatives.html'];

function norm(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function faqFromHtml(html) {
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(block, 'expected JSON-LD script');
  const data = JSON.parse(block[1]);
  const graph = data['@graph'] ?? [data];
  const faq = graph.find((n) => n['@type'] === 'FAQPage');
  assert.ok(faq?.mainEntity?.length, 'FAQPage mainEntity missing');
  return faq.mainEntity;
}

for (const file of pages) {
  test(`${file}: visible FAQ accordion matches FAQPage JSON-LD`, () => {
    const html = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(html, /id="finops-alternatives-faq"/);
    assert.match(html, /class="faq-list"/);
    const summaries = [...html.matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) =>
      norm(m[1]),
    );
    const body = norm(html);
    const mainEntity = faqFromHtml(html);
    assert.ok(mainEntity.length >= 5, `expected ≥5 FAQ items in ${file}`);
    for (const q of mainEntity) {
      const name = norm(q.name);
      const answer = norm(q.acceptedAnswer?.text || '');
      assert.ok(summaries.some((s) => s.includes(name) || name.includes(s)), `missing summary for: ${q.name}`);
      assert.ok(body.includes(answer.slice(0, 40)), `answer not visible for: ${q.name}`);
    }
    const costReviewFaqs = mainEntity.filter((q) => /cost review/i.test(q.name));
    assert.ok(costReviewFaqs.length >= 2, `expected ≥2 cost-review FAQs in ${file}`);
  });
}