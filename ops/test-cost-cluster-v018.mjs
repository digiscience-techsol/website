import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const slugs = [
  { slug: 'aws-cost-audit-checklist', service: '/cloud-ai-cost-review' },
  { slug: 'export-cloud-billing-data-aws-azure-gcp', service: '/cloud-ai-cost-review' },
  { slug: 'llm-token-cost-reduction', service: '/cloud-ai-cost-review' },
  { slug: 'finops-for-ai-explained', service: '/cloud-ai-cost-review' },
  { slug: 'why-ai-pilots-stall', service: '/ai-readiness-report' },
];

const sitemap = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');

for (const { slug, service } of slugs) {
  test(`V-018 cluster page /guides/${slug}/`, () => {
    const html = readFileSync(new URL(`../guides/${slug}/index.html`, import.meta.url), 'utf8');
    const canonical = `https://digisciencetechsol.com/guides/${slug}/`;
    assert.match(html, new RegExp(`rel="canonical" href="${canonical}"`));
    assert.match(html, new RegExp(`href="${service}"`));
    assert.match(html, /id="cost-ai-guide-cluster"/);
    assert.match(html, /application\/ld\+json/);
    assert.match(sitemap, new RegExp(slug));
    for (const other of slugs) {
      if (other.slug === slug) continue;
      assert.match(html, new RegExp(`/guides/${other.slug}/`));
    }
  });
}

test('why-ai-pilots-stall links to workflow pilot', () => {
  const html = readFileSync(new URL('../guides/why-ai-pilots-stall/index.html', import.meta.url), 'utf8');
  assert.match(html, /href="\/ai-workflow-pilot"/);
});