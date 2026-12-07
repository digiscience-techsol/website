#!/usr/bin/env node
/** F-038: /pricing sticky → message-matched contact from chooser state */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const script = read('script.js');
const priceBlock = script.split("p === '/pricing'")[1].split('// F-037')[0];
assert.ok(priceBlock, 'pricing context block present');
assert.match(priceBlock, /kind: 'pricing'/);
assert.match(script, /DS_PRICING_STICKY_F038[\s\S]*?click_service_cost-review/);
assert.match(priceBlock, /pricingEnquiry: true/);
assert.match(script, /dsSetPricingStickyChooserF038/);
assert.match(script, /click_pricing_enquiry/);

const pricing = read('pricing.html');
assert.match(pricing, /pricing_sticky_f038/);

console.log('test-pricing-sticky-f038.mjs: OK');