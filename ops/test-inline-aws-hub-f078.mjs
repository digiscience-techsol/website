#!/usr/bin/env node
/** F-078: Inline cost-review enquiry on AWS cost optimization hub A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const hub = fs.readFileSync(path.join(root, 'aws-cost-optimization.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(hub, /inline_aws_hub_f078/);
assert.match(hub, /data-ds-f078-panel/);
assert.match(hub, /awsCostOptimizationInlineForm/);
assert.match(hub, /data-ds-form-name="aws_cost_optimization_inline"/);
assert.match(hub, /data-ds-f078-enquiry="1"/);
assert.match(hub, /id="aws-cost-optimization-enquiry-f078"/);

const heroSlice = hub.slice(0, hub.indexOf('Four pillars'));
assert.doesNotMatch(heroSlice, /data-ds-f078-panel/);

assert.match(script, /installInlineFormAbF078/);
assert.match(script, /dsInlineAwsHubArmF078/);
assert.match(script, /inline_aws_hub_f078_\$\{arm\}/);
assert.match(script, /DS_INLINE_AWS_HUB_F078_SESSION/);
assert.match(script, /\/aws-cost-optimization/);

console.log('test-inline-aws-hub-f078.mjs: OK');