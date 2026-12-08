#!/usr/bin/env node
/** V-166: No retired /solution-assessment in shared nav/footer on /, /pricing, /contact */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');

const directTrafficPages = ['index.html', 'pricing.html', 'contact.html'];

function chromeOnly(html) {
  const headerEnd = html.indexOf('</header>');
  const footerStart = html.indexOf('<footer class="footer"');
  const beforeMain = headerEnd >= 0 ? html.slice(0, headerEnd + '</header>'.length) : html.slice(0, 12000);
  const footer =
    footerStart >= 0
      ? html.slice(footerStart, html.indexOf('</footer>', footerStart) + '</footer>'.length)
      : '';
  return `${beforeMain}\n${footer}`;
}

for (const file of directTrafficPages) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const chrome = chromeOnly(html);
  assert.doesNotMatch(
    chrome,
    /href="\/solution-assessment"/,
    `${file} chrome: must not link retired /solution-assessment`,
  );
  assert.match(
    chrome,
    /href="\/pricing">Fixed-price services/,
    `${file} chrome: nav dropdown must point to /pricing`,
  );
  assert.match(
    chrome,
    /href="\/cloud-ai-cost-review"/,
    `${file} chrome: footer must include Cloud & AI Cost Review`,
  );
}

console.log('test-visits-chrome-v166.mjs: OK');