import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const packs = [
  {
    file: 'cloud-ai-cost-review.html',
    faqId: 'cost-review-faq',
    titleRe: /fixed-price cloud.*aws cost audit/i,
    priceInTitle: /24,999/,
    h1Re: /cloud.*aws cost audit/i,
    keywordRe: /reduce llm api cost|llm api/i,
    minFaqs: 8,
    pricedFaqRe: /fixed-price aws or cloud cost audit/i,
  },
  {
    file: 'ai-readiness-report.html',
    faqId: 'readiness-report-faq',
    titleRe: /fixed-price ai readiness assessment/i,
    priceInTitle: /29,999/,
    h1Re: /ai readiness assessment/i,
    keywordRe: /ai readiness assessment/i,
    minFaqs: 6,
    pricedFaqRe: /fixed-price ai readiness assessment cost/i,
  },
  {
    file: 'ai-workflow-pilot.html',
    faqId: 'workflow-pilot-faq',
    titleRe: /fixed-price ai workflow pilot/i,
    priceInTitle: /74,999/,
    h1Re: /ai workflow pilot/i,
    keywordRe: /reduce llm api cost/i,
    minFaqs: 8,
    pricedFaqRe: /fixed-price ai workflow pilot cost/i,
  },
  {
    file: 'pricing.html',
    faqId: 'pricing-faq',
    titleRe: /cloud cost review.*pricing|fixed-price cloud cost review/i,
    priceInTitle: /24,999|pricing/i,
    h1Re: /fixed-price services and pricing/i,
    keywordRe: /cloud cost review|ai readiness assessment/i,
    minFaqs: 7,
    pricedFaqRe: /fixed-price services does digiscience sell/i,
  },
];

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

for (const pack of packs) {
  test(`${pack.file}: query-first SERP pack`, () => {
    const html = readFileSync(new URL(`../${pack.file}`, import.meta.url), 'utf8');
    const title = html.match(/<title>([\s\S]*?)<\/title>/)[1];
    assert.match(title, pack.titleRe);
    assert.match(title, pack.priceInTitle);
    const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.match(desc, /fixed-price/i);
    assert.ok(desc.length >= 110 && desc.length <= 175, `meta length ${desc.length} for ${pack.file}`);
    assert.ok(pack.h1Re.test(html), `h1 keyword missing in ${pack.file}`);
    assert.match(html, new RegExp(`id="${pack.faqId}"`));
    assert.match(html, /class="serp-lead"/);
    assert.match(html, /id="service-facts"/);
    assert.match(html, pack.keywordRe);
    const mainEntity = faqFromHtml(html);
    assert.ok(mainEntity.length >= pack.minFaqs, `expected ≥${pack.minFaqs} FAQ items, got ${mainEntity.length}`);
    const summaries = [...html.matchAll(/<summary>([\s\S]*?)<\/summary>/g)].map((m) => norm(m[1]));
    const body = norm(html);
    for (const q of mainEntity) {
      const name = norm(q.name);
      const answer = norm(q.acceptedAnswer?.text || '');
      assert.ok(summaries.some((s) => s.includes(name) || name.includes(s)), `missing summary for: ${q.name}`);
      assert.ok(body.includes(answer.slice(0, 40)), `answer not visible for: ${q.name}`);
    }
    const pricedFaq = mainEntity.find((q) => pack.pricedFaqRe.test(q.name));
    assert.ok(pricedFaq, `missing priced/query FAQ in JSON-LD for ${pack.file}`);
  });
}