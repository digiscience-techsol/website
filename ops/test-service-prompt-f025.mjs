#!/usr/bin/env node
/** F-025: Service-specific need label/placeholder on /contact from ?service= */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const contact = fs.readFileSync(path.join(root, 'contact.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

assert.match(contact, /service_prompt_f025/);
assert.match(script, /installServicePromptF025/);
assert.match(script, /DS_SERVICE_PROMPT_F025/);
assert.match(script, /service_prompt_f025_\$\{serviceQueryKey\}/);
assert.match(script, /what cloud or LLM spend should we review/);
assert.match(script, /which AI use case should we assess/);
assert.match(script, /which workflow should we pilot/);
assert.match(script, /service_prompt_f025_generic/);

console.log('test-service-prompt-f025.mjs: OK');