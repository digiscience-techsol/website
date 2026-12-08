/** F-047: Chat widget service handoff → /contact?service= */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

const block = script.split('// F-047: Chat service handoff')[1].split('const initLeadAssistant')[0];
assert.ok(block, 'F-047 chat handoff block present');
assert.match(block, /chat_handoff_f047_/);
assert.match(block, /dsChatHandoffArmF047/);

const mount = script.split('const mountChatServiceHandoffF047')[1].split('const scrollMessages')[0];
assert.match(mount, /contact\?service=cost-review#lead-form/);
assert.match(mount, /contact\?service=ai-readiness-report#lead-form/);
assert.match(mount, /contact\?service=ai-workflow-pilot#lead-form/);
assert.match(mount, /chat_service_handoff_click/);
assert.match(mount, /ai-chat-handoff-dismiss/);
assert.match(script, /chat_service_handoff_click: 'chat_service_handoff_click'/);

assert.ok(SIGNAL_EVENTS.has('chat_service_handoff_click'));

const css = fs.readFileSync(path.join(root, 'premium.css'), 'utf8');
assert.match(css, /\.ai-chat-handoff-f047/);

console.log('PASS F-047 chat service handoff');