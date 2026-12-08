#!/usr/bin/env node
/** F-027: Chooser complete → pricing quick_need scroll/focus + service-matched hint */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const pricing = fs.readFileSync(path.join(root, 'pricing.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(pricing, /chooser_quick_f027/);
assert.match(pricing, /id="pricing-inline-enquiry-f050"/);
assert.match(pricing, /data-ds-gate-marker="chooser_quick_f027"/);
assert.match(script, /dsApplyChooserQuickNeedF027/);
assert.match(script, /DS_CHOOSER_TO_SERVICE_F027/);
assert.match(script, /chooser_quick_f027/);
assert.match(script, /chooser_quick: 'f027'/);
assert.match(script, /data-ds-chooser-quick-f027/);
assert.match(script, /serviceKey: 'cost-review'/);

console.log('test-chooser-quick-f027.mjs: OK');