#!/usr/bin/env node
/** F-056: Scorecard result panel disclosure-benchmark peer line A/B */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const sc = read('ai-governance-readiness-scorecard.html');
const script = read('script.js');

assert.match(sc, /scorecard_benchmark_f056/);
assert.match(sc, /\.sc-benchmark-f056/);
assert.match(script, /installScorecardBenchmarkF056/);
assert.match(script, /dsScorecardBenchmarkArmF056/);
assert.match(script, /scorecard_benchmark_f056_\$\{arm\}/);
assert.match(script, /scBenchmarkF056/);
assert.match(script, /DS_SCORECARD_BENCHMARK_F056_SESSION/);
assert.match(script, /4\.2\/10/);

console.log('test-scorecard-benchmark-f056.mjs: OK');