import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const STRIP_ID = 'home-offer-link-strip';
const OFFERS = ['/cloud-ai-cost-review', '/ai-readiness-report', '/ai-workflow-pilot'];

test('homepage has crawlable offer link strip in static HTML (V-197)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, new RegExp(`id="${STRIP_ID}"`));
  const mainStart = html.indexOf('<main id="home">');
  assert.ok(mainStart >= 0, 'homepage main missing');
  const stripPos = html.indexOf(`id="${STRIP_ID}"`);
  assert.ok(stripPos > mainStart, 'offer link strip should live inside homepage main');
  const stripEnd = html.indexOf('</nav>', stripPos);
  const stripBlock = html.slice(stripPos, stripEnd);
  for (const svc of OFFERS) {
    assert.match(stripBlock, new RegExp(`href="${svc}"`), `missing crawlable link to ${svc} in #${STRIP_ID}`);
  }
  let offerHrefCount = 0;
  for (const svc of OFFERS) {
    const re = new RegExp(`href="${svc}"`, 'g');
    offerHrefCount += (html.match(re) || []).length;
  }
  assert.ok(offerHrefCount >= 3, 'homepage should expose at least three offer hrefs total');
});