// V-019: cloud waste triage must expose a browser-only waste range and route to Cloud & AI Cost Review.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'cloud-waste-triage.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'assets/cloud-waste-triage.js'), 'utf8');
let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) failed += 1;
};

check('page mounts triage widget', /data-cloud-waste-triage/.test(html));
check('page links to Cloud & AI Cost Review', /href="\/cloud-ai-cost-review"/.test(html));
check('estimator copy in hero', /cost.waste|waste estimat/i.test(html));
check('JS computes waste range', /estimateWaste|wasteLow|wasteHigh/.test(js));
check('JS shows ranked levers', /cwt-levers|leverRows|top levers/i.test(js));
check('JS enquiry CTA to contact cost-review', /\/contact\?service=cost-review#lead-form/.test(js) && /cwt-enquiry-contact/.test(js));
check('JS service scope link retained', /cwt-cost-review-link/.test(js) && /\/cloud-ai-cost-review/.test(js));
check('JS tracks completion', /cloud_waste_triage_complete/.test(js));
check('JS tracks cost-review click', /click_service_cost-review/.test(js));
check('no estimate API fetch', !/fetch\([^)]*estimate/i.test(js));

if (failed) process.exit(1);
console.log('All cloud-waste-estimator checks passed.');