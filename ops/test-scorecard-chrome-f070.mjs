#!/usr/bin/env node
/** F-070 / V-188: scorecard chrome + post-result enquiry path — no retired offer hrefs */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const file = 'ai-governance-readiness-scorecard.html';
const html = fs.readFileSync(path.join(root, file), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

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

const resultStart = html.indexOf('id="scResult"');
assert.ok(resultStart >= 0, `${file}: missing #scResult`);
const resultBlock = html.slice(resultStart, html.indexOf('</div></section>', resultStart));
assert.doesNotMatch(resultBlock, retired, `${file} post-result: must not link retired /solution-assessment`);
assert.match(resultBlock, /sample-solution-assessment/, `${file} post-result: synthetic sample proof link remains`);

assert.match(html, /scorecard_chrome_f070/, `${file}: variant token scorecard_chrome_f070`);
assert.match(script, /scorecardChromeF070: true/);
assert.match(script, /kind: 'scorecard'[\s\S]*noNudge: true/);
assert.match(script, /\/contact\?service=ai-readiness-report#lead-form/);

console.log('test-scorecard-chrome-f070.mjs: OK');