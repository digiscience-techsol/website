#!/usr/bin/env node
/** F-031: Post-download readiness CTA on governance checklist */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'proof-assets/responsible-ai-governance-checklist.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const planner = fs.readFileSync(path.join(root, 'assets/governance-test-planner.js'), 'utf8');

assert.match(page, /data-ds-f031-cta/);
assert.match(page, /\/contact\?service=readiness#lead-form/);
assert.match(page, /data-ds-f031-contact/);
assert.match(script, /click_contact_form/);
assert.match(script, /installPostDownloadCtaF031/);
assert.match(script, /dsPostDownloadCtaArmF031/);
assert.match(script, /post_download_cta_f031_\$\{arm\}/);
assert.match(script, /readiness: 'ai-readiness-report'/);
assert.match(script, /DS_POST_DOWNLOAD_CTA_F031_SESSION/);
assert.match(planner, /dsOnGovernancePlanDownload/);

console.log('test-post-download-cta-f031.mjs: OK');