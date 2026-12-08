/** F-066: Priced-services footer strip on RBI + DPDP free pages */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const rbi = fs.readFileSync(path.join(root, 'rbi-free-ai-implementation-checklist.html'), 'utf8');
const dpdp = fs.readFileSync(path.join(root, 'dpdp-rules-ai-compliance-nbfc.html'), 'utf8');

assert.ok(SIGNAL_EVENTS.has('click_free_resource_enquiry'));
assert.match(script, /DS_FREE_RESOURCE_STRIP_F066_PATHS/);
assert.match(script, /installFreeResourceStripF066/);
assert.match(script, /free_resource_strip_f066_\$\{arm\}/);
assert.match(script, /click_free_resource_enquiry/);
assert.match(script, /utm_source=free_resource/);

assert.match(rbi, /free_resource_strip_f066/);
assert.match(dpdp, /free_resource_strip_f066/);
assert.match(rbi, /data-ds-f066-control-cta/);
assert.match(dpdp, /data-ds-f066-control-cta/);
const rbiMain = rbi.split('<main>')[1].split('</main>')[0];
const dpdpMain = dpdp.split('<main>')[1].split('</main>')[0];
assert.doesNotMatch(rbiMain, /href="\/solution-assessment"/);
assert.doesNotMatch(dpdpMain, /href="\/solution-assessment"/);
assert.match(rbi, /contact\?service=ai-readiness-report/);
assert.match(dpdp, /contact\?service=ai-readiness-report/);

console.log('PASS F-066 free resource priced strip');