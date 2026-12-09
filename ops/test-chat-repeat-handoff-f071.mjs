/** F-071: Chat repeat-open priced-service handoff panel */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

const block = script.split('// F-071: Repeat-open priced-service handoff panel')[1].split('const initLeadAssistant')[0];
assert.ok(block, 'F-071 repeat handoff block present');
assert.match(block, /chat_repeat_handoff_f071_/);
assert.match(block, /dsChatRepeatHandoffArmF071/);
assert.match(block, /DS_CHAT_OPEN_COUNT_F071/);

const mount = script.split('const mountChatRepeatHandoffF071')[1].split('const mountChatServiceHandoffF047')[0];
assert.match(mount, /openCount < 2/);
assert.match(mount, /Welcome back/);
assert.match(mount, /contact\?service=cost-review#lead-form/);
assert.match(mount, /chat_service_link_click/);
assert.match(mount, /handoff: 'repeat_open'/);
assert.match(mount, /ai-chat-repeat-handoff-dismiss/);
assert.match(mount, /ai-chat-handoff-f047/);

const setOpen = script.split('const setOpen = (open, source')[1].split('toggle.addEventListener')[0];
assert.match(setOpen, /mountChatRepeatHandoffF071/);
assert.match(setOpen, /dsChatRepeatHandoffVariantTokenF071/);

assert.ok(SIGNAL_EVENTS.has('chat_service_link_click'));

const css = fs.readFileSync(path.join(root, 'premium.css'), 'utf8');
assert.match(css, /\.ai-chat-repeat-handoff-f071/);

console.log('PASS F-071 chat repeat-open handoff');