// F-036: gate-stable isolated HTML for F-011 + F-013 on /contact; enforced in validate-public-site.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contact = fs.readFileSync(path.join(root, 'contact.html'), 'utf8');
const formBlock = contact.match(/<form[^>]*id="contactForm"[\s\S]*?<\/form>/)?.[0] || '';
const validator = fs.readFileSync(path.join(root, 'ops', 'validate-public-site.mjs'), 'utf8');
let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) failed += 1;
};

check('contact variant contact_f036_gate', /contact_f036_gate/.test(contact));
check('gate comment a11y_f013', /ds-gate-marker:\s*a11y_f013/.test(contact));
check('gate comment social_proof_f011', /ds-gate-marker:\s*social_proof_f011/.test(contact));
check('contactForm data-ds-f011-f013-gate static', /id="contactForm"[^>]*data-ds-f011-f013-gate="static"/.test(contact));
check('static error summary in form', /class="ds-form-error-summary"/.test(formBlock));
check('static true-proof in form', /class="ds-true-proof"/.test(formBlock));
check('validate-public-site embeds F-036 contact checks', /F-036:/.test(validator) && /ds-gate-marker/.test(validator));

if (failed) {
  console.error(`${failed} F-036 contact checks failed`);
  process.exit(1);
}
console.log('F-036 contact checks passed');