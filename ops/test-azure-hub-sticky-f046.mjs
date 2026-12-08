/** F-046: Azure cost optimization hub sticky → cost-review contact */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const hub = fs.readFileSync(path.join(root, 'azure-cost-optimization.html'), 'utf8');

const block = script.split('// F-046: Azure cost optimization hub')[1].split('// F-037: homepage')[0];
assert.ok(block, 'F-046 Azure hub block present');
assert.match(block, /kind: 'azure_hub'/);
assert.match(block, /contact\?service=cost-review#lead-form/);
assert.match(block, /azureHubEnquiry: true/);
assert.match(script, /click_azure_hub_enquiry/);

assert.match(hub, /azure_hub_f046/);
assert.match(hub, /data-ds-azure-hub-enquiry="1"/);

console.log('PASS F-046 Azure hub sticky');