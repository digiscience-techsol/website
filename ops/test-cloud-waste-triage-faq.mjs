// V-146: visible FAQ copy must match FAQPage JSON-LD on /cloud-waste-triage
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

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

function visibleFaqPairs(html) {
  const section = html.split('id="cloud-waste-triage-faq"')[1]?.split('</main>')[0] ?? '';
  const pairs = [];
  const re = /<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g;
  for (const m of section.matchAll(re)) {
    pairs.push({ q: norm(m[1]), a: norm(m[2]) });
  }
  return pairs;
}

test('cloud-waste-triage.html: visible FAQs match FAQPage JSON-LD', () => {
  const html = readFileSync(new URL('../cloud-waste-triage.html', import.meta.url), 'utf8');
  assert.match(html, /id="cloud-waste-triage-faq"/);
  const visible = visibleFaqPairs(html);
  const mainEntity = faqFromHtml(html);
  assert.equal(
    mainEntity.length,
    visible.length,
    `FAQ count mismatch JSON-LD ${mainEntity.length} vs visible ${visible.length}`,
  );
  assert.ok(mainEntity.length >= 3, 'expected at least 3 FAQ items');
  for (const q of mainEntity) {
    const name = norm(q.name);
    const answer = norm(q.acceptedAnswer?.text || '');
    const vis = visible.find((v) => v.q === name);
    assert.ok(vis, `no visible h3 for JSON-LD question: ${q.name}`);
    assert.ok(
      vis.a.includes(answer.slice(0, 50)) || answer.includes(vis.a.slice(0, 50)),
      `answer mismatch for: ${q.name}`,
    );
  }
  assert.ok(
    !/30-minute review|only for india/i.test(JSON.stringify(mainEntity)),
    'stale V-019 FAQ copy must not remain in JSON-LD',
  );
});