/** F-045: Landing zone readiness guide sticky → cost-review contact */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const guide = fs.readFileSync(path.join(root, 'guides/azure-aws-ai-landing-zone-readiness/index.html'), 'utf8');

const block = script.split('// F-045: Landing zone readiness guide')[1].split('// F-037: homepage')[0];
assert.ok(block, 'F-045 landing zone guide block present');
assert.match(block, /kind: 'landing_zone_guide'/);
assert.match(block, /contact\?service=cost-review#lead-form/);
assert.match(block, /landingZoneGuideEnquiry: true/);
assert.match(script, /click_landing_zone_enquiry/);

assert.match(guide, /landing_zone_f045/);
assert.match(guide, /data-ds-landing-zone-enquiry="1"/);

console.log('PASS F-045 landing zone guide sticky');