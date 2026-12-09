#!/usr/bin/env node
/** F-074: Pricing URL hash → inline form service sync */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const pricing = fs.readFileSync(path.join(root, 'pricing.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(pricing, /pricing_hash_sync_f074/);
assert.match(pricing, /id="cost-review"/);
assert.match(pricing, /id="readiness"/);
assert.match(pricing, /id="pilot"/);
assert.match(script, /installPricingHashSyncF074/);
assert.match(script, /pricing_hash_sync_f074_\$\{arm\}/);
assert.match(script, /DS_PRICING_HASH_TO_CHOOSER_F074/);
assert.match(script, /'cost-review': 'cost'/);
assert.match(script, /readiness: 'readiness'/);
assert.match(script, /pilot: 'pilot'/);
assert.match(script, /dsParsePricingServiceHashF074/);

console.log('test-pricing-hash-sync-f074.mjs: OK');