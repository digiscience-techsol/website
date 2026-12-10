// Inbound lead kit: pure functions (no network, no env) so the same logic runs in the Pages function,
// in tests, and can be ported to the ops server. Research brief: ceo/research/standards/lead-conversion.md

const normalize = (v) => String(v || '').trim();

// ---------- 1. Quality filter ----------
export const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', 'grr.la', '10minutemail.com',
  '10minutemail.net', 'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'throwawaymail.com', 'yopmail.com',
  'yopmail.fr', 'trashmail.com', 'getnada.com', 'nada.email', 'maildrop.cc', 'dispostable.com', 'fakeinbox.com',
  'mintemail.com', 'mohmal.com', 'emailondeck.com', 'tempinbox.com', 'spamgourmet.com', 'moakt.com',
  'burnermail.io', 'mailnesia.com', 'tmpmail.org', 'tmpmail.net', 'tempail.com', 'discard.email', 'mailcatch.com',
  'inboxkitten.com', 'emailfake.com', 'fakemail.net', 'tempr.email', 'mytemp.email', 'minuteinbox.com', 'spambox.us'
]);

const FREE_MAIL = new Set(['gmail.com', 'yahoo.com', 'yahoo.in', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com',
  'rediffmail.com', 'proton.me', 'protonmail.com', 'aol.com', 'mail.ru', 'yandex.ru', 'gmx.com', 'zoho.com']);

const SPAM_TEXT = /\$50,000,000|per month emotionally|telegra\.ph\/|volevo sapere il tuo prezzo|quería saber tu precio|ήθελα να μάθω την τιμή|vildi vita verð þitt|исках да знам цената|ịmara ọnụahịa gị|ukwazi intengo yakho|\bcrypto\b|\bcasino\b|\bviagra\b|lamborghini|rolls-roy|earn \$[\d,]+|wanted to know your price|\bforex\b|\bbitcoin\b/i;
const SOLICITATION = /our prices start from|\bseo (services|audit|expert)\b|\bbacklinks?\b|guest post|rank (your )?(website|site)|first page of google|lead finder|b2b (lead|data)|email (list|database)|database with|just visited (your|digiscience)|(video|animation) to explain what you do|web ?design (services|company)|app development (services|company)|shutting down|download your data|quotation based on our requirements|upcoming project and would appreciate a quotation/i;
const TEST_TEXT = /internal controlled test|synthetic|smoke (test|check)|lead endpoint|health check|please ignore|testing lead capture|live verification|diagnostic|verif(y|ication|ying) (the )?(live|production|\/contact|end-to-end)/i;
const NON_LATIN = /[Ѐ-ӿͰ-Ͽ؀-ۿ一-鿿぀-ヿ가-힯]/;
const URL_RE = /https?:\/\/|www\./gi;
const FORM_TYPES_WITH_PROOF = new Set(['contact', 'scorecard', 'design_partner', 'ai_readiness_intake']);

const emailParts = (email) => {
  const e = normalize(email).toLowerCase();
  const at = e.lastIndexOf('@');
  return at < 1 ? { local: '', domain: '' } : { local: e.slice(0, at), domain: e.slice(at + 1) };
};

export const isTestLead = (lead) => {
  const { local, domain } = emailParts(lead.businessEmail);
  if (['example.com', 'example.org', 'example.net', 'invalid', 'example.invalid', 'invalid.example', 'test.com'].includes(domain)) return true;
  if (domain.endsWith('.invalid') || domain.endsWith('.example') || domain.endsWith('.test')) return true;
  if (domain === 'digisciencetechsol.com' || domain === 'aicloudstrategist.cloud' || domain === 'aicloudstrategist.com') return true;
  if (/^test[+._-]|^test$|[+._-]test$|^qa[+._-]|^smoke/.test(local)) return true;
  const text = `${lead.fullName} ${lead.company} ${lead.businessProblem}`;
  return TEST_TEXT.test(text) || /^(test|synthetic|internal)\b/i.test(lead.company) || /^(digiscience internal|agent test)/i.test(lead.fullName);
};

// Returns { quality: 'real'|'test'|'suspect'|'spam', points, reasons[] }.
// suspect (2 points) and spam (3+) are quarantined: stored, never notified, never answered.
export const classifyLead = (lead, payload = {}) => {
  if (isTestLead(lead)) return { quality: 'test', points: 0, reasons: ['test_or_internal'] };
  let points = 0;
  const reasons = [];
  const add = (n, r) => { points += n; reasons.push(r); };
  const text = `${lead.fullName} ${lead.company} ${lead.businessProblem} ${lead.businessContext} ${lead.workflowPain}`;
  const { domain } = emailParts(lead.businessEmail);
  const proof = (payload && typeof payload.clientProof === 'object' && payload.clientProof) || {};

  if (normalize(payload.website)) add(5, 'honeypot');
  if (SPAM_TEXT.test(text)) add(3, 'spam_keywords');
  if (SOLICITATION.test(text)) add(3, 'solicitation_keywords');
  if (DISPOSABLE_DOMAINS.has(domain)) add(2, 'disposable_domain');
  const urls = (text.match(URL_RE) || []).length;
  if (urls >= 2) add(2, 'many_urls');
  else if (urls === 1) add(1, 'url_in_text');
  if (/https?:\/\/|www\./i.test(lead.fullName)) add(3, 'url_in_name');
  if (lead.company.trim().toLowerCase() === 'google') add(2, 'company_google');
  if (NON_LATIN.test(`${lead.businessProblem} ${lead.fullName}`)) add(1, 'non_latin_script');
  const dwell = Number(proof.dwellMs);
  if (FORM_TYPES_WITH_PROOF.has(lead.formType)) {
    if (Number.isFinite(dwell) && proof.dwellMs !== undefined) {
      if (dwell < 2500) add(2, 'submitted_too_fast');
    } else if (!payload || !payload.clientProof) add(1, 'no_timing_proof');
  }
  const name = lead.fullName.replace(/\s+/g, '');
  if (name.length >= 9 && !/[aeiouy]/i.test(name)) add(1, 'gibberish_name');
  if (lead.fullName && lead.company && lead.fullName.trim().toLowerCase() === lead.company.trim().toLowerCase()) add(1, 'name_equals_company');
  const quoted = (lead.businessProblem.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || []).filter((e) => e.toLowerCase() !== normalize(lead.businessEmail).toLowerCase());
  if (quoted.length) add(1, 'other_email_in_text');
  if (lead.formType === 'contact' && lead.businessProblem.trim().length < 15) add(1, 'very_short_message');

  const quality = points >= 3 ? 'spam' : points === 2 ? 'suspect' : 'real';
  return { quality, points, reasons };
};

// ---------- 2. Scoring: fit and intent on separate axes ----------
const SENIOR = /\b(founder|co-?founder|ceo|cto|cio|coo|cfo|ciso|cdo|cro|vp|svp|evp|head|director|partner|owner|chief|president|dpo|md|managing)\b/i;
const MID = /\b(manager|lead|principal|architect|gm|avp)\b/i;
const REGULATED = /\b(nbfc|bank|banking|insur|assurance|fintech|lending|lender|credit|payments?|broking|broker|wealth|amc|mutual fund|housing finance|microfinance|regulated|rbi|irdai|sebi|health|hospital|pharma|clinic)\b/i;
const TECH = /\b(saas|software|tech|technolog|it services|cloud|digital|platform|ai)\b/i;
const GOVERNANCE = /\b(governance|compliance|audit|risk|dpdp|free-?ai|rbi|dpo|policy|model risk|privacy|security|inventory)\b/i;

export const scoreLead = (lead, ctx = {}) => {
  const b = { fit: {}, intent: {} };
  const { domain } = emailParts(lead.businessEmail);
  const context = `${lead.company} ${lead.industry} ${lead.businessProblem} ${lead.websiteOrLinkedIn}`;
  if (SENIOR.test(lead.role)) b.fit.senior_role = 20; else if (MID.test(lead.role)) b.fit.mid_role = 10;
  if (REGULATED.test(context) || ['BFSI / Financial Services', 'Insurance', 'Healthcare'].includes(lead.industry)) b.fit.regulated_company = 20;
  else if (TECH.test(context)) b.fit.tech_company = 8;
  if (domain && !FREE_MAIL.has(domain)) b.fit.business_email = 10; else if (domain) b.fit.free_email = -5;
  if (lead.company) b.fit.company_given = 5;
  if (lead.businessProblem.length > 80) b.fit.detailed_problem = 5;
  if (GOVERNANCE.test(`${lead.businessProblem} ${lead.desiredOutcome} ${lead.governanceRequirements}`)) b.fit.governance_topic = 10;

  const ft = lead.formType;
  if (ft === 'design_partner') b.intent.design_partner_application = 35;
  else if (ft === 'ai_readiness_intake') b.intent.intake_form = 25;
  else if (ft === 'contact') b.intent.contact_form = 20;
  else if (ft === 'scorecard') b.intent.scorecard_gap_report_request = 15;
  else if (ft === 'email_capture' || ft === 'assistant_email') b.intent.email_capture = 8;
  const sc = ctx.scorecard;
  if (sc && sc.score <= 8) b.intent.scorecard_low_readiness = 10; // more gaps, more need
  if (['Immediate', '30 days'].includes(lead.timeline)) b.intent.near_term_timeline = 10;
  if (['₹5L-₹15L', '₹15L+'].includes(lead.budgetRange)) b.intent.budget_5l_plus = 10;
  const pages = new Set(ctx.intentPages || []);
  if (pages.has('pricing')) b.intent.read_pricing = 8;
  if (pages.has('design_partner')) b.intent.read_design_partner = 8;
  if (ctx.booked) b.intent.booked_call = 40;

  const sum = (o) => Object.values(o).reduce((a, n) => a + n, 0);
  const fit = Math.max(sum(b.fit), 0);
  const intent = sum(b.intent);
  const total = Math.min(fit + intent, 100);
  const tier = total >= 65 ? 'Hot' : total >= 40 ? 'Warm' : 'Nurture';
  return { fit, intent, total, tier, breakdown: b };
};

export const recommendedAction = (lead, tier) => {
  if (lead.formType === 'design_partner') return 'Review design-partner application against the 2-slot criteria; reply within the hour with the 30-minute call link.';
  if (tier === 'Hot') return 'Founder reply today; offer the 30-minute call and the sample assessment.';
  if (tier === 'Warm') return 'Send the personalised reply (auto), follow up once with one specific question if no answer in 2 days.';
  return 'Auto reply only; keep in the nurture list if opted in.';
};

// ---------- 3. Scorecard result (client-supplied, validated) ----------
export const SCORECARD_GAPS = ['Board-approved AI policy', 'AI inventory', 'Owner and release gate', 'AI in product approval', 'Personal-data map for AI', 'Notice and consent for AI use', 'Security safeguards', 'Breach runbook covers AI', 'Retention and erasure for AI copies', 'Customer disclosure and recourse', 'Adversarial testing', 'AI incident template and register'];

export const parseScorecard = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const score = Number(raw.score);
  if (!Number.isInteger(score) || score < 0 || score > 12) return null;
  const gaps = Array.isArray(raw.gaps) ? [...new Set(raw.gaps.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 12))].slice(0, 12) : [];
  return { score, total: 12, gaps };
};

// ---------- 4. Anonymous signals (aggregate only) ----------
export const SIGNAL_EVENTS = new Set([
  'page_pricing', 'page_design_partner', 'page_scorecard', 'page_service_cost_review', 'page_service_ai_readiness',
  'page_service_workflow_pilot', 'form_view', 'form_start', 'form_submit', 'scorecard_start',
  'scorecard_complete', 'scorecard_print_click', 'booking_click', 'whatsapp_click', 'sticky_cta_click', 'prompt_shown', 'prompt_accept', 'prompt_dismiss',
  'currency_toggle', 'click_service_cost-review', 'click_service_ai-readiness-report', 'click_service_ai-workflow-pilot',
  'click_sample_cost_review',
  'service_chooser_start', 'service_chooser_complete',
  'click_chooser_nav_cost-review', 'click_chooser_nav_ai-readiness-report', 'click_chooser_nav_ai-workflow-pilot',
  'click_pricing_enquiry',
  'click_rfq_guide_enquiry',
  'click_landing_zone_enquiry',
  'click_azure_hub_enquiry',
  'click_aws_hub_enquiry',
  'click_aws_audit_guide_enquiry',
  'click_manufacturing_guide_enquiry',
  'click_alt_sticky_enquiry',
  'click_alt_verdict_inline_jump',
  'click_checklist_mainquery_inline_jump',
  'click_research_methodology_inline_jump',
  'click_waste_estimator_enquiry',
  'click_home_service_enquiry',
  'click_checklist_readiness_enquiry',
  'click_checklist_scorecard_hop',
  'click_free_resource_enquiry',
  'chat_service_handoff_click',
  'chat_service_link_click',
  'click_scorecard_band_service',
  'click_scorecard_email_bridge',
  'intent_combo'
]);
export const INTENT_PAGES = new Set(['pricing', 'design_partner', 'scorecard', 'assessment']);
export const parseIntentPages = (raw) => (Array.isArray(raw) ? [...new Set(raw.map(String).filter((p) => INTENT_PAGES.has(p)))].slice(0, 4) : []);
export const comboKey = (pages) => parseIntentPages(pages).sort().join('+');
export const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|python-requests|curl\/|wget/i;

// ---------- 5. Ops auth helper ----------
export const bearer = (request) => {
  const m = (request.headers.get('authorization') || '').match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : '';
};
export const sha256Hex = async (value) => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(hash)).map((x) => x.toString(16).padStart(2, '0')).join('');
};
// Dedicated ops credential for the inbound runner (key file .credentials/site-digisciencetechsol-com/inbound-ops.key; only its hash lives here). The read-only /api/leads reader tokens are NOT accepted.
export const OPS_TOKEN_SHA256 = '138369b40f20dd6722d4e2e48c54940b00b7d1b9475f24d74bf62b2fdb12bcf9';
export const isOpsAuthorized = async (request, env) => {
  const t = bearer(request);
  if (!t) return false;
  if (env.LEAD_DASHBOARD_TOKEN && t === env.LEAD_DASHBOARD_TOKEN) return true;
  return (await sha256Hex(t)) === OPS_TOKEN_SHA256;
};

export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10).replace(/-/g, '');
export const randomToken = (bytes = 12) => {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a).map((x) => x.toString(16).padStart(2, '0')).join('');
};
