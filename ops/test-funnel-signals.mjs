// Funnel measurement test: runs the real measurement block of script.js in a stubbed browser and checks which
// anonymous /api/signal counters would be sent, plus static wiring checks on the form pages. No network, no secrets.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { SIGNAL_EVENTS } from '../functions/_lib/leadkit.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed += 1; };

const start = script.indexOf('const DS_FUNNEL_MAP');
const end = script.indexOf('window.dsTrackEvent = trackEvent;');
check('measurement block found', start > 0 && end > start);
const block = script.slice(start, end) + 'window.dsTrackEvent = trackEvent;';

const makeEnv = (opts = {}) => {
  const sent = [];
  const gtagCalls = [];
  const store = {};
  const win = {
    location: { pathname: opts.path || '/contact' },
    localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    sessionStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    gtag: (...a) => gtagCalls.push(a),
  };
  const ctx = {
    window: win,
    navigator: { globalPrivacyControl: opts.gpc === true, doNotTrack: opts.dnt ? '1' : null, sendBeacon: (url, blob) => { sent.push({ url, blob }); return true; } },
    document: { documentElement: { getAttribute: (k) => (k === 'data-ds-variant' ? opts.variant || null : null) } },
    Blob: class { constructor(parts) { this.text = parts.join(''); } },
    JSON, Date, Set, String, Object, Boolean, Math,
  };
  ctx.window.navigator = ctx.navigator;
  vm.createContext(ctx);
  const vid = JSON.stringify(opts.vid || 'aabbccddeeff00112233445566778899');
  const stubs = 'const dsVisitorId = ' + vid + ';\nconst dsApplyContactServiceQueryPrefill = () => {};\n';
  vm.runInContext(stubs + block, ctx);
  const events = () => sent.map((s) => JSON.parse(s.blob.text).e);
  return { ctx, track: win.dsTrackEvent, events, sent, gtagCalls, win };
};

// 1. Each funnel event reaches /api/signal under a name the endpoint accepts.
{
  const env = makeEnv();
  const cases = [
    ['form_view', {}, 'form_view'], ['form_start', { form_name: 'contact_form' }, 'form_start'],
    ['lead_submit_attempt', { form_name: 'contact_form' }, 'form_submit'], ['scorecard_start', {}, 'scorecard_start'],
    ['scorecard_complete', { score: 5 }, 'scorecard_complete'],
    ['scorecard_print_click', { form_name: 'scorecard', score: 5 }, 'scorecard_print_click'],
    ['click_whatsapp', {}, 'whatsapp_click'],
    ['click_booking', {}, 'booking_click'], ['sticky_cta_click', {}, 'sticky_cta_click'],
    ['scroll_nudge_open', {}, 'prompt_shown'], ['scroll_nudge_click', {}, 'prompt_accept'], ['scroll_nudge_dismiss', {}, 'prompt_dismiss'],
    ['currency_toggle', {}, 'currency_toggle'],
    ['click_service_cost-review', {}, 'click_service_cost-review'],
    ['click_service_ai-readiness-report', {}, 'click_service_ai-readiness-report'],
    ['click_service_cost', {}, 'click_service_cost-review'],
    ['service_cost_review_view', {}, 'page_service_cost_review'],
    ['lead_submit_attempt', { form_name: 'quick_need' }, 'form_submit'],
  ];
  for (const [ev, params, expected] of cases) {
    const before = env.sent.length;
    env.track(ev, params);
    const got = env.events().slice(before)[0];
    check(`${ev} -> /api/signal ${expected}`, got === expected && SIGNAL_EVENTS.has(expected));
  }
  check('beacon url is /api/signal', env.sent.every((s) => s.url === '/api/signal'));
  check('signal payload has no identifier fields', env.sent.every((s) => Object.keys(JSON.parse(s.blob.text)).join() === 'e'));
}

// 2. Chat/exit-prompt forms do not inflate the page-form funnel; form_view/form_start count once per page load.
{
  const env = makeEnv();
  env.track('form_start', { form_name: 'assistant_email_capture' });
  env.track('lead_submit_attempt', { form_name: 'assistant_email_capture' });
  env.track('lead_submit_attempt', { form_name: 'exit_email_capture' });
  check('assistant/exit forms send no form_start/form_submit signal', env.events().length === 0);
  env.track('form_start', { form_name: 'contact_form' });
  env.track('form_start', { form_name: 'contactForm' });
  env.track('form_view', { form_name: 'a' });
  env.track('form_view', { form_name: 'b' });
  check('form_start and form_view counted once per page load', env.events().join() === 'form_start,form_view');
}

// 3. Overlapping click handlers count one click once; GA4 gets a variant parameter.
{
  const env = makeEnv({ variant: 'b' });
  env.track('click_whatsapp', {}); env.track('click_whatsapp', {}); env.track('click_booking', {}); env.track('click_booking', {});
  check('duplicate click handlers de-duplicated', env.events().join() === 'whatsapp_click,booking_click');
  const last = env.gtagCalls[0][2];
  check('GA4 events carry variant param (default control, override via data-ds-variant)', last.variant === 'b');
  const ctl = makeEnv(); ctl.track('form_view', {});
  check('variant defaults to control', ctl.gtagCalls[0][2].variant === 'control');
}

// 4. Consent: GPC/DNT send nothing to /api/signal.
{
  const g = makeEnv({ gpc: true }); g.track('form_view', {});
  const d = makeEnv({ dnt: true }); d.track('form_view', {});
  check('GPC honoured', g.sent.length === 0);
  check('DNT honoured', d.sent.length === 0);
}

// 5. Static wiring on form pages.
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
check('script.js has no raw submit listener for form_submit', !/addEventListener\('submit', \(\) => trackEvent\('form_submit'/.test(script));
for (const f of ['design-partner.html', 'ai-governance-readiness-scorecard.html']) {
  const h = read(f);
  for (const ev of ['lead_submit_attempt', 'lead_submit_success', 'lead_submit_error', 'form_validation_error']) {
    check(`${f} emits ${ev}`, h.includes(`'${ev}'`));
  }
}
const sc = read('ai-governance-readiness-scorecard.html');
check('scorecard_complete sent once (no duplicate direct gtag)', !/gtag\('event','scorecard_complete'/.test(sc) && /dsTrackEvent\('scorecard_complete'/.test(sc));
check('scorecard_start wired on scForm', /getElementById\('scForm'\)/.test(script) && /trackEvent\('scorecard_start'\)/.test(script));
for (const f of ['contact.html', 'pricing.html', 'solution-assessment.html', 'design-partner.html', 'ai-governance-readiness-scorecard.html']) {
  check(`${f} has script.js and lead form`, /script\.js\?v=/.test(read(f)) && /action="\/api\/lead"/.test(read(f)));
}
{
  const rbiBlock = script.split("p === '/rbi-free-ai-implementation-checklist'")[1];
  const dpdpBlock = script.split("p === '/dpdp-rules-ai-compliance-nbfc'")[1];
  const priceBlock = script.split("p === '/pricing'")[1];
  check('F-003 RBI sticky primary is scorecard', rbiBlock && /stickyPrimary:[\s\S]*track: 'scorecard'/.test(rbiBlock.split("p === '/dpdp-rules-ai-compliance-nbfc'")[0]));
  check('F-003 DPDP sticky primary is sample assessment', dpdpBlock && /stickyPrimary:[\s\S]*track: 'sample'/.test(dpdpBlock.split("p === '/pricing'")[0]));
  check('F-038 pricing sticky primary is service contact', priceBlock && /stickyPrimary:[\s\S]*track: 'service'/.test(priceBlock.split('// F-037')[0]) && /pricingEnquiry: true/.test(priceBlock.split('// F-037')[0]));
}
{
  const homeCtx = script.split('// F-037: homepage')[1].split('// RBI FREE-AI')[0];
  check('F-037 home sticky cost-review contact', homeCtx && /contact\?service=cost-review#lead-form/.test(homeCtx) && /click_service_cost-review/.test(homeCtx) && /home_sticky_f037/.test(read('index.html')));
}
check('F-037 home uses ds-service-sticky class', /ctx\.kind === 'home'/.test(script));
check('F-038 pricing_sticky_f038 variant', /pricing_sticky_f038/.test(read('pricing.html')));
check('F-038 click_pricing_enquiry whitelisted', SIGNAL_EVENTS.has('click_pricing_enquiry'));
check('F-044 rfq_guide_f044 variant', /rfq_guide_f044/.test(read('guides/enquiry-process-flowchart-and-rfq-triage/index.html')));
check('F-044 click_rfq_guide_enquiry whitelisted', SIGNAL_EVENTS.has('click_rfq_guide_enquiry'));
check('F-044 rfq_guide kind in ds-service-sticky', /ctx\.kind === 'rfq_guide'/.test(script));
check('F-045 landing_zone_f045 variant', /landing_zone_f045/.test(read('guides/azure-aws-ai-landing-zone-readiness/index.html')));
check('F-045 click_landing_zone_enquiry whitelisted', SIGNAL_EVENTS.has('click_landing_zone_enquiry'));
check('F-045 landing_zone_guide kind in ds-service-sticky', /ctx\.kind === 'landing_zone_guide'/.test(script));
check('F-048 aws_audit_guide_f048 variant', /aws_audit_guide_f048/.test(read('guides/aws-cost-audit-checklist/index.html')));
check('F-048 click_aws_audit_guide_enquiry whitelisted', SIGNAL_EVENTS.has('click_aws_audit_guide_enquiry'));
check('F-048 aws_audit_guide kind in ds-service-sticky', /ctx\.kind === 'aws_audit_guide'/.test(script));
check('F-076 manufacturing_guide_f076 variant', /manufacturing_guide_f076/.test(read('guides/manufacturing-enquiry-workflow/index.html')));
check('F-076 click_manufacturing_guide_enquiry whitelisted', SIGNAL_EVENTS.has('click_manufacturing_guide_enquiry'));
check('F-076 manufacturing_guide in dsServiceStickyKinds', /'manufacturing_guide'/.test(script) && /dsServiceStickyKinds\.has\(ctx\.kind\)/.test(script));
check('F-077 alt_scope_trust_f077 on FinOps hubs', /alt_scope_trust_f077/.test(read('cloudability-alternatives.html')) && /data-ds-f077-scope/.test(read('aws-cost-explorer-alternatives.html')) && /installAltScopeTrustF077/.test(script));
check('F-084 alt_verdict_inline_f084 on aws-ce hub', /alt_verdict_inline_f084/.test(read('aws-cost-explorer-alternatives.html')) && /installAltVerdictInlineF084/.test(script));
check('F-084 click_alt_verdict_inline_jump whitelisted', SIGNAL_EVENTS.has('click_alt_verdict_inline_jump'));
check('F-085 checklist_mainquery_jump_f085 wired', /installChecklistMainqueryInlineJumpF085/.test(script) && /data-ds-f085-cue/.test(read('proof-assets/responsible-ai-governance-checklist.html')));
check('F-085 click_checklist_mainquery_inline_jump whitelisted', SIGNAL_EVENTS.has('click_checklist_mainquery_inline_jump'));
check('F-086 research_methodology_f086 wired', /installResearchMethodologyInlineJumpF086/.test(script) && /data-ds-f086-cue/.test(read('research/finops-export-review-scope-2026/index.html')));
check('F-086 click_research_methodology_inline_jump whitelisted', SIGNAL_EVENTS.has('click_research_methodology_inline_jump'));
check('F-051 alt_sticky_f051 on cloudability hub', /alt_sticky_f051/.test(read('cloudability-alternatives.html')));
check('F-051 click_alt_sticky_enquiry whitelisted', SIGNAL_EVENTS.has('click_alt_sticky_enquiry'));
check('F-051 alt_finops kind in ds-service-sticky', /ctx\.kind === 'alt_finops'/.test(script));
check('F-052 home_discovery_f052 variant', /home_discovery_f052/.test(read('index.html')));
check('F-052 click_home_service_enquiry whitelisted', SIGNAL_EVENTS.has('click_home_service_enquiry'));
check('F-052 installHomeDiscoveryChipsF052 wired', /installHomeDiscoveryChipsF052/.test(script));
check('F-049 waste_estimator_f049 variant', /waste_estimator_f049/.test(read('cloud-waste-triage.html')));
check('F-039 checklist_cost_f039 wired', /installChecklistCostCtaF039/.test(script) && /data-ds-f039-cta/.test(read('proof-assets/responsible-ai-governance-checklist.html')));
check('F-053 checklist_readiness_f053 wired', /installChecklistReadinessCtaF053/.test(script) && /data-ds-f053-cta/.test(read('proof-assets/responsible-ai-governance-checklist.html')));
check('F-065 checklist_scorecard_f065 wired', /installChecklistScorecardStripF065/.test(script) && /data-ds-f065-strip/.test(read('proof-assets/responsible-ai-governance-checklist.html')));
check('F-065 click_checklist_scorecard_hop whitelisted', SIGNAL_EVENTS.has('click_checklist_scorecard_hop'));
check('F-064 scorecard_print_click wired on scPrint', /dsTrackEvent\('scorecard_print_click'/.test(read('ai-governance-readiness-scorecard.html')));
check('F-064 scorecard_print_click whitelisted', SIGNAL_EVENTS.has('scorecard_print_click'));
check('F-054 inline_checklist_f054 wired', /installInlineFormAbF054/.test(script) && /data-ds-f054-panel/.test(read('proof-assets/responsible-ai-governance-checklist.html')));
check('F-067 checklist_scroll_nudge_f067 wired', /installChecklistScrollNudgeF067/.test(script) && /checklist_scroll_nudge_f067/.test(read('proof-assets/responsible-ai-governance-checklist.html')));
check('F-069 pricing_scroll_nudge_f069 wired', /installPricingScrollNudgeF069/.test(script) && /pricing_scroll_nudge_f069/.test(read('index.html')) && /pricing_scroll_nudge_f069/.test(read('pricing.html')));
check('F-053 click_checklist_readiness_enquiry whitelisted', SIGNAL_EVENTS.has('click_checklist_readiness_enquiry'));
check('F-066 click_free_resource_enquiry whitelisted', SIGNAL_EVENTS.has('click_free_resource_enquiry'));
check('F-066 free_resource_strip_f066 wired', /installFreeResourceStripF066/.test(script) && /data-ds-f066-control-cta/.test(read('rbi-free-ai-implementation-checklist.html')));
check('F-049 click_waste_estimator_enquiry whitelisted', SIGNAL_EVENTS.has('click_waste_estimator_enquiry'));
check('F-049 estimator enquiry contact href', /\/contact\?service=cost-review#lead-form/.test(read('assets/cloud-waste-triage.js')));
check('F-043 aws_hub_f043 variant', /aws_hub_f043/.test(read('aws-cost-optimization.html')));
check('F-043 click_aws_hub_enquiry whitelisted', SIGNAL_EVENTS.has('click_aws_hub_enquiry'));
check('F-043 aws_hub kind in ds-service-sticky', /ctx\.kind === 'aws_hub'/.test(script));
check('F-078 inline_aws_hub_f078 wired', /installInlineFormAbF078/.test(script) && /data-ds-f078-panel/.test(read('aws-cost-optimization.html')));
check('F-080 inline_readiness_hub_f080 wired', /installInlineFormAbF080/.test(script) && /data-ds-f080-panel/.test(read('ai-readiness-report.html')));
check('F-081 inline_cost_review_f081 wired', /installInlineFormAbF081/.test(script) && /data-ds-f081-panel/.test(read('cloud-ai-cost-review.html')));
check('F-082 inline_research_f082 wired', /installInlineFormAbF082/.test(script) && /data-ds-f082-panel/.test(read('research/finops-export-review-scope-2026/index.html')));
check('F-046 azure_hub_f046 variant', /azure_hub_f046/.test(read('azure-cost-optimization.html')));
check('F-046 click_azure_hub_enquiry whitelisted', SIGNAL_EVENTS.has('click_azure_hub_enquiry'));
check('F-046 azure_hub kind in ds-service-sticky', /ctx\.kind === 'azure_hub'/.test(script));
check('F-047 chat_service_handoff_click whitelisted', SIGNAL_EVENTS.has('chat_service_handoff_click'));
check('F-047 chat handoff variant in script', /chat_handoff_f047_\$\{/.test(script) || /chat_handoff_f047_handoff/.test(script));
check('F-068 chat_service_link_click whitelisted', SIGNAL_EVENTS.has('chat_service_link_click'));
check('F-068 chat_priced_paths variant in script', /chat_priced_paths_f068_/.test(script));
check('F-038 pricing kind in ds-service-sticky', /ctx\.kind === 'pricing'/.test(script));
check('F-004 scorecard variant instant_result_f004', /data-ds-variant="instant_result_f004/.test(sc));
check('F-004 optional report in details', /id="scReportOpt"/.test(sc) && /<details[\s\S]*id="scLead"/.test(sc));
check('F-004 in-result booking tracked', /id="scBook"/.test(sc) && /data-track="click_booking"/.test(sc));
check('F-004 scorecard lead skips auto form_view', /data-ds-scorecard-lead/.test(sc) && /data-ds-scorecard-lead/.test(script));
check('F-005 installFormTrustMicrocopy wired', /installFormTrustMicrocopy/.test(script) && /ds-form-trust/.test(script));
check('F-005 honest paused-reply timing copy', /Inbound email replies are temporarily paused/.test(script));
check('F-005 contact variant includes trust_f005', /data-ds-variant="[^"]*minimal_pp_trust_f005/.test(read('contact.html')));
check('F-005 contact removed false 2-day promise', !/We reply within 2 business days/.test(read('contact.html')));
for (const f of ['contact.html', 'pricing.html', 'solution-assessment.html', 'ai-governance-readiness-scorecard.html', 'rbi-free-ai-implementation-checklist.html']) {
  const h = read(f);
  check(`${f} F-006 static WhatsApp + click_whatsapp`, /wa\.me\/918448160510/.test(h) && /data-track="click_whatsapp"/.test(h));
  check(`${f} F-006 variant wa_hero_f006`, /wa_hero_f006/.test(h));
}
check('F-006 contact hero uses click_booking', /hero-actions[\s\S]*data-track="click_booking"/.test(read('contact.html')));
check('F-007 installMobileFormLayout wired', /installMobileFormLayout/.test(script) && /ds-form-field-focus/.test(script));
check('F-007 sticky defers when form focused', /shouldShow[\s\S]*ds-form-field-focus/.test(script));
check('F-007 mobile 16px inputs', /@media \(max-width: 768px\)[\s\S]*font-size: 16px/.test(fs.readFileSync(path.join(root, 'style.css'), 'utf8')));
check('F-007 sticky btn 44px min', /\.ds-sticky-btn[\s\S]*min-height: 44px/.test(fs.readFileSync(path.join(root, 'premium.css'), 'utf8')));
for (const f of ['contact.html', 'pricing.html', 'solution-assessment.html', 'design-partner.html', 'ai-governance-readiness-scorecard.html']) {
  check(`${f} F-007 variant mobile_f007`, /mobile_f007/.test(read(f)));
}
check('F-008 installFormInlineValidation wired', /installFormInlineValidation/.test(script) && /window\.dsValidateLeadForm/.test(script));
check('F-008 field-specific empty messages', /DS_FIELD_EMPTY_MSG/.test(script) && /DS_INVALID_EMAIL_MSG/.test(script));
check('F-008 inline error aria', /\.ds-field-error/.test(fs.readFileSync(path.join(root, 'style.css'), 'utf8')) && /dsShowInlineFieldError/.test(script));
check('F-008 form_validation_error error_field param', /error_field/.test(script));
for (const f of ['contact.html', 'pricing.html', 'solution-assessment.html', 'design-partner.html', 'ai-governance-readiness-scorecard.html']) {
  check(`${f} F-008 variant validation_f008`, /validation_f008/.test(read(f)));
}
check('F-009 one prompt per session key', /dsGrowthPromptDoneSession/.test(script) && /dsMarkPromptDoneSession/.test(script));
check('F-009 shared snooze on dismiss', /dsGrowthPromptSnoozeUntil/.test(script) && /dsSnoozeGrowthPrompts/.test(script));
check('F-009 no exit modal over lead-form pages', /dsPageHasPrimaryLeadForm/.test(script) && /DS_LEAD_FORM_PATHS/.test(script));
check('F-009 blocks prompts during lead form focus', /dsPromptBlockedByFormFocus/.test(script));
check('F-009 exit modal does not replace open scroll nudge', !/exit-intent after the nudge/.test(script) && !/openNudge\.classList\.remove\('is-open'\)/.test(script));
check('F-009 premium hides email capture while typing', /ds-form-field-focus[\s\S]*ds-email-capture\.is-open/.test(fs.readFileSync(path.join(root, 'premium.css'), 'utf8')));
check('F-009 variant param on prompt events', /scroll_nudge_open[\s\S]*prompt_audit_f009/.test(script) && /email_capture_open[\s\S]*prompt_audit_f009/.test(script));
check('cloudability-alternatives F-009 variant prompt_audit_f009', /prompt_audit_f009/.test(read('cloudability-alternatives.html')));
check('F-010 installDeferredTurnstileF010 wired', /installDeferredTurnstileF010/.test(script) && /window\.dsEnsureTurnstileToken/.test(script));
check('F-010 explicit render execute interaction-only', /render=explicit/.test(script) && /execution:\s*'execute'/.test(script) && /appearance:\s*'interaction-only'/.test(script));
for (const f of ['contact.html', 'design-partner.html', 'ai-governance-readiness-scorecard.html']) {
  const h = read(f);
  check(`${f} F-010 variant speed_f010`, /speed_f010/.test(h));
  check(`${f} F-010 no eager turnstile script tag`, !/turnstile\/v0\/api\.js/.test(h));
  check(`${f} F-010 cf-turnstile mount kept`, /cf-turnstile/.test(h));
}
check('F-014 every DS_FUNNEL_MAP target whitelisted in SIGNAL_EVENTS', (() => {
  const mapSlice = script.split('const DS_FUNNEL_MAP = {')[1]?.split('};')[0] || '';
  const targets = [...mapSlice.matchAll(/:\s*'([^']+)'/g)].map((m) => m[1]);
  return targets.every((t) => SIGNAL_EVENTS.has(t));
})());
for (const [f, evs] of [
  ['pricing.html', ['click_service_cost-review', 'click_service_ai-readiness-report', 'click_service_ai-workflow-pilot', 'click_booking', 'click_whatsapp', 'data-quick-form']],
  ['cloud-ai-cost-review.html', ['click_service_cost-review', 'click_booking', 'data-ds-currency-btn']],
  ['ai-readiness-report.html', ['click_service_ai-readiness-report', 'click_booking', 'data-ds-currency-btn']],
  ['ai-workflow-pilot.html', ['click_service_ai-workflow-pilot', 'click_booking', 'data-ds-currency-btn']],
]) {
  const h = read(f);
  for (const ev of evs) check(`${f} F-014 wires ${ev}`, h.includes(ev));
  check(`${f} F-014 variant services_funnel_f014`, /services_funnel_f014/.test(h));
}
check('F-014 service page view events in funnelViewEvents', /'\/cloud-ai-cost-review': 'service_cost_review_view'/.test(script)
  && /'\/ai-readiness-report': 'service_ai_readiness_view'/.test(script)
  && /'\/ai-workflow-pilot': 'service_workflow_pilot_view'/.test(script));
check('F-015 click_sample_cost_review whitelisted', SIGNAL_EVENTS.has('click_sample_cost_review'));
check('F-015 sample page exists', fs.existsSync(path.join(root, 'proof-assets/sample-cloud-ai-cost-review.html')));
for (const f of ['index.html', 'cloud-ai-cost-review.html', 'ai-readiness-report.html', 'ai-workflow-pilot.html']) {
  const h = read(f);
  check(`${f} F-015 sample link`, /sample-cloud-ai-cost-review/.test(h) && /click_sample_cost_review/.test(h));
  check(`${f} F-015 variant sample_cost_f015`, /sample_cost_f015/.test(h));
}
check('F-015 synthetic disclosure on landing', /not customer work/i.test(read('proof-assets/sample-cloud-ai-cost-review.html')));
check('F-016 service page contexts form-first sticky', /const serviceOfferPages = \{/.test(script) && /track: 'service', clickEvent/.test(script));
for (const f of ['cloud-ai-cost-review.html', 'ai-readiness-report.html', 'ai-workflow-pilot.html']) {
  const h = read(f);
  check(`${f} F-016 variant service_conv_f016`, /service_conv_f016/.test(h));
  check(`${f} F-016 what-happens-next block`, /id="what-happens-next"/.test(h) && /one business day/.test(h) && /href="\/privacy"/.test(h));
  check(`${f} F-016 single hero primary CTA`, (h.match(/hero-actions[\s\S]*?btn-primary/g) || []).length >= 1 && !/hero-actions[\s\S]*btn-primary[\s\S]*btn-secondary/.test(h.split('hero-badges')[0]));
}
check('F-016 ds-service-sticky class', /ds-service-sticky/.test(script) && /ds-service-sticky/.test(fs.readFileSync(path.join(root, 'services.css'), 'utf8')));
for (const f of ['index.html', 'pricing.html', 'cloud-ai-cost-review.html', 'ai-readiness-report.html', 'ai-workflow-pilot.html']) {
  const h = read(f);
  check(`${f} F-017 cur-toggle + invoice note`, /cur-toggle/.test(h) && /cur-note/.test(h) && /invoiced in/i.test(h));
  check(`${f} F-017 variant currency_qa_f017`, /currency_qa_f017/.test(h));
}
check('F-017 index.html has currency toggle', /data-ds-currency-btn="INR"/.test(read('index.html')));
check('F-017 currency_toggle maps to signal', SIGNAL_EVENTS.has('currency_toggle'));
check('F-018 installServiceChooserF018 wired', /installServiceChooserF018/.test(script) && /data-ds-service-chooser/.test(script));
check('F-018 chooser signals whitelisted', ['service_chooser_start', 'service_chooser_complete', 'click_chooser_nav_cost-review', 'click_chooser_nav_ai-readiness-report', 'click_chooser_nav_ai-workflow-pilot'].every((e) => SIGNAL_EVENTS.has(e)));
const pricingH = read('pricing.html');
check('F-018 pricing chooser mount + anchor', /data-ds-service-chooser/.test(pricingH) && /id="service-chooser"/.test(pricingH) && /id="pricing-cards"/.test(pricingH));
check('F-018 variant service_chooser_f018', /service_chooser_f018/.test(pricingH));
check('F-027 chooser quick need on pricing', /chooser_quick_f027/.test(pricingH) && /id="pricing-inline-enquiry-f050"/.test(pricingH) && /dsApplyChooserQuickNeedF027/.test(script));
check('F-050 inline pricing enquiry', /inline_pricing_f050/.test(pricingH) && /pricingInlineForm/.test(pricingH) && /installInlineFormAbF050/.test(script));
check('F-018 ds-chooser styles', /ds-chooser-option/.test(fs.readFileSync(path.join(root, 'services.css'), 'utf8')));
check('F-019 cost service alias in script.js', /cost:\s*'cost-review'/.test(script) && /serviceQueryKey/.test(script));
check('F-019 cloud-ai-cost-review CTAs use cost-review', !/contact\?service=cost#/.test(read('cloud-ai-cost-review.html')));
check('F-036 contact gate markers', /social_proof_f011/.test(read('contact.html')) && /a11y_f013/.test(read('contact.html'))
  && /ds-form-error-summary/.test(read('contact.html')) && /ds-true-proof/.test(read('contact.html'))
  && /contact_f036_gate/.test(read('contact.html')) && /ds-gate-marker:\s*a11y_f013/.test(read('contact.html')));
check('F-034 F-011+F-013 script wiring', /installTrueSocialProofF011/.test(script) && /installFormAccessibilityF013/.test(script) && /dsShowFormErrorSummary/.test(script));

if (failed) { console.error(`${failed} funnel signal checks failed`); process.exit(1); }
console.log('Funnel signal checks passed');
