/** F-077: Scope-honesty strip above FinOps hub inline forms */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const cloud = read('cloudability-alternatives.html');
const aws = read('aws-cost-explorer-alternatives.html');
const script = read('script.js');

assert.match(cloud, /alt_scope_trust_f077/);
assert.match(aws, /alt_scope_trust_f077/);
assert.match(cloud, /data-ds-f077-scope/);
assert.match(aws, /data-ds-f077-scope/);
assert.match(cloud, /ds-alt-scope-strip/);
assert.match(aws, /Billing export only/);

assert.match(script, /installAltScopeTrustF077/);
assert.match(script, /alt_scope_trust_f077_\$\{arm\}/);
assert.match(script, /data-ds-f077-scope/);
assert.match(script, /dsAltScopeTrustArmF077/);

console.log('test-alt-scope-trust-f077.mjs: OK');