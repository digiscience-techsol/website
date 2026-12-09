#!/usr/bin/env node
/** F-081: Inline cost-review enquiry on Cloud & AI Cost Review service page A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'cloud-ai-cost-review.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /inline_cost_review_f081/);
assert.match(page, /data-ds-f081-panel/);
assert.match(page, /cloudAiCostReviewInlineFormF081/);
assert.match(page, /data-ds-form-name="cost_review_inline"/);
assert.match(page, /data-ds-f081-enquiry="1"/);
assert.match(page, /id="cost-review-enquiry-f081"/);

const heroSlice = page.slice(0, page.indexOf('What you get'));
assert.doesNotMatch(heroSlice, /data-ds-f081-panel/);

assert.match(script, /installInlineFormAbF081/);
assert.match(script, /dsInlineCostReviewArmF081/);
assert.match(script, /inline_cost_review_f081_\$\{arm\}/);
assert.match(script, /DS_INLINE_COST_REVIEW_F081_SESSION/);
assert.match(script, /\/cloud-ai-cost-review/);
assert.match(script, /data-ds-f081-enquiry="1"/);

console.log('test-inline-cost-review-f081.mjs: OK');