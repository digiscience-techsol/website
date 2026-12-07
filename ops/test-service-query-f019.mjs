#!/usr/bin/env node
/** F-019: service query alias + priced-service contact links */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const script = read('script.js');
assert.match(script, /SERVICE_QUERY_ALIASES[\s\S]*cost:\s*'cost-review'/);
assert.match(script, /serviceQueryKey/);
assert.match(script, /serviceOptions\[serviceQueryKey\]/);

const costPage = read('cloud-ai-cost-review.html');
assert.doesNotMatch(costPage, /contact\?service=cost#/);
assert.ok((costPage.match(/contact\?service=cost-review#lead-form/g) || []).length >= 2, 'cost review page CTAs use cost-review');

assert.ok((read('ai-readiness-report.html').match(/contact\?service=ai-readiness-report#lead-form/g) || []).length >= 2);
assert.ok((read('ai-workflow-pilot.html').match(/contact\?service=ai-workflow-pilot#lead-form/g) || []).length >= 2);

assert.match(read('contact.html'), /id="formSelectionNote"/);
assert.match(read('contact.html'), /id="service" name="service"/);
assert.match(read('contact.html'), /service_query_f019/);

console.log('test-service-query-f019.mjs: OK');