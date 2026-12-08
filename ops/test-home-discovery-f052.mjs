/** F-052: Homepage service-discovery enquiry chips A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const leadkit = fs.readFileSync(path.join(root, 'functions/_lib/leadkit.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'services.css'), 'utf8');

const block = script.split('// F-052: Homepage #home-service-discovery')[1].split('const dsFinopsContext')[0];
assert.ok(block, 'F-052 home discovery block present');
assert.match(block, /dsHomeDiscoveryArmF052/);
assert.match(block, /home_discovery_f052_/);
assert.match(script, /installHomeDiscoveryChipsF052/);
assert.match(script, /click_home_service_enquiry/);
assert.match(leadkit, /click_home_service_enquiry/);
assert.match(index, /home_discovery_f052/);
assert.match(index, /id="home-service-discovery"/);
assert.match(index, /data-ds-f052-chips/);
assert.match(index, /data-ds-f052-enquiry="cost-review"/);
assert.match(index, /data-ds-f052-enquiry="ai-readiness-report"/);
assert.match(index, /data-ds-f052-enquiry="ai-workflow-pilot"/);
for (const svc of ['/cloud-ai-cost-review', '/ai-readiness-report', '/ai-workflow-pilot']) {
  const start = index.indexOf('id="home-service-discovery"');
  const end = index.indexOf('</nav>', start);
  assert.match(index.slice(start, end), new RegExp(`href="${svc}"`), `crawlable ${svc} link kept in discovery nav`);
}
assert.match(css, /\.home-enquiry-chip/);

console.log('PASS F-052 home discovery enquiry chips');