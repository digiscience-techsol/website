#!/usr/bin/env node
/** F-069: Scroll-depth line nudge on home + pricing → quick enquiry */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const pricing = fs.readFileSync(path.join(root, 'pricing.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(index, /pricing_scroll_nudge_f069/);
assert.match(pricing, /pricing_scroll_nudge_f069/);
assert.match(pricing, /id="pricing-quick-need"/);
assert.match(script, /installPricingScrollNudgeF069/);
assert.match(script, /pricing_scroll_nudge_f069_\$\{arm\}/);
assert.match(script, /DS_PRICING_NUDGE_F069_SESSION/);
assert.match(script, /kind: nudgeKind/);
assert.match(script, /pricing_quick_need/);
assert.match(script, /trigger: 'scroll_50'/);
assert.match(script, /ds-pricing-line-nudge-f069/);

console.log('test-pricing-scroll-nudge-f069.mjs: OK');