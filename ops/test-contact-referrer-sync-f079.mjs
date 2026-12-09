#!/usr/bin/env node
/** F-079: /contact internal-referrer service sync + chip reinforcement */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const contact = read('contact.html');
const script = read('script.js');

assert.match(contact, /contact_referrer_sync_f079/);
assert.match(script, /dsRunContactReferrerSyncF079/);
assert.match(script, /DS_CONTACT_REFERRER_SERVICE_F079/);
assert.match(script, /contact_referrer_sync_f079_\$\{arm\}/);
assert.match(script, /dsSameOriginReferrerPathF079/);
assert.match(script, /dsContactReferrerChipLineF079/);
assert.match(script, /dsApplyContactServiceQueryPrefill/);

console.log('test-contact-referrer-sync-f079.mjs: OK');