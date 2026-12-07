#!/usr/bin/env node
/** V-151 / V-008: Core Web Vitals hygiene on five money URLs */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');

const pages = {
  'contact.html': {
    preloadStyle: true,
    deferServices: false,
    deferPlanner: false,
    configDefer: true,
    speedF010: true,
    noEagerTurnstile: true,
  },
  'pricing.html': {
    preloadStyle: true,
    deferServices: true,
    deferPlanner: false,
    configDefer: true,
  },
  'cloud-ai-cost-review.html': {
    preloadStyle: true,
    deferServices: false,
    deferPlanner: false,
    configDefer: true,
  },
  'proof-assets/responsible-ai-governance-checklist.html': {
    preloadStyle: true,
    deferServices: false,
    deferPlanner: true,
    configDefer: true,
    speedF010: true,
    noEagerTurnstile: true,
  },
  'aws-cost-explorer-alternatives.html': {
    preloadPremium: true,
    configDefer: true,
  },
};

for (const [file, rules] of Object.entries(pages)) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const label = file;
  if (rules.preloadStyle) {
    assert.match(html, /rel="preload" href="\/style\.css\?v=growth1" as="style"/, `${label}: preload style.css`);
  }
  if (rules.preloadPremium) {
    assert.match(html, /rel="preload" href="\/premium\.css\?v=premium7" as="style"/, `${label}: preload premium.css`);
  }
  if (rules.deferServices) {
    assert.match(
      html,
      /href="\/services\.css[^"]+" media="print" onload="this\.media='all'"/,
      `${label}: non-blocking services.css`,
    );
  }
  if (rules.deferPlanner) {
    assert.match(
      html,
      /governance-test-planner\.css\?v=1" media="print" onload="this\.media='all'"/,
      `${label}: non-blocking governance-test-planner.css`,
    );
  }
  if (rules.configDefer) {
    assert.match(html, /<script src="\/config\.js\?v=lead2" defer><\/script>/, `${label}: defer config.js`);
  }
  if (rules.speedF010) {
    assert.match(html, /speed_f010/, `${label}: speed_f010 variant`);
  }
  if (rules.noEagerTurnstile) {
    assert.doesNotMatch(html, /turnstile\/v0\/api\.js/, `${label}: no eager Turnstile script`);
    assert.match(html, /cf-turnstile/, `${label}: Turnstile mount kept`);
  }
}

console.log('test-cwv-money-urls-v151.mjs: OK');