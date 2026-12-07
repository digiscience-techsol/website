import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const hubs = [
  { file: 'aws-cost-optimization.html', sectionId: 'aws-cost-optimization-priced-services' },
  { file: 'azure-cost-optimization.html', sectionId: 'azure-cost-optimization-priced-services' },
  { file: 'gcp-cost-optimization.html', sectionId: 'gcp-cost-optimization-priced-services' },
];

for (const { file, sectionId } of hubs) {
  test(`${file} has priced-services module and crawlable links to three service URLs`, () => {
    const html = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(html, new RegExp(`id="${sectionId}"`));
    for (const svc of ['/cloud-ai-cost-review', '/ai-readiness-report', '/ai-workflow-pilot']) {
      assert.ok(
        (html.match(new RegExp(`href="${svc}"`, 'g')) || []).length >= 2,
        `expected multiple crawlable links to ${svc} in ${file}`,
      );
    }
    const start = html.indexOf(`id="${sectionId}"`);
    const section = html.slice(start, html.indexOf('</section>', start) + 10);
    assert.match(section, /24,999|24999/);
    assert.match(section, /29,999|29999/);
    assert.match(section, /74,999|74999/);
  });
}