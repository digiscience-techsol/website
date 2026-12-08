/** F-043: AWS cost optimization hub sticky → cost-review contact */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const hub = fs.readFileSync(path.join(root, 'aws-cost-optimization.html'), 'utf8');

const block = script.split('// F-043: AWS cost optimization hub')[1].split('// F-046: Azure cost optimization hub')[0];
assert.ok(block, 'F-043 AWS hub block present');
assert.match(block, /kind: 'aws_hub'/);
assert.match(block, /contact\?service=cost-review#lead-form/);
assert.match(block, /awsHubEnquiry: true/);
assert.match(script, /click_aws_hub_enquiry/);
assert.doesNotMatch(
  script.split('const commercial = [')[1].split('];')[0],
  /'\/aws-cost-optimization'/,
  'aws hub must not fall through commercial sticky',
);

assert.match(hub, /aws_hub_f043/);
assert.match(hub, /data-ds-aws-hub-enquiry="1"/);

console.log('PASS F-043 AWS hub sticky');