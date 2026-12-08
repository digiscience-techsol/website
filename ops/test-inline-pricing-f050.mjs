#!/usr/bin/env node
/** F-050: Inline pricing enquiry A/B + chooser sync */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const pricing = fs.readFileSync(path.join(root, 'pricing.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(pricing, /inline_pricing_f050/);
assert.match(pricing, /id="pricing-inline-enquiry-f050"/);
assert.match(pricing, /pricingInlineForm/);
assert.match(pricing, /data-ds-form-name="pricing_inline"/);
assert.match(pricing, /data-ds-validate-as="contact"/);
assert.match(pricing, /id="pricing-inline-enquiry-f050"/);
assert.match(script, /installInlineFormAbF050/);
assert.match(script, /dsInlineFormArmF050/);
assert.match(script, /inline_pricing_f050_\$\{arm\}/);
assert.match(script, /DS_INLINE_FORM_F050_SESSION/);
assert.match(script, /dsPricingEnquiryHrefF050/);
assert.match(script, /data-ds-chooser-enquiry-f050/);

console.log('test-inline-pricing-f050.mjs: OK');