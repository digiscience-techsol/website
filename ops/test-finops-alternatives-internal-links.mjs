import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const pages = [
  {
    file: 'cloudability-alternatives.html',
    sectionId: 'cloudability-alternatives-priced-cost-review',
  },
  {
    file: 'aws-cost-explorer-alternatives.html',
    sectionId: 'aws-cost-explorer-alternatives-priced-cost-review',
  },
];

for (const { file, sectionId } of pages) {
  test(`${file}: FinOps hub has priced Cloud & AI Cost Review section and crawlable anchors`, () => {
    const html = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(html, new RegExp(`id="${sectionId}"`));
  const section = html.slice(
      html.indexOf(`id="${sectionId}"`),
      html.indexOf('</section>', html.indexOf(`id="${sectionId}"`)) + 10,
    );
    assert.match(section, /href="\/cloud-ai-cost-review"/);
    assert.match(section, /24,999|24999/);
    const costReviewLinks = html.match(/href="\/cloud-ai-cost-review"/g) || [];
    assert.ok(costReviewLinks.length >= 3, `expected ≥3 crawlable links to /cloud-ai-cost-review in ${file}, got ${costReviewLinks.length}`);
  });
}