#!/usr/bin/env node
/** F-053: Hero AI Readiness enquiry beside F-039 on governance checklist */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'proof-assets/responsible-ai-governance-checklist.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /data-ds-f053-cta/);
assert.match(page, /data-ds-f053-contact/);
assert.match(page, /governance-hero-enquiry-pair/);
assert.match(page, /\/contact\?service=readiness#lead-form/);
assert.match(page, /INR 29,999 \/ USD 799/);
assert.match(page, /sample-solution-assessment/);
assert.match(script, /installChecklistReadinessCtaF053/);
assert.match(script, /checklist_readiness_f053_\$\{arm\}/);
assert.match(script, /click_checklist_readiness_enquiry/);
assert.match(script, /governance_checklist_hero_readiness/);
assert.match(script, /DS_CHECKLIST_READINESS_F053_SESSION/);

console.log('test-checklist-readiness-f053.mjs: OK');