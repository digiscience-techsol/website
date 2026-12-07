#!/usr/bin/env node
/** F-033: No retired /solution-assessment in chrome on /contact and /; F-028 contact intro */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');

function noRetiredChrome(file) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  assert.doesNotMatch(html, /href="\/solution-assessment"/, `${file}: must not link retired /solution-assessment`);
}

noRetiredChrome('contact.html');
noRetiredChrome('index.html');

const contact = fs.readFileSync(path.join(root, 'contact.html'), 'utf8');
assert.match(contact, /contact_nav_trust_f033/);
assert.match(contact, /contact_intro_f028/);
assert.match(contact, /contactIntroF028/);
assert.match(contact, /2 business days/);
assert.match(contact, /href="\/cloud-ai-cost-review"/);
assert.match(contact, /href="\/ai-readiness-report"/);
assert.match(contact, /href="\/ai-workflow-pilot"/);

console.log('test-contact-nav-trust-f033.mjs: OK');