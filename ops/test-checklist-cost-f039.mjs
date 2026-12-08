#!/usr/bin/env node
/** F-039: Above-fold FinOps cost-review CTA on governance checklist */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'proof-assets/responsible-ai-governance-checklist.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /data-ds-f039-cta/);
assert.match(page, /data-ds-f039-contact/);
assert.match(page, /\/contact\?service=cost-review#lead-form/);
assert.match(page, /INR 24,999 \/ USD 499/);
assert.match(script, /installChecklistCostCtaF039/);
assert.match(script, /checklist_cost_f039_\$\{arm\}/);
assert.match(script, /governance_checklist_hero_finops_cost/);
assert.match(script, /click_contact_form/);
assert.match(script, /DS_CHECKLIST_COST_F039_SESSION/);

console.log('test-checklist-cost-f039.mjs: OK');