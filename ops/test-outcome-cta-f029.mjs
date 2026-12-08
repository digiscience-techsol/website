/** F-029: Outcome-first sticky CTA copy A/B on RBI checklist + DPDP pages */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const rbi = fs.readFileSync(path.join(root, 'rbi-free-ai-implementation-checklist.html'), 'utf8');
const dpdp = fs.readFileSync(path.join(root, 'dpdp-rules-ai-compliance-nbfc.html'), 'utf8');

assert.ok(script.includes('DS_OUTCOME_CTA_F029_PATHS'), 'F-029 paths set present');
assert.ok(script.includes('dsOutcomeCtaArmF029'), 'F-029 arm helper present');
assert.match(script, /See my RBI gap list/);
assert.match(script, /Preview a 7-day assessment/);
assert.match(script, /installOutcomeCtaAbF029/);
assert.match(script, /outcome_cta_f029_\$\{arm\}/);

const rbiCtx = script.split("p === '/rbi-free-ai-implementation-checklist'")[1].split("p === '/dpdp-rules-ai-compliance-nbfc'")[0];
const dpdpCtx = script.split("p === '/dpdp-rules-ai-compliance-nbfc'")[1].split("p === '/pricing'")[0];
assert.match(rbiCtx, /dsOutcomeCtaArmF029\(\) === 'outcome'/);
assert.match(dpdpCtx, /dsOutcomeCtaArmF029\(\) === 'outcome'/);
assert.match(rbiCtx, /track: 'scorecard'/);
assert.match(dpdpCtx, /track: 'sample'/);

assert.match(rbi, /outcome_cta_f029/);
assert.match(dpdp, /outcome_cta_f029/);

console.log('PASS F-029 outcome sticky CTA');