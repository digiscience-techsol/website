#!/usr/bin/env node
/** F-044: RFQ triage guide sticky → workflow-pilot contact */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const script = read('script.js');
const block = script.split('// F-044: RFQ triage guide')[1].split('// F-037: homepage')[0];
assert.ok(block, 'F-044 rfq guide block present');
assert.match(block, /kind: 'rfq_guide'/);
assert.match(block, /contact\?service=ai-workflow-pilot#lead-form/);
assert.match(block, /click_service_ai-workflow-pilot/);
assert.match(script, /click_rfq_guide_enquiry/);

const guide = read('guides/enquiry-process-flowchart-and-rfq-triage/index.html');
assert.match(guide, /rfq_guide_f044/);
assert.match(guide, /data-ds-rfq-enquiry="1"/);

console.log('test-rfq-guide-sticky-f044.mjs: OK');