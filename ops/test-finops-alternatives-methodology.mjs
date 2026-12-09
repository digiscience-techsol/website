import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const pages = [
  { file: 'cloudability-alternatives.html', listId: 'finops-alternatives-compared', minItems: 6, datePrefix: '2026-12-08' },
  { file: 'aws-cost-explorer-alternatives.html', listId: 'finops-alternatives-compared', minItems: 4, datePrefix: '2026-12-09' },
];

function graphFromHtml(html) {
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(block, 'expected JSON-LD script');
  const data = JSON.parse(block[1]);
  return data['@graph'] ?? [data];
}

for (const page of pages) {
  test(`${page.file}: comparison methodology + ItemList JSON-LD`, () => {
    const { file, listId, minItems, datePrefix } = page;
    const html = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(html, /id="comparison-methodology"/);
    assert.match(html, /hands-on trials/i);
    assert.match(html, /billing-export-only|export-only audit/i);
    assert.match(html, new RegExp(`id="${listId}"`));
    const graph = graphFromHtml(html);
    const itemList = graph.find((n) => n['@type'] === 'ItemList');
    assert.ok(itemList, 'ItemList missing from @graph');
    assert.ok(itemList.numberOfItems >= minItems);
    assert.equal(itemList.itemListElement?.length, itemList.numberOfItems);
    const body = html.replace(/<[^>]+>/g, ' ').toLowerCase();
    for (const li of itemList.itemListElement) {
      const name = (li.name || '').toLowerCase().slice(0, 24);
      assert.ok(body.includes(name.slice(0, 12)), `on-page text missing for ItemList name: ${li.name}`);
    }
    const webPage = graph.find((n) => n['@type'] === 'WebPage');
    assert.match(webPage?.dateModified || '', new RegExp(`^${datePrefix}`));
    assert.ok(!graph.some((n) => n['@type'] === 'Review' || n.aggregateRating), 'no competitor Review markup');
  });
}