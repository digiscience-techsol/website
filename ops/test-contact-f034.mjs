// F-034: gate-stable markers for F-011 true-proof + F-013 error summary on /contact (static HTML + script wiring).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contact = fs.readFileSync(path.join(root, 'contact.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) failed += 1;
};

check('contact variant social_proof_f011', /social_proof_f011/.test(contact));
check('contact variant a11y_f013', /a11y_f013/.test(contact));
check('contact static ds-form-error-summary', /class="ds-form-error-summary"/.test(contact));
check('contact static ds-true-proof', /class="ds-true-proof"/.test(contact));
check('contact true-proof cites 4.2/10 benchmark', /4\.2\/10/.test(contact) && /scores\.csv/.test(contact));
check('contact no fake testimonial patterns in proof', !/testimonial|trusted by \d+/i.test(contact));
check('F-011 installTrueSocialProofF011 wired', /installTrueSocialProofF011/.test(script));
check('F-013 installFormAccessibilityF013 wired', /installFormAccessibilityF013/.test(script) && /dsShowFormErrorSummary/.test(script));
check('F-013 error summary styles', /\.ds-form-error-summary/.test(css) && /\.ds-true-proof/.test(css));

if (failed) {
  console.error(`${failed} F-034 contact checks failed`);
  process.exit(1);
}
console.log('F-034 contact checks passed');