/** F-068: Chat widget persistent priced-service quick paths */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

const block = script.split('// F-068: Persistent in-widget priced-service quick paths')[1].split('const initLeadAssistant')[0];
assert.ok(block, 'F-068 priced paths block present');
assert.match(block, /chat_priced_paths_f068_/);
assert.match(block, /dsChatPricedPathsArmF068/);

const mount = script.split('const mountChatPricedPathsF068')[1].split('const mountChatServiceHandoffF047')[0];
assert.match(mount, /contact\?service=cost-review#lead-form/);
assert.match(mount, /contact\?service=ai-readiness-report#lead-form/);
assert.match(mount, /contact\?service=ai-workflow-pilot#lead-form/);
assert.match(mount, /chat_service_link_click/);
assert.match(mount, /no auto-submit/);

assert.match(script, /chat_service_link_click: 'chat_service_link_click'/);
assert.ok(SIGNAL_EVENTS.has('chat_service_link_click'));

const handoff = script.split('const mountChatServiceHandoffF047')[1].split('const scrollMessages')[0];
assert.match(handoff, /chatPricedPathsArmF068 === 'paths'/);

const css = fs.readFileSync(path.join(root, 'premium.css'), 'utf8');
assert.match(css, /\.ai-chat-priced-paths-f068/);

console.log('PASS F-068 chat priced-service quick paths');