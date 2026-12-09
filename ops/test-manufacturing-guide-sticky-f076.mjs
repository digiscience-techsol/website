#!/usr/bin/env node
/** F-076: Manufacturing enquiry workflow guide sticky → cost-review contact */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const script = read('script.js');
const block = script.split('// F-076: Manufacturing enquiry workflow guide')[1].split('// F-048: AWS cost audit checklist guide')[0];
assert.ok(block, 'F-076 manufacturing guide block present');
assert.match(block, /kind: 'manufacturing_guide'/);
assert.match(block, /contact\?service=cost-review#lead-form/);
assert.match(block, /click_service_cost-review/);
assert.match(block, /manufacturingGuideEnquiry: true/);
assert.match(script, /click_manufacturing_guide_enquiry/);
assert.match(script, /manufacturing_guide/);

const guide = read('guides/manufacturing-enquiry-workflow/index.html');
assert.match(guide, /manufacturing_guide_f076/);
assert.match(guide, /data-ds-manufacturing-guide-enquiry="1"/);
assert.doesNotMatch(guide, /href="\/solution-assessment"/);

console.log('test-manufacturing-guide-sticky-f076.mjs: OK');