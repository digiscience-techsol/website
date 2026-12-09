#!/usr/bin/env node
/** F-065: Governance checklist → scorecard strip */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const page = fs.readFileSync(path.join(root, 'proof-assets/responsible-ai-governance-checklist.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(page, /data-ds-f065-strip/);
assert.match(page, /data-ds-f065-scorecard/);
assert.match(page, /governance-scorecard-strip/);
assert.match(page, /\/ai-governance-readiness-scorecard/);
assert.match(script, /installChecklistScorecardStripF065/);
assert.match(script, /checklist_scorecard_f065_\$\{arm\}/);
assert.match(script, /click_checklist_scorecard_hop/);
assert.match(script, /governance_checklist_scorecard_strip/);
assert.match(script, /DS_CHECKLIST_SCORECARD_F065_SESSION/);
assert.ok(SIGNAL_EVENTS.has('click_checklist_scorecard_hop'));

console.log('test-checklist-scorecard-strip-f065.mjs: OK');