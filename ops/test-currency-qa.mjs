// F-017: INR/USD display QA — no-JS dual fallback, toggle wiring, cookie persistence, invoice note, price book.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const script = read('script.js');
let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed += 1; };

const PRICE_PAGES = [
  'index.html',
  'pricing.html',
  'cloud-ai-cost-review.html',
  'ai-readiness-report.html',
  'ai-workflow-pilot.html',
];

const REQUIRED_PAIRS = [
  ['data-ds-inr="₹24,999"', 'data-ds-usd="$499"'],
  ['data-ds-inr="₹29,999"', 'data-ds-usd="$799"'],
  ['data-ds-inr="₹74,999"', 'data-ds-usd="$1,800"'],
];

const dualFallback = (html, tagPattern) => {
  const re = new RegExp(`<${tagPattern}[^>]*data-ds-inr="([^"]*)"[^>]*data-ds-usd="([^"]*)"[^>]*>([^<]*)</${tagPattern}>`, 'g');
  const bad = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    const [, inr, usd, inner] = m;
    const ok = inner.includes('/') || (inner.includes(inr.replace(/^\+?\s*/, '').slice(0, 2)) && inner.includes(usd.slice(0, 1)));
    if (!ok) bad.push(inner.trim());
  }
  return bad;
};

for (const f of PRICE_PAGES) {
  const h = read(f);
  check(`${f} has cur-toggle + currency buttons`, /cur-toggle/.test(h) && /data-ds-currency-btn="INR"/.test(h) && /data-ds-currency-btn="USD"/.test(h));
  check(`${f} invoice-country cur-note near toggle`, /cur-note/.test(h) && /invoiced in/i.test(h) && /toggle changes the display only/i.test(h));
  const badSpans = dualFallback(h, 'span');
  check(`${f} no-JS dual fallback on all priced spans (${badSpans.length} bad)`, badSpans.length === 0);
  for (const [inr, usd] of REQUIRED_PAIRS) {
    if (f === 'ai-readiness-report.html' && inr.includes('24,999')) continue;
    if (f === 'cloud-ai-cost-review.html' && inr.includes('29,999')) continue;
    if (f === 'cloud-ai-cost-review.html' && inr.includes('74,999')) continue;
    if (f === 'ai-readiness-report.html' && inr.includes('74,999')) continue;
    if (f === 'ai-workflow-pilot.html' && inr.includes('24,999')) continue;
    if (f === 'ai-workflow-pilot.html' && inr.includes('29,999')) continue;
    if ((f === 'index.html' || f === 'pricing.html') && !inr.includes('24,999') && !inr.includes('29,999') && !inr.includes('74,999')) continue;
    if (f === 'index.html' || f === 'pricing.html') {
      check(`${f} lists ${inr}`, h.includes(inr) && h.includes(usd));
    }
  }
  check(`${f} F-017 variant currency_qa_f017`, /currency_qa_f017/.test(h));
}

check('script persists ds_currency cookie', /COOKIE_NAME = 'ds_currency'/.test(script) && /writeCookieCurrency/.test(script));
check('script sets aria-pressed on toggle', /aria-pressed/.test(script) && /data-ds-currency-btn/.test(script));
check('services.css tabular nums on price-val', /font-variant-numeric:\s*tabular-nums/.test(read('services.css')));

// Cookie persistence + applyCurrency in isolated VM.
{
  const start = script.indexOf('const initGeoCurrency = () => {');
  const end = script.indexOf('initGeoCurrency();', start);
  const block = script.slice(start, end);
  const cookies = [];
  const doc = {
    cookie: '',
    documentElement: { setAttribute() {} },
    querySelectorAll: () => [],
  };
  Object.defineProperty(doc, 'cookie', {
    get: () => cookies.join('; '),
    set: (v) => {
      const [pair] = String(v).split(';');
      const [k] = pair.split('=');
      const rest = cookies.filter((c) => !c.startsWith(`${k}=`));
      rest.push(pair.trim());
      cookies.length = 0;
      cookies.push(...rest);
    },
  });
  const ctx = {
    document: doc,
    window: {
      location: { pathname: '/pricing', search: '' },
      sessionStorage: { getItem: () => null, setItem() {} },
    },
    navigator: { languages: ['en-US'], language: 'en-US' },
    Intl,
    trackEvent() {},
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(`${block}\ninitGeoCurrency();\n`, ctx);
  check('cookie set after initGeoCurrency', /ds_currency=(INR|USD)/.test(doc.cookie));
}

if (failed) {
  console.error(`${failed} currency QA checks failed`);
  process.exit(1);
}
console.log('Currency QA checks passed');