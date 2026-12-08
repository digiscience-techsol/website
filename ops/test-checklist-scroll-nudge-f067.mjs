#!/usr/bin/env node
/** F-067: Scroll-depth line nudge on governance checklist */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'proof-assets/responsible-ai-governance-checklist.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /checklist_scroll_nudge_f067/);
assert.match(script, /installChecklistScrollNudgeF067/);
assert.match(script, /checklist_scroll_nudge_f067_\$\{arm\}/);
assert.match(script, /DS_CHECKLIST_NUDGE_F067_SESSION/);
assert.match(script, /variant: nudgeVariant/);
assert.match(script, /trigger: 'scroll_50'/);
assert.match(script, /ds-checklist-line-nudge-f067/);

console.log('test-checklist-scroll-nudge-f067.mjs: OK');