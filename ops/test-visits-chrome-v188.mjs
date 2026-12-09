#!/usr/bin/env node
/** V-188: No retired /solution-assessment on governance scorecard shared chrome */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const file = 'ai-governance-readiness-scorecard.html';
const html = fs.readFileSync(path.join(root, file), 'utf8');

function chromeOnly(pageHtml) {
  const headerEnd = pageHtml.indexOf('</header>');
  const footerStart = pageHtml.indexOf('<footer class="footer"');
  const beforeMain = headerEnd >= 0 ? pageHtml.slice(0, headerEnd + '</header>'.length) : pageHtml.slice(0, 12000);
  const footer =
    footerStart >= 0
      ? pageHtml.slice(footerStart, pageHtml.indexOf('</footer>', footerStart) + '</footer>'.length)
      : '';
  return `${beforeMain}\n${footer}`;
}

const retired = /href="\/solution-assessment"/;
assert.doesNotMatch(html, retired, `${file}: must not link retired /solution-assessment`);
assert.doesNotMatch(chromeOnly(html), retired, `${file} chrome: must not link retired /solution-assessment`);
assert.match(
  chromeOnly(html),
  /href="\/pricing">Fixed-price services/,
  `${file}: nav dropdown must point to /pricing`,
);
assert.match(html, /scorecard_chrome_f070/, `${file}: variant token scorecard_chrome_f070`);

console.log('test-visits-chrome-v188.mjs: OK');