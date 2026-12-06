#!/usr/bin/env node
// Sitemap <lastmod> accuracy helper (no network). Google uses lastmod only if it is
// "consistently and verifiably accurate" and reflects the last significant update.
// Rule used here: lastmod = date of the newest git commit that changed the page file in
// anything other than asset cache-bust tokens (?v=...) or site-wide header/footer boilerplate
// lines (Google: boilerplate such as a footer is not a significant update). Pages that no
// longer exist or are noindex are reported.
//   node ops/sitemap-lastmod.mjs   advisory report only (exit 0). It never edits sitemap.xml: a
//   visual-only or markup-only commit still shows up, so a human decides which dates to move.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
process.chdir(root);
const xml = fs.readFileSync('sitemap.xml', 'utf8');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

function fileFor(p) {
  const c = p === '/' ? ['index.html'] : p.endsWith('/') ? [p.slice(1) + 'index.html'] : [p.slice(1) + '.html', p.slice(1)];
  return c.find((f) => fs.existsSync(f));
}
function significantDate(file) {
  const log = git('log', '--format=%x00%cs', '-p', '--no-color', '--', file);
  for (const chunk of log.split('\x00').slice(1)) {
    const [date, ...rest] = chunk.split('\n');
    const strip = (l) => l.replace(/\?v=[\w.-]+/g, '');
    const plus = [], minus = [];
    for (const l of rest) {
      if (l.startsWith('+++') || l.startsWith('---')) continue;
      if (l.startsWith('+') || l.startsWith('-')) {
        const body = l.slice(1);
        if (/^\s*<(footer\b|header class="topbar")/.test(body)) continue;
        (l[0] === '+' ? plus : minus).push(strip(body));
      }
    }
    if (plus.join('\n') !== minus.join('\n')) return date.trim();
  }
  return null;
}

let changed = 0, problems = 0;
xml.replace(/(<loc>https:\/\/digisciencetechsol\.com([^<]*)<\/loc><lastmod>)([^<]*)(<\/lastmod>)/g, (all, a, p, old, z) => {
  const f = fileFor(p);
  if (!f) { console.log('MISSING FILE', p); problems++; return all; }
  if (/noindex/i.test(fs.readFileSync(f, 'utf8').match(/<meta name="robots"[^>]*>/i)?.[0] || '')) { console.log('NOINDEX IN SITEMAP', p); problems++; }
  const d = significantDate(f);
  if (!d || d === old) return all;
  console.log(`${old} -> ${d}  ${p}`);
  changed++;
  return a + d + z;
});
console.log(`${changed} lastmod value(s) differ from git; ${problems} problem(s).`);
