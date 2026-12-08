/** F-048: AWS cost audit checklist guide sticky → cost-review contact */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const guide = fs.readFileSync(path.join(root, 'guides/aws-cost-audit-checklist/index.html'), 'utf8');

const block = script.split('// F-048: AWS cost audit checklist guide')[1].split('// F-043: AWS cost optimization hub')[0];
assert.ok(block, 'F-048 AWS audit guide block present');
assert.match(block, /kind: 'aws_audit_guide'/);
assert.match(block, /contact\?service=cost-review#lead-form/);
assert.match(block, /awsAuditGuideEnquiry: true/);
assert.match(script, /click_aws_audit_guide_enquiry/);

assert.match(guide, /aws_audit_guide_f048/);
assert.match(guide, /data-ds-aws-audit-guide-enquiry="1"/);
assert.match(guide, /id="aws-audit-guide-priced-services"/);

console.log('PASS F-048 AWS audit guide sticky');