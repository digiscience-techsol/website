const menuToggle = document.getElementById('menuToggle');
const navLinks = document.getElementById('navLinks');
const contactForm = document.getElementById('contactForm');
const formNote = document.getElementById('formNote');
const serviceSelect = document.getElementById('service');
const formSelectionNote = document.getElementById('formSelectionNote');
const submitButton = contactForm ? contactForm.querySelector('button[type="submit"]') : null;
const appConfig = window.DIGISCIENCE_CONFIG || {};
const gaMeasurementId = String(appConfig.gaMeasurementId || '').trim();

const initializeAnalytics = () => {
  if (!/^G-[A-Z0-9]+$/i.test(gaMeasurementId)) return false;
  if (window.__DIGISCIENCE_GA_INITIALIZED__) return true;

  window.__DIGISCIENCE_GA_INITIALIZED__ = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() {
    window.dataLayer.push(arguments);
  };

  if (!document.querySelector(`script[data-digiscience-ga="${gaMeasurementId}"]`)) {
    const analyticsScript = document.createElement('script');
    analyticsScript.async = true;
    analyticsScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaMeasurementId)}`;
    analyticsScript.dataset.digiscienceGa = gaMeasurementId;
    document.head.appendChild(analyticsScript);
  }

  window.gtag('js', new Date());
  window.gtag('config', gaMeasurementId, {
    send_page_view: true,
    allow_google_signals: true,
    transport_type: 'beacon'
  });
  return true;
};

initializeAnalytics();

// --- Persistent First-Party Visitor Cookie (ds_vid) & Matomo 5 Open-Source Profile Stitching ---
const ensureVisitorCookie = () => {
  const fromCookie = (document.cookie.match(/(?:^|;\s*)ds_vid=([a-f0-9]{16})/i) || [])[1];
  let fromStore = '';
  try { fromStore = String(window.localStorage.getItem('ds_vid_ls') || ''); } catch { /* ignore */ }
  const existing = (fromCookie || fromStore || '').toLowerCase();
  if (/^[a-f0-9]{16}$/.test(existing)) {
    document.cookie = `ds_vid=${existing}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
    try { window.localStorage.setItem('ds_vid_ls', existing); } catch { /* ignore */ }
    return existing;
  }
  const bytes = new Uint8Array(8);
  if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
  else for (let i = 0; i < 8; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  const vid = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  document.cookie = `ds_vid=${vid}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
  try { window.localStorage.setItem('ds_vid_ls', vid); } catch { /* ignore */ }
  return vid;
};
const dsVisitorId = ensureVisitorCookie();

const stitchVisitorIdentity = ({ name = '', email = '', phone = '', company = '' } = {}) => {
  try {
    const prev = JSON.parse(window.localStorage.getItem('dsVisitorIdentity') || '{}');
    const merged = {
      vid: dsVisitorId,
      name: name || prev.name || '',
      email: email || prev.email || '',
      phone: phone || prev.phone || '',
      company: company || prev.company || ''
    };
    window.localStorage.setItem('dsVisitorIdentity', JSON.stringify(merged));
    window._paq = window._paq || [];
    const uid = merged.email || merged.phone;
    if (uid) window._paq.push(['setUserId', uid]);
    if (merged.name) window._paq.push(['setCustomDimension', 1, merged.name]);
    if (merged.email) window._paq.push(['setCustomDimension', 2, merged.email]);
    if (merged.phone) window._paq.push(['setCustomDimension', 3, merged.phone]);
    if (merged.company) window._paq.push(['setCustomDimension', 4, merged.company]);
    if (uid && typeof window.gtag === 'function' && /^G-[A-Z0-9]+$/i.test(gaMeasurementId)) {
      window.gtag('config', gaMeasurementId, { user_id: dsVisitorId, allow_google_signals: true });
    }
  } catch { /* ignore storage restrictions */ }
};

const initMatomoOpenSource = () => {
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') return;
  const _paq = (window._paq = window._paq || []);
  _paq.push(['setVisitorId', dsVisitorId]);
  try {
    const saved = JSON.parse(window.localStorage.getItem('dsVisitorIdentity') || '{}');
    if (saved.email || saved.phone) _paq.push(['setUserId', saved.email || saved.phone]);
    if (saved.name) _paq.push(['setCustomDimension', 1, saved.name]);
    if (saved.email) _paq.push(['setCustomDimension', 2, saved.email]);
    if (saved.phone) _paq.push(['setCustomDimension', 3, saved.phone]);
    if (saved.company) _paq.push(['setCustomDimension', 4, saved.company]);
  } catch { /* ignore */ }
  _paq.push(['enableLinkTracking']);
  _paq.push(['trackPageView']);
  _paq.push(['setTrackerUrl', '/api/tracker']);
  _paq.push(['setSiteId', '1']);
  const g = document.createElement('script');
  g.async = true;
  g.src = '/api/tracker?js=1';
  document.head.appendChild(g);
};
initMatomoOpenSource();

// --- Form-less visitor identification (open-source fingerprint + edge geo + behavior) ---
(() => {
  if (window.__DS_VISITOR_ID_INIT__) return;
  window.__DS_VISITOR_ID_INIT__ = true;
  const started = Date.now();
  let scrollMax = 0;
  let clicks = 0;
  let pages = 1;
  try {
    pages = Number(sessionStorage.getItem('ds_pages_seen') || '0') + 1;
    sessionStorage.setItem('ds_pages_seen', String(pages));
  } catch { /* private browsing */ }

  const deviceClass = () => {
    const w = window.innerWidth || 0;
    if (w < 768) return 'mobile';
    if (w < 1024) return 'tablet';
    return 'desktop';
  };

  const canvasSignal = () => {
    try {
      const c = document.createElement('canvas');
      c.width = 240; c.height = 60;
      const ctx = c.getContext('2d');
      if (!ctx) return '';
      ctx.textBaseline = 'top';
      ctx.font = '14px Arial';
      ctx.fillStyle = '#f60';
      ctx.fillRect(0, 0, 240, 60);
      ctx.fillStyle = '#069';
      ctx.fillText(`DS-fp-${navigator.language || ''}`, 2, 2);
      ctx.strokeStyle = '#ff0';
      ctx.beginPath(); ctx.arc(50, 30, 20, 0, Math.PI * 2); ctx.stroke();
      return c.toDataURL().slice(-96);
    } catch { return ''; }
  };

  const webglSignal = () => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return '';
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return `${dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : ''}|${dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ''}`;
    } catch { return ''; }
  };

  const sha256Hex = async (str) => {
    if (!(window.crypto && window.crypto.subtle && window.TextEncoder)) {
      let h = 2166136261;
      for (let i = 0; i < str.length; i += 1) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return (`00000000${(h >>> 0).toString(16)}`).slice(-8) + (`00000000${str.length.toString(16)}`).slice(-8);
    }
    const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
  };

  const fingerprintRaw = () => {
    const nav = navigator || {};
    const scr = window.screen || {};
    return [
      nav.userAgent || '', nav.language || '', (nav.languages || []).join(','),
      nav.platform || '', nav.hardwareConcurrency || '', nav.deviceMemory || '', nav.maxTouchPoints || '',
      `${scr.width}x${scr.height}x${scr.colorDepth || ''}`,
      String(new Date().getTimezoneOffset()),
      (Intl.DateTimeFormat().resolvedOptions().timeZone || ''),
      canvasSignal(), webglSignal(), deviceClass()
    ].join('||');
  };

  const savedIdentity = () => {
    try { return JSON.parse(window.localStorage.getItem('dsVisitorIdentity') || '{}'); }
    catch { return {}; }
  };

  const beacon = async (extra = {}) => {
    const id = savedIdentity();
    const payload = {
      visitorId: dsVisitorId,
      fingerprint: window.__dsFingerprint || '',
      page: window.location.pathname,
      path: window.location.pathname,
      url: window.location.href,
      referrer: document.referrer || '',
      deviceClass: deviceClass(),
      scrollMax,
      dwellMs: Math.max(0, Date.now() - started),
      pages,
      clicks,
      chatTurns: Number(sessionStorage.getItem('ds_chat_turns') || '0') || 0,
      name: id.name || '',
      email: id.email || '',
      phone: id.phone || '',
      company: id.company || '',
      contact_source: extra.contact_source || (id.email || id.phone || id.name ? 'progressive_chat' : 'browse_enrichment'),
      ...extra
    };
    try {
      const res = await fetch('/api/identify', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: 'same-origin'
      });
      const data = await res.json().catch(() => ({}));
      if (data && data.ok) {
        window.__dsIdentify = data;
        try {
          if (data.vid) {
            try { window.localStorage.setItem('ds_vid_ls', data.vid); } catch { /* ignore */ }
          }
          window.localStorage.setItem('dsVisitorEnrichment', JSON.stringify({
            at: new Date().toISOString(),
            vid: data.vid,
            fingerprint: data.fingerprint,
            geo: data.geo,
            enrichment: data.enrichment || null,
            identity: data.identity,
            limits: data.limits || null
          }));
        } catch { /* ignore */ }
        if (data.geo) {
          const cur = savedIdentity();
          const orgHint = data.geo.companyCandidate || '';
          if (!cur.company && orgHint) stitchVisitorIdentity({ company: orgHint });
        }
      }
      return data;
    } catch {
      return null;
    }
  };

  window.dsIdentifyBeacon = beacon;
  window.addEventListener('scroll', () => {
    const doc = document.documentElement;
    const max = Math.max(doc.scrollHeight - window.innerHeight, 1);
    scrollMax = Math.max(scrollMax, Math.round((window.scrollY / max) * 100));
  }, { passive: true });
  window.addEventListener('click', () => { clicks += 1; }, { passive: true });

  (async () => {
    window.__dsFingerprint = await sha256Hex(fingerprintRaw());
    try { window.localStorage.setItem('ds_fp_v1', window.__dsFingerprint); } catch { /* ignore */ }
    await beacon({ contact_source: 'browse_enrichment' });
    setTimeout(() => { beacon({ contact_source: 'browse_enrichment' }); }, 25000);
  })();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') beacon({ contact_source: 'browse_enrichment' });
  });
})();

const ATTRIBUTION_STORAGE_KEY = 'digiscience_first_touch_v1';
const pageLoadedAt = Date.now();
let humanInteracted = false;
['pointerdown', 'keydown', 'touchstart', 'focusin'].forEach((eventType) => {
  window.addEventListener(eventType, () => { humanInteracted = true; }, { once: true, passive: true });
});
const getClientProof = () => ({
  dwellMs: Math.max(0, Date.now() - pageLoadedAt),
  interacted: humanInteracted
});

const captureFirstTouchAttribution = () => {
  const params = new URLSearchParams(window.location.search);
  const currentUtm = {
    utmSource: String(params.get('utm_source') || '').trim().slice(0, 120),
    utmMedium: String(params.get('utm_medium') || '').trim().slice(0, 120),
    utmCampaign: String(params.get('utm_campaign') || '').trim().slice(0, 160),
    utmTerm: String(params.get('utm_term') || '').trim().slice(0, 160),
    utmContent: String(params.get('utm_content') || '').trim().slice(0, 160),
    gclid: String(params.get('gclid') || '').trim().slice(0, 160),
    msclkid: String(params.get('msclkid') || '').trim().slice(0, 160),
    liFatId: String(params.get('li_fat_id') || '').trim().slice(0, 160)
  };
  const externalReferrer = (() => {
    try {
      if (!document.referrer) return '';
      const refUrl = new URL(document.referrer);
      if (refUrl.hostname === window.location.hostname) return '';
      return document.referrer.slice(0, 300);
    } catch {
      return '';
    }
  })();

  if (!currentUtm.utmSource && externalReferrer) {
    try {
      const refHost = new URL(externalReferrer).hostname.toLowerCase();
      if (refHost.includes('chatgpt.com') || refHost.includes('openai.com')) { currentUtm.utmSource = 'chatgpt'; currentUtm.utmMedium = currentUtm.utmMedium || 'ai_referral'; }
      else if (refHost.includes('perplexity.ai')) { currentUtm.utmSource = 'perplexity'; currentUtm.utmMedium = currentUtm.utmMedium || 'ai_referral'; }
      else if (refHost.includes('claude.ai') || refHost.includes('anthropic.com')) { currentUtm.utmSource = 'claude'; currentUtm.utmMedium = currentUtm.utmMedium || 'ai_referral'; }
      else if (refHost.includes('gemini.google.com')) { currentUtm.utmSource = 'gemini'; currentUtm.utmMedium = currentUtm.utmMedium || 'ai_referral'; }
      else if (refHost.includes('copilot.microsoft.com')) { currentUtm.utmSource = 'copilot'; currentUtm.utmMedium = currentUtm.utmMedium || 'ai_referral'; }
    } catch {
      // ignore referrer parse errors
    }
  }

  let stored = null;
  try {
    const raw = window.sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    stored = raw ? JSON.parse(raw) : null;
  } catch {
    stored = null;
  }

  const hasNewUtm = Boolean(
    currentUtm.utmSource || currentUtm.utmMedium || currentUtm.utmCampaign ||
    currentUtm.gclid || currentUtm.msclkid || currentUtm.liFatId
  );
  if (!stored || (hasNewUtm && !stored.utmSource && !stored.gclid && !stored.msclkid && !stored.liFatId)) {
    stored = {
      landingPage: (window.location.pathname + window.location.search).slice(0, 300),
      initialReferrer: (stored && stored.initialReferrer) || externalReferrer,
      ...currentUtm
    };
    try {
      window.sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // sessionStorage unavailable (private mode); keep in-memory fallback
    }
  }
  return {
    landingPage: (stored && stored.landingPage) || window.location.pathname.slice(0, 250),
    referrer: (stored && stored.initialReferrer) || externalReferrer,
    utmSource: (stored && stored.utmSource) || currentUtm.utmSource,
    utmMedium: (stored && stored.utmMedium) || currentUtm.utmMedium,
    utmCampaign: (stored && stored.utmCampaign) || currentUtm.utmCampaign,
    utmTerm: (stored && stored.utmTerm) || currentUtm.utmTerm,
    utmContent: (stored && stored.utmContent) || currentUtm.utmContent,
    gclid: (stored && stored.gclid) || currentUtm.gclid,
    msclkid: (stored && stored.msclkid) || currentUtm.msclkid,
    liFatId: (stored && stored.liFatId) || currentUtm.liFatId
  };
};

const visitorAttribution = captureFirstTouchAttribution();

const serviceQuery = new URLSearchParams(window.location.search).get('service');
// F-019: legacy short params (e.g. ?service=cost from early CTAs) map to canonical keys for prefill + lead payload.
const SERVICE_QUERY_ALIASES = {
  cost: 'cost-review',
  readiness: 'ai-readiness-report'
};
const resolveServiceQueryKey = (raw) => {
  if (!raw) return '';
  const key = String(raw).trim().toLowerCase();
  return SERVICE_QUERY_ALIASES[key] || key;
};
let serviceQueryKey = resolveServiceQueryKey(serviceQuery);
const serviceOptions = {
  "cost-review": "Cloud and AI Cost Review",
  "ai-readiness-report": "AI Readiness Report",
  "ai-workflow-pilot": "AI Workflow Pilot",
  "solution-assessment": "DigiScience Solution Assessment",
  "manufacturing-enquiry-workflow": "DigiScience Solution Assessment",
  "ai-cloud-cost-control": "DigiScience Solution Assessment",
  "ai-pilot-production-readiness": "DigiScience Solution Assessment",
  "ai-strategy-readiness": "AI Strategy and Readiness",
  "secure-ai-cloud-platform": "Secure AI Cloud Platform",
  "cloud-modernization-ai-readiness": "Cloud Modernization",
  "industry-ai-transformation": "Industry AI Transformation",
  "responsible-ai-governance": "Responsible AI Governance",
  "ai-ready-devops": "AI-ready DevOps",
  "bfsi-compliance-intelligence": "Bfsi Compliance Intelligence",
  "healthcare-ai": "Healthcare Ai",
  "hr-recruitment-ai": "Hr Recruitment Ai",
  "legal-document-intelligence": "Legal Document Intelligence",
  "logistics-ai": "Logistics Ai",
  "manufacturing-ai": "Manufacturing Ai",
  "retail-ai": "Retail Ai"
};

const DS_PAID_CONTACT_SERVICE_KEYS = ['cost-review', 'ai-readiness-report', 'ai-workflow-pilot'];
const dsApplyContactServiceQueryPrefill = () => {
  if (serviceSelect && serviceOptions[serviceQueryKey]) {
    serviceSelect.value = serviceOptions[serviceQueryKey];
    if (formSelectionNote && !DS_PAID_CONTACT_SERVICE_KEYS.includes(serviceQueryKey)) {
      formSelectionNote.hidden = false;
      formSelectionNote.textContent = `You are enquiring about the ${serviceOptions[serviceQueryKey]}.`;
    }
    try {
      const v = document.documentElement.getAttribute('data-ds-variant') || '';
      if (!/\bservice_query_f019\b/.test(v)) {
        document.documentElement.setAttribute('data-ds-variant', v ? `${v} service_query_f019` : 'service_query_f019');
      }
    } catch { /* DOM unavailable */ }
  }
};

// --- Inbound funnel measurement: aggregate-only counters (/api/signal), no identifiers, no cookies, GPC/DNT honoured. ---
// Research brief: ceo/research/standards/lead-conversion.md. Flow doc: ceo/LEAD-CONVERSION.md.
const DS_FUNNEL_MAP = {
  pricing_view: 'page_pricing', design_partner_view: 'page_design_partner', scorecard_page_view: 'page_scorecard',
  service_cost_review_view: 'page_service_cost_review', service_ai_readiness_view: 'page_service_ai_readiness',
  service_workflow_pilot_view: 'page_service_workflow_pilot',
  form_view: 'form_view', form_start: 'form_start', form_submit: 'form_submit',
  scorecard_start: 'scorecard_start', scorecard_complete: 'scorecard_complete',
  scorecard_print_click: 'scorecard_print_click',
  click_booking: 'booking_click', click_whatsapp: 'whatsapp_click', sticky_cta_click: 'sticky_cta_click',
  currency_toggle: 'currency_toggle',
  'click_service_cost-review': 'click_service_cost-review',
  click_service_cost: 'click_service_cost-review',
  'click_service_ai-readiness-report': 'click_service_ai-readiness-report',
  'click_service_ai-workflow-pilot': 'click_service_ai-workflow-pilot',
  click_sample_cost_review: 'click_sample_cost_review',
  service_chooser_start: 'service_chooser_start',
  service_chooser_complete: 'service_chooser_complete',
  'click_chooser_nav_cost-review': 'click_chooser_nav_cost-review',
  'click_chooser_nav_ai-readiness-report': 'click_chooser_nav_ai-readiness-report',
  'click_chooser_nav_ai-workflow-pilot': 'click_chooser_nav_ai-workflow-pilot',
  click_pricing_enquiry: 'click_pricing_enquiry',
  click_rfq_guide_enquiry: 'click_rfq_guide_enquiry',
  click_landing_zone_enquiry: 'click_landing_zone_enquiry',
  click_azure_hub_enquiry: 'click_azure_hub_enquiry',
  click_aws_hub_enquiry: 'click_aws_hub_enquiry',
  click_aws_audit_guide_enquiry: 'click_aws_audit_guide_enquiry',
  click_manufacturing_guide_enquiry: 'click_manufacturing_guide_enquiry',
  click_alt_sticky_enquiry: 'click_alt_sticky_enquiry',
  click_alt_verdict_inline_jump: 'click_alt_verdict_inline_jump',
  click_checklist_mainquery_inline_jump: 'click_checklist_mainquery_inline_jump',
  click_research_methodology_inline_jump: 'click_research_methodology_inline_jump',
  click_waste_estimator_enquiry: 'click_waste_estimator_enquiry',
  click_home_service_enquiry: 'click_home_service_enquiry',
  click_checklist_readiness_enquiry: 'click_checklist_readiness_enquiry',
  click_checklist_scorecard_hop: 'click_checklist_scorecard_hop',
  click_free_resource_enquiry: 'click_free_resource_enquiry',
  chat_service_handoff_click: 'chat_service_handoff_click',
  chat_service_link_click: 'chat_service_link_click',
  click_scorecard_band_service: 'click_scorecard_band_service',
  click_scorecard_email_bridge: 'click_scorecard_email_bridge',
  scroll_nudge_open: 'prompt_shown', email_capture_open: 'prompt_shown',
  scroll_nudge_dismiss: 'prompt_dismiss', email_capture_dismiss: 'prompt_dismiss',
  scroll_nudge_click: 'prompt_accept', email_capture_tool_click: 'prompt_accept',
  // form_submit = a validated submit attempt (fired by lead_submit_attempt) on an on-page enquiry form, so novalidate forms are not over-counted.
  lead_submit_attempt: 'form_submit'
};
// Chat-assistant and exit-prompt forms are measured by their own events/prompt_* counters; keep them out of the page-form funnel.
const dsSignalName = (eventName, params) => {
  const sig = DS_FUNNEL_MAP[eventName];
  if (!sig) return '';
  if ((eventName === 'form_start' || eventName === 'lead_submit_attempt') && /^(assistant_|exit_)/.test(String(params.form_name || ''))) return '';
  return sig;
};
// Per page load: count form_view / form_start once (several handlers may see the same form); de-duplicate click events fired by overlapping handlers.
const dsSigSeen = {};
const DS_CLICK_DEDUPE_MS = 800;
const dsVariant = () => (document.documentElement.getAttribute('data-ds-variant') || 'control');
const dsTrackingOptedOut = () => {
  try {
    if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1') return true;
    return window.localStorage.getItem('dsConsent') === 'declined';
  } catch { return false; }
};

// F-079: Same-origin document.referrer → paid service prefill + chip reinforcement on /contact (variant contact_referrer_sync_f079_*).
const DS_CONTACT_REFERRER_SERVICE_F079 = {
  '/cloud-ai-cost-review': 'cost-review',
  '/ai-readiness-report': 'ai-readiness-report',
  '/ai-workflow-pilot': 'ai-workflow-pilot',
  '/aws-cost-optimization': 'cost-review',
  '/azure-cost-optimization': 'cost-review',
  '/cloudability-alternatives': 'cost-review',
  '/aws-cost-explorer-alternatives': 'cost-review',
  '/guides/azure-aws-ai-landing-zone-readiness': 'cost-review',
  '/guides/aws-cost-audit-checklist': 'cost-review',
  '/guides/manufacturing-enquiry-workflow': 'cost-review',
  '/guides/enquiry-process-flowchart-and-rfq-triage': 'ai-workflow-pilot',
};
const DS_CONTACT_REFERRER_LABEL_F079 = {
  '/cloud-ai-cost-review': 'Cloud & AI Cost Review page',
  '/ai-readiness-report': 'AI Readiness Report page',
  '/ai-workflow-pilot': 'AI Workflow Pilot page',
  '/aws-cost-optimization': 'AWS cost optimization hub',
  '/azure-cost-optimization': 'Azure cost optimization hub',
  '/cloudability-alternatives': 'Cloudability alternatives hub',
  '/aws-cost-explorer-alternatives': 'AWS Cost Explorer alternatives hub',
  '/guides/azure-aws-ai-landing-zone-readiness': 'landing zone readiness guide',
  '/guides/aws-cost-audit-checklist': 'AWS cost audit guide',
  '/guides/manufacturing-enquiry-workflow': 'manufacturing enquiry guide',
  '/guides/enquiry-process-flowchart-and-rfq-triage': 'RFQ triage guide',
};
const DS_CONTACT_REFERRER_SYNC_F079_SESSION = 'dsContactReferrerSyncArmF079';
let dsContactReferrerChipLineF079 = '';
const dsContactReferrerSyncArmF079 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_CONTACT_REFERRER_SYNC_F079_SESSION);
    if (cached === 'sync' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'sync' : 'control';
  try { window.sessionStorage.setItem(DS_CONTACT_REFERRER_SYNC_F079_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsSameOriginReferrerPathF079 = () => {
  try {
    if (!document.referrer) return '';
    const refUrl = new URL(document.referrer);
    if (refUrl.origin !== window.location.origin) return '';
    return refUrl.pathname.replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  } catch {
    return '';
  }
};
const dsRunContactReferrerSyncF079 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/contact') return;
  const arm = dsContactReferrerSyncArmF079();
  const token = `contact_referrer_sync_f079_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!new RegExp(`\\b${token}\\b`).test(v)) {
      document.documentElement.setAttribute('data-ds-variant', v ? `${v} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'sync') return;
  const refPath = dsSameOriginReferrerPathF079();
  const refService = refPath ? DS_CONTACT_REFERRER_SERVICE_F079[refPath] : '';
  if (!refService || !DS_PAID_CONTACT_SERVICE_KEYS.includes(refService)) return;
  const paidInUrl = DS_PAID_CONTACT_SERVICE_KEYS.includes(serviceQueryKey);
  if (!paidInUrl) {
    serviceQueryKey = refService;
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('service', refService);
      window.history.replaceState(null, '', `${u.pathname}${u.search}${u.hash}`);
    } catch { /* ignore */ }
  } else if (serviceQueryKey !== refService) {
    return;
  }
  const label = DS_CONTACT_REFERRER_LABEL_F079[refPath];
  if (label) dsContactReferrerChipLineF079 = `Continuing from the ${label}`;
};
dsRunContactReferrerSyncF079();
dsApplyContactServiceQueryPrefill();

// F-010: defer Turnstile script + explicit widget until the form is near view or focused (speed_f010 variant pages).
const DS_TURNSTILE_EXPLICIT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let dsTurnstileExplicitLoad = null;
const dsTurnstileWidgets = new WeakMap();

const dsLoadTurnstileExplicitScript = () => {
  if (window.turnstile && typeof window.turnstile.render === 'function') return Promise.resolve();
  if (dsTurnstileExplicitLoad) return dsTurnstileExplicitLoad;
  dsTurnstileExplicitLoad = new Promise((resolve, reject) => {
    const done = () => resolve();
    const fail = () => reject(new Error('turnstile_script_failed'));
    const existing = document.querySelector('script[src*="turnstile/v0/api.js"]');
    if (existing) {
      if (window.turnstile) { done(); return; }
      existing.addEventListener('load', done, { once: true });
      existing.addEventListener('error', fail, { once: true });
      return;
    }
    const s = document.createElement('script');
    s.src = DS_TURNSTILE_EXPLICIT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = done;
    s.onerror = fail;
    document.head.appendChild(s);
  });
  return dsTurnstileExplicitLoad;
};

const dsTurnstileTokenFromForm = (form, widgetId) => {
  const field = form && form.querySelector('[name="cf-turnstile-response"]');
  if (field && field.value) return String(field.value).trim();
  if (widgetId != null && window.turnstile && typeof window.turnstile.getResponse === 'function') {
    try {
      const t = window.turnstile.getResponse(widgetId);
      if (t) return String(t).trim();
    } catch { /* ignore */ }
  }
  return '';
};

const dsRenderDeferredTurnstile = async (mount) => {
  if (!mount || !mount.getAttribute('data-sitekey')) return null;
  await dsLoadTurnstileExplicitScript();
  if (!window.turnstile || typeof window.turnstile.render !== 'function') return null;
  let widgetId = dsTurnstileWidgets.get(mount);
  if (widgetId == null && mount.dataset.dsTurnstileWidgetId) widgetId = mount.dataset.dsTurnstileWidgetId;
  if (widgetId == null) {
    widgetId = window.turnstile.render(mount, {
      sitekey: mount.getAttribute('data-sitekey'),
      theme: mount.getAttribute('data-theme') || 'light',
      execution: 'execute',
      appearance: 'interaction-only'
    });
    mount.dataset.dsTurnstileWidgetId = String(widgetId);
    dsTurnstileWidgets.set(mount, widgetId);
    try { window.turnstile.execute(widgetId); } catch { /* optional */ }
  }
  return widgetId;
};

const dsWaitTurnstileToken = (form, widgetId, timeoutMs = 10000) => new Promise((resolve) => {
  const finish = () => resolve(dsTurnstileTokenFromForm(form, widgetId));
  if (dsTurnstileTokenFromForm(form, widgetId)) { finish(); return; }
  const timer = window.setTimeout(finish, timeoutMs);
  try { if (widgetId != null) window.turnstile.execute(widgetId); } catch { /* ignore */ }
  const poll = window.setInterval(() => {
    if (dsTurnstileTokenFromForm(form, widgetId)) {
      window.clearInterval(poll);
      window.clearTimeout(timer);
      finish();
    }
  }, 160);
  window.setTimeout(() => window.clearInterval(poll), timeoutMs);
});

window.dsEnsureTurnstileToken = async (formEl, opts = {}) => {
  if (!dsVariant().includes('speed_f010') || !formEl) return '';
  const mount = formEl.querySelector('.cf-turnstile[data-sitekey]');
  if (!mount) return '';
  const widgetId = await dsRenderDeferredTurnstile(mount);
  const existing = dsTurnstileTokenFromForm(formEl, widgetId);
  if (existing) return existing;
  return dsWaitTurnstileToken(formEl, widgetId, opts.timeoutMs || 10000);
};

const installDeferredTurnstileF010 = () => {
  if (!dsVariant().includes('speed_f010')) return;
  document.querySelectorAll('.cf-turnstile[data-sitekey]').forEach((mount) => {
    const form = mount.closest('form');
    const kick = () => { dsRenderDeferredTurnstile(mount).catch(() => {}); };
    if (form) form.addEventListener('focusin', kick, { once: true, passive: true });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { kick(); io.disconnect(); }
      }, { rootMargin: '200px 0px', threshold: 0 });
      io.observe(mount);
    }
  });
};

// F-009: at most one growth prompt (scroll nudge or exit modal) per browser session; shared snooze on dismiss.
const DS_PROMPT_DONE_SESSION = 'dsGrowthPromptDoneSession';
const DS_PROMPT_SNOOZE_UNTIL = 'dsGrowthPromptSnoozeUntil';
const DS_LEAD_FORM_PATHS = new Set([
  '/contact', '/pricing', '/solution-assessment', '/design-partner',
  '/ai-governance-readiness-scorecard', '/ai-readiness-intake'
]);
const dsPromptDoneThisSession = () => {
  try { return window.sessionStorage.getItem(DS_PROMPT_DONE_SESSION) === '1'; } catch { return false; }
};
const dsMarkPromptDoneSession = () => {
  try { window.sessionStorage.setItem(DS_PROMPT_DONE_SESSION, '1'); } catch { /* ignore */ }
};
const dsPromptSnoozed = () => {
  try {
    const until = Number(window.localStorage.getItem(DS_PROMPT_SNOOZE_UNTIL) || '0');
    return until && Date.now() < until;
  } catch { return false; }
};
const dsSnoozeGrowthPrompts = (days = 7) => {
  try {
    window.localStorage.setItem(DS_PROMPT_SNOOZE_UNTIL, String(Date.now() + days * 86400000));
    window.sessionStorage.setItem('dsEmailCaptureSessionDismissed', '1');
    window.sessionStorage.setItem('dsScrollNudgeShown', '1');
  } catch { /* ignore */ }
};
const dsPageHasPrimaryLeadForm = (rawPath) => {
  const p = String(rawPath || window.location.pathname || '/').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (DS_LEAD_FORM_PATHS.has(p)) return true;
  return !!document.querySelector('form[action="/api/lead"]:not(.ds-email-capture-form)');
};
const dsPromptBlockedByFormFocus = () => document.body.classList.contains('ds-form-field-focus');
const dsSendSignal = (payload) => {
  if (dsTrackingOptedOut()) return;
  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) navigator.sendBeacon('/api/signal', new Blob([body], { type: 'text/plain' }));
    else window.fetch('/api/signal', { method: 'POST', body, keepalive: true }).catch(() => {});
  } catch { /* measurement must never break the page */ }
};
const DS_INTENT_PATHS = { '/pricing': 'pricing', '/design-partner': 'design_partner', '/ai-governance-readiness-scorecard': 'scorecard', '/solution-assessment': 'assessment' };
const dsIntentPagesList = () => {
  try { return JSON.parse(window.sessionStorage.getItem('dsIntentPages') || '[]'); } catch { return []; }
};
const dsNoteIntentPage = () => {
  const key = DS_INTENT_PATHS[window.location.pathname.replace(/\/+$/, '').replace(/\.html$/, '') || '/'];
  if (!key) return;
  try {
    const pages = dsIntentPagesList();
    if (!pages.includes(key)) pages.push(key);
    window.sessionStorage.setItem('dsIntentPages', JSON.stringify(pages));
    if (pages.length >= 2 && window.sessionStorage.getItem('dsIntentComboSent') !== pages.slice().sort().join('+')) {
      window.sessionStorage.setItem('dsIntentComboSent', pages.slice().sort().join('+'));
      dsSendSignal({ e: 'intent_combo', c: pages });
    }
  } catch { /* ignore */ }
};
dsNoteIntentPage();

const trackEvent = (eventName, params = {}) => {
  if (!eventName) return;
  if (eventName === 'click_whatsapp' || eventName === 'click_booking' || eventName === 'click_rfq_guide_enquiry' || eventName === 'click_landing_zone_enquiry' || eventName === 'click_azure_hub_enquiry' || eventName === 'click_aws_hub_enquiry' || eventName === 'click_aws_audit_guide_enquiry' || eventName === 'click_manufacturing_guide_enquiry' || eventName === 'click_alt_sticky_enquiry' || eventName === 'click_alt_verdict_inline_jump' || eventName === 'click_checklist_mainquery_inline_jump' || eventName === 'click_research_methodology_inline_jump' || eventName === 'click_waste_estimator_enquiry' || eventName === 'click_home_service_enquiry' || eventName === 'click_checklist_readiness_enquiry' || eventName === 'click_checklist_scorecard_hop' || eventName === 'click_free_resource_enquiry' || eventName === 'chat_service_handoff_click' || eventName === 'chat_service_link_click' || eventName === 'click_scorecard_band_service' || eventName.startsWith('click_service_')) {
    const now = Date.now();
    if (dsSigSeen[eventName] && now - dsSigSeen[eventName] < DS_CLICK_DEDUPE_MS) return;
    dsSigSeen[eventName] = now;
  }
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, {
      event_category: 'engagement',
      page_path: window.location.pathname,
      variant: dsVariant(),
      ...params
    });
  }
  const sig = dsSignalName(eventName, params);
  if (sig && !((sig === 'form_view' || sig === 'form_start') && dsSigSeen['sig:' + sig])) {
    if (sig === 'form_view' || sig === 'form_start') dsSigSeen['sig:' + sig] = true;
    dsSendSignal({ e: sig });
    if (window._paq) window._paq.push(['trackEvent', 'Funnel', eventName, window.location.pathname]);
  }
};
window.dsTrackEvent = trackEvent;

// F-008: field-level inline validation (blur + live clear; specific messages; aria-describedby).
const DS_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DS_FIELD_EMPTY_MSG = {
  name: 'Enter your full name.',
  email: 'Enter your work email address.',
  businessProblem: 'Enter your workflow or need in one line.',
  need: 'Enter the problem or workflow you are evaluating in one line.',
  company: 'Enter your company name.',
  message: 'Enter what outcome or use case we should discuss.',
};
const DS_INVALID_EMAIL_MSG = 'Enter an email address with @ and a domain, such as you@company.com.';
const DS_CONSENT_MSG = 'Tick the consent box so we may contact you about this enquiry.';
const dsFieldLabelText = (field) => {
  const label = field.closest('label');
  if (!label) return field.getAttribute('aria-label') || field.name || 'This field';
  const clone = label.cloneNode(true);
  clone.querySelectorAll('input, textarea, select, .ds-field-error').forEach((el) => el.remove());
  const text = clone.textContent.trim().replace(/\s+/g, ' ');
  return text || field.name || 'This field';
};
const dsInlineErrorId = (field) => `ds-field-err-${field.name || field.id || 'input'}`;
const dsClearInlineFieldError = (field) => {
  if (!field) return;
  field.removeAttribute('aria-invalid');
  const errId = dsInlineErrorId(field);
  const described = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== errId);
  if (described.length) field.setAttribute('aria-describedby', described.join(' '));
  else field.removeAttribute('aria-describedby');
  const parent = field.parentElement;
  if (parent) parent.querySelectorAll(`.ds-field-error#${errId}`).forEach((el) => el.remove());
  field.closest('label')?.classList.remove('has-field-error');
};
const dsShowInlineFieldError = (field, message) => {
  if (!field || !message) return;
  dsClearInlineFieldError(field);
  field.setAttribute('aria-invalid', 'true');
  const errId = dsInlineErrorId(field);
  const err = document.createElement('span');
  err.className = 'ds-field-error';
  err.id = errId;
  err.setAttribute('role', 'alert');
  err.textContent = message;
  const described = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  if (!described.includes(errId)) described.push(errId);
  field.setAttribute('aria-describedby', described.join(' '));
  field.insertAdjacentElement('afterend', err);
  field.closest('label')?.classList.add('has-field-error');
};
const dsClearConsentError = (form) => {
  form.querySelectorAll('.ds-consent-error').forEach((el) => el.remove());
  const consent = form.elements.consent;
  if (consent) {
    consent.removeAttribute('aria-invalid');
    consent.removeAttribute('aria-describedby');
  }
};
const dsShowConsentError = (form, message = DS_CONSENT_MSG) => {
  dsClearConsentError(form);
  const consent = form.elements.consent;
  if (!consent) return;
  const wrap = consent.closest('label') || consent.parentElement;
  if (!wrap) return;
  consent.setAttribute('aria-invalid', 'true');
  const errId = `ds-consent-err-${form.id || form.getAttribute('data-ds-form-key') || 'form'}`;
  const err = document.createElement('span');
  err.className = 'ds-field-error ds-consent-error';
  err.id = errId;
  err.setAttribute('role', 'alert');
  err.textContent = message;
  consent.setAttribute('aria-describedby', errId);
  wrap.insertAdjacentElement('afterend', err);
};
const dsClearFormErrorSummary = (form) => {
  if (!form) return;
  const summary = form.querySelector('.ds-form-error-summary');
  if (!summary) return;
  summary.hidden = true;
  summary.textContent = '';
};
const dsShowFormErrorSummary = (form, issues) => {
  if (!form || !issues?.length) return;
  const summary = form.querySelector('.ds-form-error-summary');
  if (!summary) return;
  summary.textContent = '';
  const title = document.createElement('p');
  title.className = 'ds-form-error-summary-title';
  title.textContent = issues.length === 1 ? 'There is 1 problem with your enquiry.' : `There are ${issues.length} problems with your enquiry.`;
  const list = document.createElement('ul');
  issues.forEach((issue) => {
    const li = document.createElement('li');
    const link = document.createElement('a');
    link.href = issue.field?.id ? `#${issue.field.id}` : '#';
    const label = issue.labelText || 'Field';
    link.textContent = `${label}: ${issue.message}`;
    link.addEventListener('click', (ev) => {
      ev.preventDefault();
      issue.field?.focus();
    });
    li.appendChild(link);
    list.appendChild(li);
  });
  summary.append(title, list);
  summary.hidden = false;
  summary.focus();
};
const dsCheckLeadField = (field) => {
  if (!field || field.classList.contains('hidden-field') || field.type === 'hidden') return { ok: true };
  if (field.type === 'checkbox' || field.type === 'radio') return { ok: true };
  const value = String(field.value || '').trim();
  const required = field.required || field.hasAttribute('required');
  if (required && !value) {
    const msg = DS_FIELD_EMPTY_MSG[field.name] || `Enter ${dsFieldLabelText(field).toLowerCase()}.`;
    return { ok: false, failure_reason: field.name === 'email' ? 'missing_identity_or_problem' : 'required_fields', message: msg };
  }
  if ((field.type === 'email' || field.name === 'email') && value && !DS_EMAIL_PATTERN.test(value)) {
    return { ok: false, failure_reason: 'invalid_email', message: DS_INVALID_EMAIL_MSG };
  }
  return { ok: true };
};
const dsValidateLeadForm = (form, formName = 'lead_form') => {
  if (!form) return { ok: true };
  const fields = [...form.querySelectorAll('input:not([type="hidden"]):not(.hidden-field), textarea, select')].filter(
    (f) => f.type !== 'checkbox' && f.type !== 'radio'
  );
  fields.forEach((f) => dsClearInlineFieldError(f));
  dsClearConsentError(form);
  dsClearFormErrorSummary(form);
  const issues = [];
  fields.forEach((field) => {
    const result = dsCheckLeadField(field);
    if (!result.ok) {
      dsShowInlineFieldError(field, result.message);
      issues.push({
        field,
        error_field: field.name,
        failure_reason: result.failure_reason,
        message: result.message,
        labelText: dsFieldLabelText(field),
      });
    }
  });
  const consent = form.elements.consent;
  if (consent && (consent.required || consent.hasAttribute('required')) && !consent.checked) {
    const consentMsg = form.id === 'scLead'
      ? 'Tick the consent box so we may email you the gap report.'
      : DS_CONSENT_MSG;
    dsShowConsentError(form, consentMsg);
    issues.push({
      field: consent,
      error_field: 'consent',
      failure_reason: 'missing_consent',
      message: consentMsg,
      labelText: 'Consent',
    });
  }
  let first = issues[0] || null;
  const validateAsContact = formName.includes('contact') || form.id === 'contactForm' || form.dataset.dsValidateAs === 'contact';
  if (validateAsContact) {
    const get = (n) => (form.elements[n] ? String(form.elements[n].value || '').trim() : '');
    const problem = get('businessProblem') || get('need');
    if (!get('name') || !get('email') || !problem) {
      const miss = !get('name') ? 'name' : !get('email') ? 'email' : (get('businessProblem') ? 'businessProblem' : 'need');
      if (!first) first = { error_field: miss, failure_reason: 'missing_identity_or_problem', message: 'Enter your name, work email, and need in one line before submitting.' };
    } else if (!DS_EMAIL_PATTERN.test(get('email'))) {
      if (!first) first = { error_field: 'email', failure_reason: 'invalid_email', message: DS_INVALID_EMAIL_MSG };
    }
  }
  if (validateAsContact && first && ['name', 'email', 'businessProblem', 'need'].includes(first.error_field)) {
    first.failure_reason = 'missing_identity_or_problem';
  }
  if (!first) return { ok: true, form_name: formName };
  if (issues.length) dsShowFormErrorSummary(form, issues);
  else first.field?.focus();
  return { ok: false, form_name: formName, ...first };
};
const installFormInlineValidation = () => {
  const selector = 'form[action="/api/lead"], form#contactForm, form.ai-lead-form';
  document.querySelectorAll(selector).forEach((form) => {
    const fields = [...form.querySelectorAll('input:not([type="hidden"]):not(.hidden-field), textarea, select')];
    fields.forEach((field) => {
      if (field.type === 'checkbox' || field.type === 'radio') return;
      field.addEventListener('blur', () => {
        field.dataset.dsTouched = '1';
        const result = dsCheckLeadField(field);
        if (!result.ok) dsShowInlineFieldError(field, result.message);
        else dsClearInlineFieldError(field);
      });
      field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') !== 'true') return;
        const result = dsCheckLeadField(field);
        if (result.ok) dsClearInlineFieldError(field);
        else dsShowInlineFieldError(field, result.message);
      });
    });
    const consent = form.elements.consent;
    if (consent) {
      consent.addEventListener('change', () => {
        if (consent.checked) dsClearConsentError(form);
      });
    }
  });
};
window.dsValidateLeadForm = dsValidateLeadForm;

// --- FinOps lead-gen context: page-specific offers (DigiScience only; WhatsApp 918448160510) ---
const DS_BOOK_URL = 'https://cal.com/digiscience/30-min-free-cloud-assessment';
const DS_TRIAGE_URL = '/cloud-waste-triage';
const DS_PDF_URL = '/get-finops-comparison-onepager';
const DS_SCORECARD_URL = '/ai-governance-readiness-scorecard';
const DS_SAMPLE_URL = '/proof-assets/sample-solution-assessment';
// F-018/F-027/F-038: pricing chooser keys → contact service query params (in-session only; no storage).
const DS_CHOOSER_TO_SERVICE_F027 = { cost: 'cost-review', readiness: 'ai-readiness-report', pilot: 'ai-workflow-pilot' };
// F-050: Inline 3-field enquiry on /pricing vs /contact redirect (variant inline_pricing_f050_*).
const DS_INLINE_FORM_F050_SESSION = 'dsInlineFormArmF050';
const DS_PRICING_INLINE_ANCHOR_F050 = '#pricing-inline-enquiry-f050';
const DS_PRICING_CONTACT_F050 = {
  'cost-review': '/contact?service=cost-review#lead-form',
  'ai-readiness-report': '/contact?service=ai-readiness-report#lead-form',
  'ai-workflow-pilot': '/contact?service=ai-workflow-pilot#lead-form',
};
const dsInlineFormArmF050 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_FORM_F050_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(12, 14), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_FORM_F050_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsPricingEnquiryHrefF050 = (serviceKey) => (
  dsInlineFormArmF050() === 'inline' ? DS_PRICING_INLINE_ANCHOR_F050 : (DS_PRICING_CONTACT_F050[serviceKey] || '/contact#lead-form')
);
const dsWirePricingInlineScrollF050 = () => {
  if (dsInlineFormArmF050() !== 'inline') return;
  document.querySelectorAll('a[data-ds-f050-scroll="1"]').forEach((link) => {
    if (link.dataset.dsF050ClickWired) return;
    link.dataset.dsF050ClickWired = '1';
    link.addEventListener('click', (ev) => {
      const sk = link.dataset.dsF050ServiceKey;
      const chooserKey = sk
        ? Object.entries(DS_CHOOSER_TO_SERVICE_F027).find(([, v]) => v === sk)?.[0]
        : (link.closest('[data-ds-pricing-sticky-f038]') && dsPricingStickyChooserKeyF038) || null;
      if (chooserKey || sk) {
        ev.preventDefault();
        const ck = chooserKey || Object.entries(DS_CHOOSER_TO_SERVICE_F027).find(([, v]) => v === sk)?.[0] || 'cost';
        dsApplyChooserQuickNeedF027(ck);
      }
    });
  });
};
const DS_PRICING_STICKY_F038 = {
  cost: { label: 'Get cost review', short: 'Cloud & AI Cost Review', href: '/contact?service=cost-review#lead-form', clickEvent: 'click_service_cost-review' },
  readiness: { label: 'Get readiness report', short: 'AI Readiness Report', href: '/contact?service=ai-readiness-report#lead-form', clickEvent: 'click_service_ai-readiness-report' },
  pilot: { label: 'Scope workflow pilot', short: 'AI Workflow Pilot', href: '/contact?service=ai-workflow-pilot#lead-form', clickEvent: 'click_service_ai-workflow-pilot' },
};
let dsPricingStickyBarF038 = null;
let dsPricingStickyChooserKeyF038 = null;
const dsApplyPricingStickyF038 = (bar, chooserKey) => {
  const cfg = DS_PRICING_STICKY_F038[chooserKey] || DS_PRICING_STICKY_F038.cost;
  const primary = bar.querySelector('[data-ds-sticky-primary]');
  const labelEl = bar.querySelector('.ds-sticky-label');
  if (primary) {
    const sk = DS_CHOOSER_TO_SERVICE_F027[chooserKey] || 'cost-review';
    primary.href = dsPricingEnquiryHrefF050(sk);
    primary.textContent = cfg.label;
    primary.dataset.dsPricingClickEvent = cfg.clickEvent;
    if (dsInlineFormArmF050() === 'inline') primary.setAttribute('data-ds-f050-scroll', '1');
    else primary.removeAttribute('data-ds-f050-scroll');
  }
  if (labelEl) labelEl.textContent = `Fixed-price enquiry (${cfg.short}):`;
  bar.dataset.dsPricingChooserKey = chooserKey || 'cost';
};
window.dsSetPricingStickyChooserF038 = (chooserKey) => {
  if (!chooserKey || !DS_PRICING_STICKY_F038[chooserKey]) return;
  dsPricingStickyChooserKeyF038 = chooserKey;
  if (dsPricingStickyBarF038) dsApplyPricingStickyF038(dsPricingStickyBarF038, chooserKey);
};

// F-051: Priced cost-review sticky on top FinOps comparison hubs vs generic compare sticky (variant alt_sticky_f051_*).
const DS_ALT_STICKY_F051_PATHS = new Set(['/cloudability-alternatives', '/aws-cost-explorer-alternatives']);
const DS_ALT_STICKY_F051_SESSION = 'dsAltStickyArmF051';
const dsAltStickyArmF051 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_ALT_STICKY_F051_SESSION);
    if (cached === 'priced' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(8, 10), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'priced' : 'control';
  try { window.sessionStorage.setItem(DS_ALT_STICKY_F051_SESSION, arm); } catch { /* ignore */ }
  return arm;
};

// F-052: Homepage #home-service-discovery enquiry chips vs detail links only (variant home_discovery_f052_*).
const DS_HOME_DISCOVERY_F052_SESSION = 'dsHomeDiscoveryArmF052';
const dsHomeDiscoveryArmF052 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_HOME_DISCOVERY_F052_SESSION);
    if (cached === 'chips' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'chips' : 'control';
  try { window.sessionStorage.setItem(DS_HOME_DISCOVERY_F052_SESSION, arm); } catch { /* ignore */ }
  return arm;
};

// F-029: Outcome-first sticky copy on RBI + DPDP vs F-003 feature labels (variant outcome_cta_f029_*).
const DS_OUTCOME_CTA_F029_PATHS = new Set(['/rbi-free-ai-implementation-checklist', '/dpdp-rules-ai-compliance-nbfc']);
const DS_OUTCOME_CTA_F029_SESSION = 'dsOutcomeCtaArmF029';
const dsOutcomeCtaArmF029 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_OUTCOME_CTA_F029_SESSION);
    if (cached === 'outcome' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(12, 14), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'outcome' : 'control';
  try { window.sessionStorage.setItem(DS_OUTCOME_CTA_F029_SESSION, arm); } catch { /* ignore */ }
  return arm;
};

const dsFinopsContext = (rawPath) => {
  const p = String(rawPath || window.location.pathname || '/').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  const compare = [
    '/aws-cost-explorer-alternatives', '/azure-cost-management-alternatives', '/finops-diagnostic-vs-cost-explorer',
    '/savings-share-vs-fixed-fee-finops', '/cloudability-alternatives'
  ];
  const commercial = [
    '/gcp-cost-optimization', '/kubernetes-cost-allocation',
    '/finops-services-india', '/cloud-cost-governance-consultant-india', '/cloud-cost-reduction-consulting',
    '/finops-for-saas-startups-india', '/aws-azure-cost-optimization-startups', '/ai-api-cost-governance'
  ];
  const guides = ['/guides/ai-cloud-cost-control'];
  const slug = p.replace(/^\//, '').replace(/-/g, ' ');
  const triageNudge = (title, body) => ({
    eyebrow: 'Free · 2 minutes · result before any ask',
    title,
    body,
    primary: { label: 'Run the free waste triage', href: DS_TRIAGE_URL },
    secondary: { label: 'FinOps comparison PDF', href: DS_PDF_URL },
    waLabel: 'Ask on WhatsApp',
    waText: `Hi DigiScience, I read the ${slug} page and want the cloud waste checklist`
  });
  if (compare.includes(p)) {
    const ctx = {
      kind: 'compare', path: p,
      stickyLabel: 'Comparing FinOps options?',
      stickyExtra: { label: 'Free PDF', href: DS_PDF_URL },
      waText: `Hi DigiScience, I read the ${slug} comparison and want the one-pager PDF`,
      nudge: {
        eyebrow: 'Comparing options? Free one-pager',
        title: 'Take the honest comparison with you',
        body: 'Native consoles vs FinOps platforms vs savings-share vs a fixed-scope diagnostic: strengths, limits, when each fits. Preview is free; WhatsApp unlocks the PDF.',
        primary: { label: 'Preview the comparison PDF', href: DS_PDF_URL },
        secondary: { label: 'Free waste triage', href: DS_TRIAGE_URL },
        waLabel: 'Ask on WhatsApp',
        waText: `Hi DigiScience, please send the FinOps comparison one-pager PDF (from ${p})`
      },
      exit: {
        eyebrow: 'Before you go',
        title: 'Take the FinOps comparison with you',
        lead: 'One page: Cost Explorer vs FinOps platforms vs savings-share vs a fixed-scope diagnostic. WhatsApp is fastest in India, or leave a work email. Opt-in only, and the <a href="/get-finops-comparison-onepager">preview</a> is free.',
        waLabel: 'Get the PDF on WhatsApp',
        waText: `Hi DigiScience, please send the FinOps comparison one-pager PDF (from ${p})`,
        submitLabel: 'Send me the comparison PDF',
        extra: { label: 'Or run the free waste triage', href: DS_TRIAGE_URL },
        interest: 'FinOps comparison one-pager (exit/scroll capture)'
      }
    };
    if (DS_ALT_STICKY_F051_PATHS.has(p) && dsAltStickyArmF051() === 'priced') {
      const waAlt = p === '/cloudability-alternatives'
        ? 'Hi DigiScience, I read your Cloudability alternatives page and want a Cloud & AI Cost Review from billing exports. (ref: /cloudability-alternatives)'
        : 'Hi DigiScience, I read your AWS Cost Explorer alternatives page and want a Cloud & AI Cost Review from billing exports. (ref: /aws-cost-explorer-alternatives)';
      ctx.kind = 'alt_finops';
      ctx.waText = waAlt;
      ctx.stickyScrollRatio = 0.18;
      ctx.stickyLabel = 'Before platform switch—fixed price:';
      ctx.stickyPrimary = {
        label: 'Start cost review enquiry',
        href: '/contact?service=cost-review#lead-form',
        track: 'service',
        clickEvent: 'click_service_cost-review',
        altStickyEnquiry: true,
      };
    }
    return ctx;
  }
  if (commercial.includes(p)) {
    return {
      kind: 'commercial', path: p,
      stickyLabel: 'Cut cloud waste, fixed scope:',
      stickyExtra: { label: 'Free triage', href: DS_TRIAGE_URL },
      waText: `Hi DigiScience, I read the ${slug} page and want to discuss my cloud spend`,
      nudge: triageNudge('Where is your cloud waste, really?', 'Answer 4 questions and see your priority band first. Want the 1-page checklist for your result? Ask on WhatsApp. No forms, no billing files.'),
      exit: {
        eyebrow: 'Before you go',
        title: 'Get your cloud waste priority first',
        lead: 'The free <a href="/cloud-waste-triage">4-question waste triage</a> shows your priority band before we ask for anything. Prefer a human? WhatsApp us “triage” and we reply with a 1-page checklist. Opt-in only.',
        waLabel: 'WhatsApp “triage”',
        waText: `Hi DigiScience, I want the cloud waste triage checklist (from ${p})`,
        submitLabel: 'Send the waste checklist',
        extra: { label: 'Run the 2-min triage', href: DS_TRIAGE_URL },
        interest: 'Cloud waste triage checklist (exit/scroll capture)'
      }
    };
  }
  if (guides.includes(p)) {
    return {
      kind: 'guide', path: p,
      stickyLabel: 'Apply this to your estate:',
      stickyExtra: { label: 'Free triage', href: DS_TRIAGE_URL },
      waText: `Hi DigiScience, I read the ${slug} guide and want a next-step note`,
      nudge: triageNudge('Turn this guide into a result', 'Run the free waste triage (2 minutes) and see which of these levers to pull first. Then ask on WhatsApp for the matching 1-page checklist.'),
      exit: {
        eyebrow: 'Before you go',
        title: 'Which lever should you pull first?',
        lead: 'Run the free <a href="/cloud-waste-triage">cloud waste triage</a> (result first), or WhatsApp us your cloud and biggest cost pain and we reply with a 1-page checklist. Opt-in only.',
        waLabel: 'WhatsApp your cost pain',
        waText: `Hi DigiScience, I read the ${slug} guide and want the cloud waste checklist`,
        submitLabel: 'Send the checklist',
        extra: { label: 'Run the 2-min triage', href: DS_TRIAGE_URL },
        interest: 'Cloud waste triage checklist (guide exit/scroll capture)'
      }
    };
  }
  if (p === '/cloud-waste-triage') {
    return {
      kind: 'triage', path: p, noNudge: true,
      stickyLabel: 'Prefer to talk it through?',
      waText: 'Hi DigiScience, I am doing the cloud waste triage and have a question',
      exit: {
        eyebrow: 'Before you go',
        title: 'Want the checklist for your result?',
        lead: 'Finish the triage to see your priority band first. Or WhatsApp us your cloud and biggest pain and we reply with a 1-page checklist. Opt-in only.',
        waLabel: 'WhatsApp for the checklist',
        waText: 'Hi DigiScience, I want the cloud waste triage checklist',
        submitLabel: 'Send the waste checklist',
        extra: { label: 'Compare FinOps options (PDF)', href: DS_PDF_URL },
        interest: 'Cloud waste triage checklist (triage page exit capture)'
      }
    };
  }
  if (p === '/get-finops-comparison-onepager' || p === '/get-cloud-cost-checklist-onepager') {
    return {
      kind: 'pdf', path: p, noNudge: true,
      stickyLabel: 'Prefer WhatsApp for the PDF?',
      waText: 'Hi DigiScience, please send the one-pager PDF',
      exit: {
        eyebrow: 'Before you go',
        title: 'Get the PDF on WhatsApp instead',
        lead: 'Skip the form: WhatsApp us and we send the one-pager. Or run the free <a href="/cloud-waste-triage">waste triage</a> (result first). Opt-in only.',
        waLabel: 'WhatsApp for the PDF',
        waText: 'Hi DigiScience, please send the one-pager PDF',
        submitLabel: 'Send the PDF details',
        extra: { label: 'Run the 2-min triage', href: DS_TRIAGE_URL },
        interest: 'FinOps one-pager PDF (exit capture)'
      }
    };
  }
  // F-003: one intent-matched primary next step per wedge/pricing page (variant page_offer_f003 on those HTML roots).
  if (p === '/rbi-free-ai-implementation-checklist') {
    const where = 'RBI FREE-AI checklist page';
    const waText = `Hi DigiScience, I read your ${where} and have a question about an RBI FREE-AI or DPDP readiness assessment. (ref: ${p})`;
    const ctx = {
      kind: 'governance', path: p, waText,
      stickyLabel: 'Finished the RBI checklist?',
      stickyPrimary: { label: 'Free 12-question scorecard', href: DS_SCORECARD_URL, track: 'scorecard' },
      stickyExtra: { label: 'Book a 30-minute call', href: DS_BOOK_URL, track: 'booking' },
      nudge: {
        eyebrow: 'Free · 3 minutes · result on screen',
        title: 'See your gaps against RBI FREE-AI',
        body: '12 yes/no questions mapped to RBI FREE-AI and DPDP. You see your gap list immediately; nothing is sent unless you ask.',
        primary: { label: 'Take the scorecard', href: DS_SCORECARD_URL },
        secondary: { label: 'Book a 30-minute call', href: DS_BOOK_URL },
        waLabel: 'Ask on WhatsApp',
        waText
      },
      exit: {
        eyebrow: 'Before you go',
        title: 'Check your AI governance gaps in 3 minutes',
        lead: 'The free <a href="/ai-governance-readiness-scorecard">12-question scorecard</a> shows gaps against RBI FREE-AI and DPDP on screen, no email needed. Opt-in only if you leave an email for the gap report.',
        waLabel: 'Ask on WhatsApp',
        waText,
        submitLabel: 'Send me the gap report',
        extra: { label: 'Take the scorecard', href: DS_SCORECARD_URL },
        interest: 'AI governance checklist (RBI page exit capture)'
      }
    };
    if (dsOutcomeCtaArmF029() === 'outcome') {
      ctx.stickyLabel = 'Free · 3 min · no email to start';
      ctx.stickyPrimary = { label: 'See my RBI gap list', href: DS_SCORECARD_URL, track: 'scorecard' };
    }
    return ctx;
  }
  if (p === '/dpdp-rules-ai-compliance-nbfc') {
    const where = 'DPDP and AI compliance page';
    const waText = `Hi DigiScience, I read your ${where} and have a question about DPDP and AI compliance. (ref: ${p})`;
    const ctx = {
      kind: 'governance', path: p, waText,
      stickyLabel: 'Want to see a scoped assessment output?',
      stickyPrimary: { label: 'Sample assessment (synthetic)', href: DS_SAMPLE_URL, track: 'sample' },
      stickyExtra: { label: 'Free governance scorecard', href: DS_SCORECARD_URL, track: 'scorecard' },
      nudge: {
        eyebrow: 'Illustrative · not a customer file',
        title: 'See what a 7-day assessment looks like',
        body: 'Our public sample uses a synthetic NBFC scenario: decision, options, risks, and a 30-day plan. No login.',
        primary: { label: 'Open the sample assessment', href: DS_SAMPLE_URL },
        secondary: { label: 'Take the free scorecard', href: DS_SCORECARD_URL },
        waLabel: 'Ask on WhatsApp',
        waText
      },
      exit: {
        eyebrow: 'Before you go',
        title: 'See a sample assessment outline',
        lead: 'The <a href="/proof-assets/sample-solution-assessment">sample assessment</a> shows structure and depth for one AI workflow (synthetic scenario). Or take the <a href="/ai-governance-readiness-scorecard">free scorecard</a> first. Opt-in only.',
        waLabel: 'Ask on WhatsApp',
        waText,
        submitLabel: 'Send me the DPDP guide link',
        extra: { label: 'See sample assessment', href: DS_SAMPLE_URL },
        interest: 'DPDP sample assessment (exit capture)'
      }
    };
    if (dsOutcomeCtaArmF029() === 'outcome') {
      ctx.stickyLabel = 'Illustrative · no login';
      ctx.stickyPrimary = { label: 'Preview a 7-day assessment', href: DS_SAMPLE_URL, track: 'sample' };
    }
    return ctx;
  }
  // F-016: fixed-price service pages — form-first sticky, page-specific WhatsApp draft.
  const serviceOfferPages = {
    '/cloud-ai-cost-review': {
      contactHref: '/contact?service=cost-review#lead-form',
      clickTrack: 'click_service_cost-review',
      stickyLabel: 'Start the cost review:',
      waText: 'Hi DigiScience, I read the Cloud & AI Cost Review page and want to get started. (ref: /cloud-ai-cost-review)'
    },
    '/ai-readiness-report': {
      contactHref: '/contact?service=ai-readiness-report#lead-form',
      clickTrack: 'click_service_ai-readiness-report',
      stickyLabel: 'Start the readiness report:',
      waText: 'Hi DigiScience, I read the AI Readiness Report page and want to get started. (ref: /ai-readiness-report)'
    },
    '/ai-workflow-pilot': {
      contactHref: '/contact?service=ai-workflow-pilot#lead-form',
      clickTrack: 'click_service_ai-workflow-pilot',
      stickyLabel: 'Scope the workflow pilot:',
      waText: 'Hi DigiScience, I read the AI Workflow Pilot page and want to get started. (ref: /ai-workflow-pilot)'
    }
  };
  if (serviceOfferPages[p]) {
    const sp = serviceOfferPages[p];
    return {
      kind: 'service', path: p, waText: sp.waText,
      stickyScrollRatio: 0.18,
      stickyLabel: sp.stickyLabel,
      stickyPrimary: { label: 'Get started', href: sp.contactHref, track: 'service', clickEvent: sp.clickTrack },
      stickyExtra: { label: 'Book a call', href: DS_BOOK_URL, track: 'booking' }
    };
  }
  if (p === '/pricing') {
    const where = 'pricing page';
    const waText = `Hi DigiScience, I read your ${where} and want to get started with a fixed-price service. (ref: ${p})`;
    const def = DS_PRICING_STICKY_F038.cost;
    return {
      kind: 'pricing', path: p, waText,
      stickyScrollRatio: 0.18,
      stickyLabel: `Fixed-price enquiry (${def.short}):`,
      stickyPrimary: {
        label: def.label,
        href: def.href,
        track: 'service',
        clickEvent: def.clickEvent,
        pricingEnquiry: true,
      },
      stickyExtra: { label: 'Book a call', href: DS_BOOK_URL, track: 'booking' },
      nudge: {
        eyebrow: 'No obligation · calendar pick',
        title: 'Not sure which model fits?',
        body: 'Book a 30-minute call to walk through scope, or skim the synthetic sample assessment while you decide.',
        primary: { label: 'Book a 30-minute call', href: DS_BOOK_URL },
        secondary: { label: 'See sample assessment', href: DS_SAMPLE_URL },
        waLabel: 'Ask on WhatsApp',
        waText
      },
      exit: {
        eyebrow: 'Before you go',
        title: 'Talk through the right entry offer',
        lead: 'Pick a slot on <a href="https://cal.com/digiscience/30-min-free-cloud-assessment">Cal.com</a> or see the <a href="/proof-assets/sample-solution-assessment">sample assessment</a> structure. Opt-in only.',
        waLabel: 'Ask on WhatsApp',
        waText,
        submitLabel: 'Send pricing follow-up',
        extra: { label: 'Book a 30-minute call', href: DS_BOOK_URL },
        interest: 'Pricing engagement model (exit capture)'
      }
    };
  }
  // F-044: RFQ triage guide — priced workflow-pilot enquiry sticky (variant rfq_guide_f044 on guide index).
  if (p === '/guides/enquiry-process-flowchart-and-rfq-triage') {
    const waText = 'Hi DigiScience, I read your RFQ triage guide and want to scope a bounded workflow pilot. (ref: /guides/enquiry-process-flowchart-and-rfq-triage)';
    return {
      kind: 'rfq_guide', path: p, waText,
      stickyScrollRatio: 0.18,
      stickyLabel: 'Fixed-price workflow pilot:',
      stickyPrimary: {
        label: 'Scope enquiry pilot',
        href: '/contact?service=ai-workflow-pilot#lead-form',
        track: 'service',
        clickEvent: 'click_service_ai-workflow-pilot',
        rfqGuideEnquiry: true,
      },
      stickyExtra: { label: 'Cost review', href: '/contact?service=cost-review#lead-form', track: 'service' },
      nudge: null,
    };
  }
  // F-045: Landing zone readiness guide — priced cost-review enquiry sticky (variant landing_zone_f045 on guide index).
  if (p === '/guides/azure-aws-ai-landing-zone-readiness') {
    const waText = 'Hi DigiScience, I read your AWS/Azure AI landing zone checklist and want to scope a cloud cost review or pilot path. (ref: /guides/azure-aws-ai-landing-zone-readiness)';
    return {
      kind: 'landing_zone_guide', path: p, waText,
      stickyScrollRatio: 0.18,
      stickyLabel: 'Fixed-price after landing zone gaps:',
      stickyPrimary: {
        label: 'Start cost review enquiry',
        href: '/contact?service=cost-review#lead-form',
        track: 'service',
        clickEvent: 'click_service_cost-review',
        landingZoneGuideEnquiry: true,
      },
      stickyExtra: { label: 'Workflow pilot', href: '/contact?service=ai-workflow-pilot#lead-form', track: 'service' },
      nudge: null,
    };
  }
  // F-076: Manufacturing enquiry workflow guide — priced cost-review enquiry sticky (variant manufacturing_guide_f076 on guide index).
  if (p === '/guides/manufacturing-enquiry-workflow') {
    const waText = 'Hi DigiScience, I read your manufacturing enquiry workflow guide and want to scope a Cloud & AI Cost Review from billing exports. (ref: /guides/manufacturing-enquiry-workflow)';
    return {
      kind: 'manufacturing_guide', path: p, waText,
      stickyScrollRatio: 0.18,
      stickyLabel: 'Cloud or LLM spend beside RFQ queues:',
      stickyPrimary: {
        label: 'Start cost review enquiry',
        href: '/contact?service=cost-review#lead-form',
        track: 'service',
        clickEvent: 'click_service_cost-review',
        manufacturingGuideEnquiry: true,
      },
      stickyExtra: { label: 'Workflow pilot', href: '/contact?service=ai-workflow-pilot#lead-form', track: 'service' },
      nudge: null,
    };
  }
  // F-048: AWS cost audit checklist guide — priced cost-review enquiry sticky (variant aws_audit_guide_f048 on guide index).
  if (p === '/guides/aws-cost-audit-checklist') {
    const waText = 'Hi DigiScience, I ran your AWS cost audit checklist and want to scope a Cloud & AI Cost Review from billing exports. (ref: /guides/aws-cost-audit-checklist)';
    return {
      kind: 'aws_audit_guide', path: p, waText,
      stickyScrollRatio: 0.18,
      stickyLabel: 'After the checklist, ranked savings:',
      stickyPrimary: {
        label: 'Start cost review enquiry',
        href: '/contact?service=cost-review#lead-form',
        track: 'service',
        clickEvent: 'click_service_cost-review',
        awsAuditGuideEnquiry: true,
      },
      stickyExtra: { label: 'Free triage', href: DS_TRIAGE_URL, track: 'extra' },
      nudge: null,
    };
  }
  // F-043: AWS cost optimization hub — priced cost-review enquiry sticky (variant aws_hub_f043 on hub HTML).
  if (p === '/aws-cost-optimization') {
    const waText = 'Hi DigiScience, I read your AWS cost optimization page and want to scope a Cloud & AI Cost Review from billing exports. (ref: /aws-cost-optimization)';
    return {
      kind: 'aws_hub', path: p, waText,
      stickyScrollRatio: 0.18,
      stickyLabel: 'AWS spend ranked in 5 days:',
      stickyPrimary: {
        label: 'Start cost review enquiry',
        href: '/contact?service=cost-review#lead-form',
        track: 'service',
        clickEvent: 'click_service_cost-review',
        awsHubEnquiry: true,
      },
      stickyExtra: { label: 'Free triage', href: DS_TRIAGE_URL, track: 'extra' },
      nudge: null,
    };
  }
  // F-046: Azure cost optimization hub — priced cost-review enquiry sticky (variant azure_hub_f046 on hub HTML).
  if (p === '/azure-cost-optimization') {
    const waText = 'Hi DigiScience, I read your Azure cost optimization page and want to scope a Cloud & AI Cost Review from billing exports. (ref: /azure-cost-optimization)';
    return {
      kind: 'azure_hub', path: p, waText,
      stickyScrollRatio: 0.18,
      stickyLabel: 'Azure spend ranked in 5 days:',
      stickyPrimary: {
        label: 'Start cost review enquiry',
        href: '/contact?service=cost-review#lead-form',
        track: 'service',
        clickEvent: 'click_service_cost-review',
        azureHubEnquiry: true,
      },
      stickyExtra: { label: 'Free triage', href: DS_TRIAGE_URL, track: 'extra' },
      nudge: null,
    };
  }
  // F-037: homepage direct traffic — priced cost-review sticky matches hero (variant home_sticky_f037 on index.html).
  if (p === '/') {
    const waText = 'Hi DigiScience, I read your home page and want to get started with the Cloud & AI Cost Review. (ref: /)';
    return {
      kind: 'home', path: p, waText,
      stickyScrollRatio: 0.18,
      stickyLabel: 'Fixed-price cost review (5 days):',
      stickyPrimary: {
        label: 'Get my cost review',
        href: '/contact?service=cost-review#lead-form',
        track: 'service',
        clickEvent: 'click_service_cost-review'
      },
      stickyExtra: { label: 'Book a call', href: DS_BOOK_URL, track: 'booking' },
      nudge: {
        eyebrow: 'Fixed price · billing export only',
        title: 'Ready for a ranked waste report?',
        body: 'Cloud & AI Cost Review in 5 working days from ₹24,999 / $499. You send a billing export; we do not log into your account.',
        primary: { label: 'Get my cost review', href: '/contact?service=cost-review#lead-form' },
        secondary: { label: 'Sample report (synthetic)', href: '/proof-assets/sample-cloud-ai-cost-review' },
        waLabel: 'Ask on WhatsApp',
        waText
      },
      exit: {
        eyebrow: 'Before you go',
        title: 'Start the fixed-price cost review',
        lead: 'Leave a work email for scope and billing-export instructions, or open the <a href="/contact?service=cost-review#lead-form">contact form</a> with the cost review pre-selected. Opt-in only.',
        waLabel: 'Ask on WhatsApp',
        waText,
        submitLabel: 'Send cost review next steps',
        extra: { label: 'See sample report', href: '/proof-assets/sample-cloud-ai-cost-review' },
        interest: 'Cloud & AI Cost Review (home exit capture)'
      }
    };
  }
  // F-070: scorecard page — fixed-price sticky + no scroll/exit nudge (pairs F-057 band CTA and optional gap form).
  if (p === '/ai-governance-readiness-scorecard') {
    const waText = 'Hi DigiScience, I finished the governance scorecard and want to scope a fixed-price next step. (ref: /ai-governance-readiness-scorecard)';
    return {
      kind: 'scorecard',
      path: p,
      waText,
      noNudge: true,
      stickyScrollRatio: 0.22,
      stickyLabel: 'Fixed-price follow-up:',
      stickyPrimary: {
        label: 'AI Readiness Report enquiry',
        href: '/contact?service=ai-readiness-report#lead-form',
        track: 'service',
        clickEvent: 'click_service_ai-readiness-report',
        scorecardChromeF070: true,
      },
      stickyExtra: { label: 'Compare three services', href: '/pricing', track: 'extra' },
    };
  }
  // RBI FREE-AI + DPDP wedge pages (generic): scorecard-first prompts, WhatsApp with a page-specific prefilled draft.
  const govLabels = {
    '/solution-assessment': 'solution assessment page',
    '/design-partner': 'design-partner page', '/portfolio': 'portfolio page', '/ai-governance-consulting-india': 'AI governance consulting page',
    '/ai-readiness-assessment': 'AI readiness assessment page', '/guides/ai-governance-assessment-india': 'AI governance assessment guide',
    '/guides/ai-audit-checklist-india': 'AI audit checklist guide', '/guides/dpdp-ai-compliance-india': 'DPDP AI compliance guide',
    '/guides/bfsi-ai-governance-india': 'BFSI AI governance guide',
    '/guides/ai-governance-assessment-and-enterprise-audit-checklist': 'AI governance assessment checklist guide',
    '/research/ai-governance-disclosure-benchmark': '30-firm AI governance disclosure benchmark'
  };
  if (govLabels[p]) {
    const where = govLabels[p];
    const waText = `Hi DigiScience, I read your ${where} and have a question about an RBI FREE-AI or DPDP readiness assessment. (ref: ${p})`;
    return {
      kind: 'governance', path: p,
      stickyLabel: 'RBI FREE-AI and DPDP questions?',
      stickyExtra: { label: 'Free 12-question scorecard', href: DS_SCORECARD_URL },
      waText,
      nudge: {
        eyebrow: 'Free · 3 minutes · result on screen',
        title: 'Where are your AI governance gaps?',
        body: '12 yes/no questions mapped to RBI FREE-AI and the DPDP Rules. You see your gaps immediately; nothing is sent unless you ask for the gap report.',
        primary: { label: 'Take the scorecard', href: DS_SCORECARD_URL },
        secondary: { label: 'See a sample assessment', href: DS_SAMPLE_URL },
        waLabel: 'Ask on WhatsApp',
        waText
      },
      exit: {
        eyebrow: 'Before you go',
        title: 'Check your AI governance gaps in 3 minutes',
        lead: 'The free <a href="/ai-governance-readiness-scorecard">12-question scorecard</a> shows your gaps against RBI FREE-AI and DPDP on screen, no email needed. Or leave an email and we send the checklist; you can also <a href="/proof-assets/sample-solution-assessment">look at a sample assessment</a>. Opt-in only.',
        waLabel: 'Ask on WhatsApp',
        waText,
        submitLabel: 'Send me the checklist',
        extra: { label: 'Take the scorecard', href: DS_SCORECARD_URL },
        interest: 'AI governance checklist (exit/scroll capture)'
      }
    };
  }
  return null;
};
window.dsFinopsContext = dsFinopsContext;

const funnelViewEvents = {
  '/solution-assessment': 'solution_assessment_view',
  '/pricing': 'pricing_view',
  '/cloud-ai-cost-review': 'service_cost_review_view',
  '/ai-readiness-report': 'service_ai_readiness_view',
  '/ai-workflow-pilot': 'service_workflow_pilot_view',
  '/design-partner': 'design_partner_view',
  '/ai-governance-readiness-scorecard': 'scorecard_page_view',
  '/contact': 'contact_view',
  '/ai-readiness-intake': 'ai_readiness_intake_view',
  '/thank-you': 'lead_thank_you_view'
};

const currentPath = window.location.pathname.replace(/\/$/, '') || '/';
if (funnelViewEvents[currentPath]) {
  trackEvent(funnelViewEvents[currentPath], {
    service: serviceOptions[serviceQueryKey] || '',
    page_title: document.title
  });
}

const ensurePremiumVisuals = () => {
  if (!document.querySelector('link[href*="premium.css"]')) {
    const premiumStyles = document.createElement('link');
    premiumStyles.rel = 'stylesheet';
    premiumStyles.href = '/premium.css?v=premium7';
    document.head.appendChild(premiumStyles);
  }

  const createImage = (src, alt, width, height, extraClass = '') => {
    const image = document.createElement('img');
    image.src = src;
    image.alt = alt;
    image.width = width;
    image.height = height;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.className = `card-visual ${extraClass}`.trim();
    return image;
  };

  const heroPanel = document.querySelector('.hero-panel');
  if (heroPanel && !heroPanel.querySelector('.hero-visual-shell')) {
    heroPanel.classList.add('visible');
    const shell = document.createElement('div');
    shell.className = 'hero-visual-shell';
    shell.innerHTML = [
      '<img src="/assets/ai-photos/hero-enterprise-ai.jpg" alt="Secure enterprise AI cloud architecture with governed data flows" width="700" height="393" decoding="async" fetchpriority="high" />',
      '<div class="visual-badge visual-badge-top">Governed AI</div>',
      '<div class="visual-badge visual-badge-bottom">Cloud + security foundation</div>'
    ].join('');
    heroPanel.insertBefore(shell, heroPanel.firstChild);
  }

  const serviceVisuals = {
    'AI Strategy, Readiness & Transformation Advisory': ['/assets/ai-visuals/ai-readiness-pilot.svg', 'AI strategy, readiness scorecard, target architecture, and transformation roadmap', 900, 560],
    'AI Industry Transformation Solutions': ['/assets/ai-photos/service-industry-transformation.jpg', 'Industry AI transformation across operations, documents, customers, and decision support', 900, 560],
    'Secure Enterprise AI Cloud Platform': ['/assets/ai-photos/service-secure-platform.jpg', 'Secure enterprise AI platform with private cloud, identity, observability, and governance controls', 900, 560],
    'Responsible AI Governance and Agent Control': ['/assets/ai-photos/service-governance-control.jpg', 'Responsible AI governance console with approval, audit, risk, and agent control', 900, 560],
    'AI-Ready DevOps and Platform Engineering': ['/assets/ai-photos/service-ai-devops.jpg', 'AI-ready DevOps and platform engineering pipeline for MLOps and LLMOps', 900, 560],
    'Cloud Modernization for AI Readiness': ['/assets/ai-photos/service-modernization.jpg', 'Cloud modernization roadmap for AI-ready data, security, platforms, and operations', 900, 560],
    'Industry AI Pilot in 45 Days': ['/assets/ai-photos/service-45-day-pilot.jpg', '45-day industry AI pilot plan from use case to measurable business outcome', 900, 560]
  };

  document.querySelectorAll('.card h3').forEach((heading) => {
    const title = heading.textContent.trim();
    const card = heading.closest('.card');
    if (!card || card.querySelector('.card-visual') || !serviceVisuals[title]) return;
    card.classList.add('visual-card');
    card.insertBefore(createImage(...serviceVisuals[title]), card.firstChild);
  });

  const industryMap = {
    'Manufacturing AI': ['/assets/ai-photos/industry-manufacturing.jpg', 'Manufacturing AI for predictive maintenance, visual inspection, and production intelligence'],
    'Healthcare AI Workflows': ['/assets/ai-photos/industry-healthcare.jpg', 'Healthcare AI workflows for documentation, scheduling, and patient operations'],
    'Legal Document Intelligence': ['/assets/ai-photos/industry-legal.jpg', 'Legal document intelligence for contracts, clause extraction, and obligation tracking'],
    'BFSI Compliance and Fraud Intelligence': ['/assets/ai-photos/industry-bfsi.jpg', 'BFSI AI for compliance, KYC, fraud intelligence, and audit readiness'],
    'Retail Demand and Customer Intelligence': ['/assets/ai-photos/industry-retail.jpg', 'Retail AI for demand forecasting, recommendations, and customer intelligence'],
    'Logistics AI Control Tower': ['/assets/ai-photos/industry-logistics.jpg', 'Logistics AI control tower for ETA, routing, exception, and warehouse intelligence'],
    'HR and Recruitment Intelligence': ['/assets/ai-photos/industry-hr.jpg', 'HR and recruitment AI for candidate matching, screening, and workforce analytics'],
    'Government / Public Sector AI': ['/assets/ai-photos/industry-public-sector.jpg', 'Government and public sector AI for secure citizen service and document workflows'],
    'Government and Public Sector AI': ['/assets/ai-photos/industry-public-sector.jpg', 'Government and public sector AI for secure citizen service and document workflows']
  };

  document.querySelectorAll('#industries .cards').forEach((grid) => grid.classList.add('industry-cards'));
  document.querySelectorAll('#industries .card h3').forEach((heading) => {
    const title = heading.textContent.trim();
    const card = heading.closest('.card');
    const config = industryMap[title];
    if (!card || !config || card.querySelector('.industry-visual')) return;
    card.classList.add('industry-card');
    const visual = document.createElement('div');
    card.insertBefore(createImage(config[0], config[1], 900, 560, 'industry-visual'), card.firstChild);
  });

  const proofCards = document.querySelectorAll('#proof .card');
  if (proofCards[0] && !proofCards[0].querySelector('.card-visual')) {
    proofCards[0].classList.add('visual-card');
    proofCards[0].insertBefore(createImage('/assets/ai-photos/service-45-day-pilot.jpg', 'AI readiness assessment scorecard and pilot roadmap visual', 650, 366), proofCards[0].firstChild);
  }
  if (proofCards[1] && !proofCards[1].querySelector('.card-visual')) {
    proofCards[1].classList.add('visual-card');
    proofCards[1].insertBefore(createImage('/assets/ai-photos/service-secure-platform.jpg', 'Secure AI landing zone and governance architecture visual', 650, 366), proofCards[1].firstChild);
  }
};

const productionStylePatch = document.createElement('style');
productionStylePatch.textContent = `
  .contact-grid > * { min-width: 0; }
  .contact-link a { overflow-wrap: anywhere; }
`;
document.head.appendChild(productionStylePatch);

document.querySelectorAll('h3').forEach((heading) => {
  if (heading.textContent.trim() === 'Government and Public Sector AI') {
    heading.textContent = 'Government / Public Sector AI';
  }
});

ensurePremiumVisuals();

// F-047: Chat service handoff card (priced facts + /contact?service=) vs control (variant chat_handoff_f047_*).
const DS_CHAT_HANDOFF_F047_SESSION = 'dsChatHandoffArmF047';
const DS_CHAT_HANDOFF_DISMISS_F047 = 'dsChatHandoffDismissF047';
const dsChatHandoffArmF047 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_CHAT_HANDOFF_F047_SESSION);
    if (cached === 'handoff' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(6, 8), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'handoff' : 'control';
  try { window.sessionStorage.setItem(DS_CHAT_HANDOFF_F047_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsChatHandoffVariantTokenF047 = () => `chat_handoff_f047_${dsChatHandoffArmF047()}`;
const dsMarkChatHandoffVariantF047 = () => {
  const token = dsChatHandoffVariantTokenF047();
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bchat_handoff_f047_(handoff|control)\b/.test(v)) {
      const stripped = v.replace(/\bchat_handoff_f047\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  return token;
};
dsMarkChatHandoffVariantF047();

// F-068: Persistent in-widget priced-service quick paths (links to /contact?service=) vs control (variant chat_priced_paths_f068_*).
const DS_CHAT_PRICED_PATHS_F068_SESSION = 'dsChatPricedPathsArmF068';
const dsChatPricedPathsArmF068 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_CHAT_PRICED_PATHS_F068_SESSION);
    if (cached === 'paths' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(4, 6), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'paths' : 'control';
  try { window.sessionStorage.setItem(DS_CHAT_PRICED_PATHS_F068_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsChatPricedPathsVariantTokenF068 = () => `chat_priced_paths_f068_${dsChatPricedPathsArmF068()}`;
const dsMarkChatPricedPathsVariantF068 = () => {
  const token = dsChatPricedPathsVariantTokenF068();
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bchat_priced_paths_f068_(paths|control)\b/.test(v)) {
      const stripped = v.replace(/\bchat_priced_paths_f068\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  return token;
};
dsMarkChatPricedPathsVariantF068();

// F-071: Repeat-open priced-service handoff panel (after 2nd chat_open/session) vs control (variant chat_repeat_handoff_f071_*).
const DS_CHAT_REPEAT_HANDOFF_F071_SESSION = 'dsChatRepeatHandoffArmF071';
const DS_CHAT_REPEAT_HANDOFF_DISMISS_F071 = 'dsChatRepeatHandoffDismissF071';
const DS_CHAT_OPEN_COUNT_F071 = 'dsChatOpenCountF071';
const dsChatRepeatHandoffArmF071 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_CHAT_REPEAT_HANDOFF_F071_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_CHAT_REPEAT_HANDOFF_F071_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsChatRepeatHandoffVariantTokenF071 = () => `chat_repeat_handoff_f071_${dsChatRepeatHandoffArmF071()}`;
const dsMarkChatRepeatHandoffVariantF071 = () => {
  const token = dsChatRepeatHandoffVariantTokenF071();
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bchat_repeat_handoff_f071_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\bchat_repeat_handoff_f071\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  return token;
};
dsMarkChatRepeatHandoffVariantF071();

const initLeadAssistant = () => {
  if (document.querySelector('.ai-assistant-panel')) return;

  const quickPrompts = [
    ['Solution assessment', 'How does the DigiScience Solution Assessment work?'],
    ['Pricing', 'How should we budget for enterprise AI work?'],
    ['45-day pilot', 'What is included in the 45-day AI pilot?'],
    ['AI readiness', 'What does the AI Readiness Assessment cover?'],
    ['Governance', 'How do you handle responsible AI governance?'],
    ['Industries', 'Which industries do you support?'],
    ['Contact', 'I want to talk to DigiScience']
  ];

  const industryAnswers = {
    manufacturing: 'Manufacturing AI can focus on predictive maintenance, visual inspection, anomaly detection, quality intelligence, and production decision support. A good first pilot usually starts with one plant workflow and one measurable metric.',
    healthcare: 'Healthcare AI work should stay workflow-led and governance-heavy: clinical documentation support, patient operations, scheduling intelligence, knowledge assistants, and secure document workflows with human review.',
    legal: 'Legal document intelligence usually starts with contract ingestion, clause extraction, obligation tracking, legal search, review workflow, and an audit trail for every recommendation.',
    bfsi: 'For banking, financial services, and insurance, the strongest starting points are fraud intelligence, compliance response, KYC support, audit readiness, model risk controls, and risk intelligence.',
    retail: 'Retail AI opportunities include demand forecasting, recommendation systems, churn prevention, campaign intelligence, customer support productivity, and inventory decision support.',
    logistics: 'Logistics AI can support ETA prediction, route intelligence, warehouse visibility, exception management, and control-tower decision support.',
    hr: 'HR and recruitment intelligence can improve candidate matching, screening productivity, skills intelligence, interview support, and workforce analytics with bias and audit controls.',
    government: 'Public sector AI should be secure and explainable: citizen-service productivity, document processing, knowledge access, audit intelligence, and governed workflow automation.'
  };

  const localAnswer = (question) => {
    const text = question.toLowerCase();
    const link = (label, href) => `<a href="${href}">${label}</a>`;
    const asksPricing = /price|pricing|budget|cost|quote|fee/.test(text);
    const asksPilot = /45|pilot|proof|poc|prototype/.test(text);

    if (asksPricing && asksPilot) {
      return `The 45-day pilot is scoped after readiness and discovery because data access, integrations, security, users, and governance materially change delivery effort. The ${link('pilot framework', '/45-day-ai-pilot')} explains what is delivered, and the ${link('engagement models page', '/pricing')} explains the commercial approach.`;
    }

    if (asksPricing) {
      return `DigiScience has three fixed-price services: the Cloud & AI Cost Review (INR 24,999 / USD 499, 5 working days), the AI Readiness Report (INR 29,999 / USD 799, 7 working days) and the AI Workflow Pilot (from INR 74,999 / USD 1,800 plus INR 14,999 / USD 300 per month). Companies based in India are invoiced in INR and all others in USD. Eligible cost reviews carry a refund guarantee. See the ${link('pricing page', '/pricing')}.`;
    }

    if (asksPilot) {
      return `The 45-day pilot validates one AI workflow through scope, data feasibility, secure architecture, governance controls, a controlled working proof, user and quality measures, and a production scale decision. See ${link('45-Day AI Pilot', '/45-day-ai-pilot')}.`;
    }

    if (/solution assessment|defined problem|business problem|right path/.test(text)) {
      return `Bring one defined business or technology problem. DigiScience assesses workflow improvement, automation, AI, secure cloud, hybrid or on-premise deployment, platform modernization, or a combination, then delivers a recommendation and implementation brief. It is a bounded pre-implementation engagement, not full implementation or unlimited free consulting. See the ${link('Solution Assessment', '/solution-assessment')}.`;
    }

    if (/readiness|scorecard/.test(text)) {
      return `The AI Readiness Assessment identifies high-value use cases, data gaps, cloud/security gaps, governance requirements, and the right first pilot. It is the focused starting point when AI is already the likely path.`;
    }

    if (/govern|responsible|security|risk|hallucination|audit|approval|prompt|rbac|iam|private/.test(text)) {
      return `DigiScience positions governance as part of the build: responsible AI, prompt security, model governance, human approval, hallucination risk controls, audit trail, IAM/RBAC, private networking, monitoring, and cost governance.`;
    }

    if (/platform|cloud|azure|aws|gcp|bedrock|vertex|openai|foundry|sagemaker|kubernetes/.test(text)) {
      return `The platform approach can use Azure OpenAI, Azure AI Foundry, AWS Bedrock, SageMaker, Vertex AI, AKS/EKS/GKE, monitoring, security controls, and cost governance. Cloud is positioned as the secure foundation for measurable AI outcomes.`;
    }

    const matchedIndustry = Object.keys(industryAnswers).find((key) => text.includes(key));
    if (matchedIndustry) return `${industryAnswers[matchedIndustry]} Explore more on the ${link('industries page', '/industries')}.`;

    if (/industry|industries|sector|vertical/.test(text)) {
      return `DigiScience supports manufacturing, healthcare, legal, BFSI, retail, logistics, HR/recruitment, and government/public sector use cases. The site frames each as business problem -> AI outcome -> secure architecture -> governance controls -> measurable value.`;
    }

    if (/contact|call|email|talk|demo|meeting|lead|consult/.test(text)) {
      return 'Share your details below and DigiScience can follow up about the right assessment, pilot, or private quote.';
    }

    return `DigiScience Techsol helps business and technology leaders choose and deliver the right path for defined problems, including workflow improvement, automation, AI, secure cloud, hybrid deployment, and platform modernization. Ask me about the Solution Assessment, pricing, the 45-day pilot, AI readiness, governance, cloud platforms, or industries.`;
  };

  const toggle = document.createElement('button');
  toggle.className = 'ai-assistant-toggle';
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.innerHTML = '<span>AI</span><span>Ask DigiScience</span>';

  const panel = document.createElement('section');
  panel.className = 'ai-assistant-panel';
  panel.setAttribute('aria-label', 'DigiScience lead assistant');
  panel.innerHTML = `
    <div class="ai-assistant-header">
      <div>
        <strong>DigiScience AI assistant</strong>
        <span>Ask about services, pricing, pilots, governance, and industries.</span>
      </div>
      <button class="ai-assistant-close" type="button" aria-label="Close assistant">×</button>
    </div>
    <div class="ai-assistant-messages" aria-live="polite"></div>
    <div>
      <div class="ai-quick-actions"></div>
      <form class="ai-assistant-input">
        <input type="text" name="question" autocomplete="off" placeholder="Ask a question..." aria-label="Ask a question" />
        <button type="submit">Send</button>
      </form>
    </div>
  `;

  document.body.append(toggle, panel);

  const messages = panel.querySelector('.ai-assistant-messages');
  const quickActions = panel.querySelector('.ai-quick-actions');
  const inputForm = panel.querySelector('.ai-assistant-input');
  const questionInput = inputForm.querySelector('input');
  const closeButton = panel.querySelector('.ai-assistant-close');
  const transcript = [];
  const chatHandoffArmF047 = dsChatHandoffArmF047();
  const chatPricedPathsArmF068 = dsChatPricedPathsArmF068();
  const chatRepeatHandoffArmF071 = dsChatRepeatHandoffArmF071();

  const dsChatHandoffDismissedF047 = () => {
    try { return sessionStorage.getItem(DS_CHAT_HANDOFF_DISMISS_F047) === '1'; } catch { return false; }
  };
  const mountChatPricedPathsF068 = () => {
    if (chatPricedPathsArmF068 !== 'paths' || panel.querySelector('.ai-chat-priced-paths-f068')) return;
    const host = panel.querySelector('.ai-assistant-input')?.parentElement;
    if (!host) return;
    panel.classList.add('has-priced-paths-f068');
    const row = document.createElement('div');
    row.className = 'ai-chat-priced-paths-f068';
    row.setAttribute('role', 'navigation');
    row.setAttribute('aria-label', 'Fixed-price service enquiry links');
    row.innerHTML = `
      <p class="ai-chat-priced-paths-lead">Three fixed-price offers—open the short form when ready (no auto-submit).</p>
      <div class="ai-chat-priced-paths-links">
        <a href="/contact?service=cost-review#lead-form" data-ds-chat-path-service="cost-review">Cost review · ₹24,999 / $499</a>
        <a href="/contact?service=ai-readiness-report#lead-form" data-ds-chat-path-service="ai-readiness-report">Readiness report · ₹29,999 / $799</a>
        <a href="/contact?service=ai-workflow-pilot#lead-form" data-ds-chat-path-service="ai-workflow-pilot">Workflow pilot · from ₹74,999 / $1,800</a>
      </div>
    `;
    row.querySelectorAll('a[data-ds-chat-path-service]').forEach((link) => {
      link.addEventListener('click', () => {
        const service = link.getAttribute('data-ds-chat-path-service') || '';
        trackEvent('chat_service_link_click', {
          service,
          page_path: window.location.pathname,
          variant: dsChatPricedPathsVariantTokenF068()
        });
      });
    });
    host.insertBefore(row, quickActions);
  };

  const dsChatRepeatHandoffDismissedF071 = () => {
    try { return sessionStorage.getItem(DS_CHAT_REPEAT_HANDOFF_DISMISS_F071) === '1'; } catch { return false; }
  };
  const dsBumpChatOpenCountF071 = () => {
    try {
      const n = parseInt(sessionStorage.getItem(DS_CHAT_OPEN_COUNT_F071) || '0', 10) + 1;
      sessionStorage.setItem(DS_CHAT_OPEN_COUNT_F071, String(n));
      return n;
    } catch {
      return 1;
    }
  };
  const mountChatRepeatHandoffF071 = (openCount) => {
    if (
      chatRepeatHandoffArmF071 !== 'show' ||
      openCount < 2 ||
      dsChatRepeatHandoffDismissedF071() ||
      panel.querySelector('.ai-chat-repeat-handoff-f071') ||
      panel.querySelector('.ai-chat-handoff-f047')
    ) {
      return;
    }
    panel.classList.add('has-repeat-handoff-f071');
    const block = document.createElement('div');
    block.className = 'ai-chat-repeat-handoff-f071';
    block.setAttribute('role', 'region');
    block.setAttribute('aria-label', 'Pick a fixed-price enquiry');
    block.innerHTML = `
      <p class="ai-chat-repeat-handoff-lead">Welcome back—choose a fixed-price offer to open the short form (no auto-submit).</p>
      <div class="ai-chat-repeat-handoff-links">
        <a href="/contact?service=cost-review#lead-form" data-ds-chat-repeat-service="cost-review">Cloud &amp; AI Cost Review · ₹24,999 / $499</a>
        <a href="/contact?service=ai-readiness-report#lead-form" data-ds-chat-repeat-service="ai-readiness-report">AI Readiness Report · ₹29,999 / $799</a>
        <a href="/contact?service=ai-workflow-pilot#lead-form" data-ds-chat-repeat-service="ai-workflow-pilot">AI Workflow Pilot · from ₹74,999 / $1,800</a>
      </div>
      <button type="button" class="ai-chat-repeat-handoff-dismiss">Not now</button>
    `;
    block.querySelector('.ai-chat-repeat-handoff-dismiss').addEventListener('click', () => {
      try { sessionStorage.setItem(DS_CHAT_REPEAT_HANDOFF_DISMISS_F071, '1'); } catch { /* ignore */ }
      block.remove();
      panel.classList.remove('has-repeat-handoff-f071');
    });
    block.querySelectorAll('a[data-ds-chat-repeat-service]').forEach((link) => {
      link.addEventListener('click', () => {
        const service = link.getAttribute('data-ds-chat-repeat-service') || '';
        trackEvent('chat_service_link_click', {
          service,
          page_path: window.location.pathname,
          variant: dsChatRepeatHandoffVariantTokenF071(),
          handoff: 'repeat_open'
        });
      });
    });
    messages.parentElement.insertBefore(block, messages);
  };

  const mountChatServiceHandoffF047 = () => {
    if (chatPricedPathsArmF068 === 'paths' || chatHandoffArmF047 !== 'handoff' || dsChatHandoffDismissedF047() || panel.querySelector('.ai-chat-handoff-f047')) return;
    panel.classList.add('has-handoff-f047');
    const block = document.createElement('div');
    block.className = 'ai-chat-handoff-f047';
    block.setAttribute('role', 'region');
    block.setAttribute('aria-label', 'Fixed-price services');
    block.innerHTML = `
      <p class="ai-chat-handoff-lead">Fixed-price services (INR for India-based companies, USD otherwise). Open the short enquiry form when you are ready—we never auto-submit.</p>
      <ul class="ai-chat-handoff-list">
        <li><strong>Cloud &amp; AI Cost Review</strong><span class="ai-chat-handoff-meta">₹24,999 / $499 · 5 working days</span>
          <a href="/contact?service=cost-review#lead-form" data-ds-chat-handoff-service="cost-review">Start enquiry</a></li>
        <li><strong>AI Readiness Report</strong><span class="ai-chat-handoff-meta">₹29,999 / $799 · 7 working days</span>
          <a href="/contact?service=ai-readiness-report#lead-form" data-ds-chat-handoff-service="ai-readiness-report">Start enquiry</a></li>
        <li><strong>AI Workflow Pilot</strong><span class="ai-chat-handoff-meta">From ₹74,999 / $1,800 plus ₹14,999 / $300 per month</span>
          <a href="/contact?service=ai-workflow-pilot#lead-form" data-ds-chat-handoff-service="ai-workflow-pilot">Start enquiry</a></li>
      </ul>
      <button type="button" class="ai-chat-handoff-dismiss">Not now</button>
    `;
    block.querySelector('.ai-chat-handoff-dismiss').addEventListener('click', () => {
      try { sessionStorage.setItem(DS_CHAT_HANDOFF_DISMISS_F047, '1'); } catch { /* ignore */ }
      block.remove();
      panel.classList.remove('has-handoff-f047');
    });
    block.querySelectorAll('a[data-ds-chat-handoff-service]').forEach((link) => {
      link.addEventListener('click', () => {
        const service = link.getAttribute('data-ds-chat-handoff-service') || '';
        trackEvent('chat_service_handoff_click', {
          service,
          page_path: window.location.pathname,
          variant: dsChatHandoffVariantTokenF047()
        });
      });
    });
    messages.parentElement.insertBefore(block, messages);
  };

  const scrollMessages = () => {
    messages.scrollTop = messages.scrollHeight;
  };

  const addMessage = (content, type = 'bot', html = false) => {
    const message = document.createElement('div');
    message.className = `ai-msg ${type === 'user' ? 'ai-msg-user' : ''}`.trim();
    if (html) {
      message.innerHTML = content;
    } else if (type !== 'user') {
      // Bot copy: linkify known free-tool paths, Cal.com and DigiScience WhatsApp only.
      const esc = String(content).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      message.innerHTML = esc.replace(
        /(https:\/\/(?:cal\.com\/digiscience|wa\.me\/918448160510)[^\s)]*|\/(?:cloud-waste-triage|get-finops-comparison-onepager|get-cloud-cost-checklist-onepager)\b)/g,
        (m) => `<a href="${m}" target="_blank" rel="noopener">${m.replace(/^https:\/\//, '')}</a>`
      ).replace(/\n/g, '<br>');
    } else {
      message.textContent = content;
    }
    messages.appendChild(message);
    scrollMessages();
    return message;
  };

  const addLeadForm = () => {
    if (panel.querySelector('.ai-lead-form')) return;
    const wrapper = addMessage('', 'bot');
    const form = document.createElement('form');
    form.className = 'ai-lead-form';
    form.innerHTML = `
      <input name="name" required placeholder="Name" autocomplete="name" />
      <input name="email" required type="email" placeholder="Work email" autocomplete="email" />
      <input name="company" placeholder="Company" autocomplete="organization" />
      <textarea name="message" rows="3" required placeholder="What outcome or use case should we discuss?"></textarea>
      <label class="checkbox-line compact"><input type="checkbox" name="consent" required /> <span>I agree to be contacted by DigiScience Techsol. <a href="/privacy">Privacy notice</a>.</span></label>
      <button type="submit">Send enquiry</button>
    `;
    wrapper.appendChild(form);
    scrollMessages();

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const assistantFail = dsValidateLeadForm(form, 'assistant_lead_form');
      if (!assistantFail.ok || !form.reportValidity()) {
        trackEvent('form_validation_error', {
          form_name: 'assistant_lead_form',
          failure_reason: assistantFail.failure_reason || 'required_fields',
          error_field: assistantFail.error_field || ''
        });
        return;
      }
      const leadEndpointUrl = appConfig.leadEndpointUrl || '/api/lead';
      const payload = {
        formType: 'assistant',
        sourcePage: window.location.pathname,
        fullName: form.name.value.trim(),
        businessEmail: form.email.value.trim(),
        name: form.name.value.trim(),
        email: form.email.value.trim(),
        company: form.company.value.trim(),
        aiInterestArea: 'Website AI assistant',
        service: 'Website AI assistant',
        businessProblem: form.message.value.trim(),
        message: form.message.value.trim(),
        page: window.location.pathname,
        landingPage: visitorAttribution.landingPage,
        referrer: visitorAttribution.referrer,
        utmSource: visitorAttribution.utmSource,
        utmMedium: visitorAttribution.utmMedium,
        utmCampaign: visitorAttribution.utmCampaign,
        utmTerm: visitorAttribution.utmTerm,
        utmContent: visitorAttribution.utmContent,
        gclid: visitorAttribution.gclid,
        msclkid: visitorAttribution.msclkid,
        liFatId: visitorAttribution.liFatId,
        clientProof: getClientProof(),
        consent: Boolean(form.consent && form.consent.checked),
        transcript: transcript.join(' | '),
        submittedAt: new Date().toISOString()
      };

      try {
        form.querySelector('button').disabled = true;
        trackEvent('lead_submit_attempt', {
          form_name: 'assistant_lead_form',
          service: 'Website AI assistant'
        });
        const response = await fetch(leadEndpointUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok || result.delivery?.accepted !== true) {
          trackEvent('lead_submit_error', {
            form_name: 'assistant_lead_form',
            failure_stage: 'request',
            http_status: response.status
          });
          addMessage('I could not submit this right now. Please use the main contact form or try again shortly.');
          return;
        }
        addMessage('Thanks. Your enquiry has been captured. DigiScience will review the requirement and follow up.');
        form.reset();
        trackEvent('lead_submit_success', {
          form_name: 'assistant_lead_form',
          service: 'Website AI assistant'
        });
        trackEvent('generate_lead', {
          form_name: 'assistant_lead_form',
          service: 'Website AI assistant'
        });
      } catch (error) {
        console.error(error);
        trackEvent('lead_submit_error', {
          form_name: 'assistant_lead_form',
          failure_stage: 'network'
        });
        addMessage('I could not submit this right now. Please use the main contact form or try again shortly.');
      } finally {
        form.querySelector('button').disabled = false;
      }
    });
  };

  const history = [];
  let userTurns = 0;
  const EMAIL_STORAGE_KEY = 'dsChatEmailCaptured';
  const EMAIL_DONE_KEY = 'dsEmailCaptureDone';
  const PROFILE_KEY = 'dsChatProfileV1';
  const enrichHint = () => {
    try {
      const e = JSON.parse(window.localStorage.getItem('dsVisitorEnrichment') || '{}');
      const company = (e.geo && e.geo.companyCandidate) || '';
      const domain = (e.geo && e.geo.domainGuess) || (e.enrichment && e.enrichment.domainGuess) || '';
      return { company, domain };
    } catch { return { company: '', domain: '' }; }
  };
  const NAME_ASK = 'Happy to help — what name should DigiScience use when we follow up?';
  const CONTACT_ASK = (() => {
    const { company, domain } = enrichHint();
    if (company && domain) {
      return `If you are with ${company}, WhatsApp or your work email (often @${domain}) is enough for a one-page next-step note — sharing it here consents to follow-up under our Privacy Notice.`;
    }
    if (company) {
      return `If this visit is from ${company}, reply with WhatsApp or work email for a one-page next-step note (consent under our Privacy Notice).`;
    }
    return 'Free first: try the 2-minute cloud waste triage at /cloud-waste-triage (result before any ask), or unlock the FinOps comparison PDF at /get-finops-comparison-onepager. WhatsApp is usually fastest in India — reply with your WhatsApp number or work email and I will send the matching 1-page checklist (sharing it here consents to follow-up under our Privacy Notice).';
  })();
  const EMAIL_ASK = 'Free tools first: the 2-minute cloud waste triage at /cloud-waste-triage, and the FinOps vs cost-tools PDF at /get-finops-comparison-onepager. Want either sent to you? Reply with your name and WhatsApp (fastest, https://wa.me/918448160510) or work email (consent under our Privacy Notice) — or book 30 mins at https://cal.com/digiscience/30-min-free-cloud-assessment';
  const EMAIL_REMIND = 'Still useful: run the free waste triage at /cloud-waste-triage, or WhatsApp us at https://wa.me/918448160510 to get the comparison PDF (/get-finops-comparison-onepager). No billing files needed. You can also book directly on Cal.com.';
  const extractChatEmail = (value) => {
    const match = String(value || '').match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
    return match ? match[0].replace(/[.,;:!?)]+$/, '').trim() : '';
  };
  const extractChatPhone = (value) => {
    const m = String(value || '').match(/(?:\+\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{5,10}/);
    const digits = m ? m[0].replace(/\D/g, '') : '';
    return digits.length >= 10 && digits.length <= 15 ? m[0].trim() : '';
  };
  const extractChatName = (value) => {
    const raw = String(value || '').trim();
    if (!raw || extractChatEmail(raw) || extractChatPhone(raw)) return '';
    if (/^(hi|hello|hey|thanks|thank you|ok|okay|yes|no|sure)\b/i.test(raw)) return '';
    const m = raw.match(/^(?:i(?:'m| am)|my name is|this is)\s+([A-Za-z][A-Za-z .'-]{1,60})$/i)
      || raw.match(/^([A-Za-z][A-Za-z .'-]{1,40})$/);
    if (!m) return '';
    const name = m[1].trim().replace(/\s+/g, ' ');
    if (name.split(' ').length > 4 || name.length < 2) return '';
    return name.slice(0, 80);
  };
  let emailAsked = false;
  let emailCaptured = false;
  let emailReminded = false;
  let nameAsked = false;
  let contactAsked = false;
  let profile = { name: '', email: '', phone: '' };
  try {
    emailCaptured = Boolean(window.localStorage.getItem(EMAIL_STORAGE_KEY) || window.localStorage.getItem(EMAIL_DONE_KEY) === '1');
    emailAsked = emailCaptured;
    emailReminded = emailCaptured;
    profile = { ...profile, ...JSON.parse(window.localStorage.getItem(PROFILE_KEY) || '{}') };
    if (profile.name) nameAsked = true;
    if (profile.email || profile.phone) { emailCaptured = true; contactAsked = true; }
  } catch { /* private browsing */ }

  const persistChatProfile = async (rawQuestion, { name = '', email = '', phone = '' } = {}) => {
    profile = {
      name: name || profile.name || '',
      email: email || profile.email || '',
      phone: phone || profile.phone || ''
    };
    stitchVisitorIdentity({ name: profile.name, email: profile.email, phone: profile.phone });
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      if (profile.email || profile.phone) {
        window.localStorage.setItem(EMAIL_STORAGE_KEY, profile.email || profile.phone);
        window.localStorage.setItem(EMAIL_DONE_KEY, '1');
      }
      sessionStorage.setItem('ds_chat_turns', String(userTurns));
    } catch { /* ignore */ }
    if (typeof window.dsIdentifyBeacon === 'function') {
      window.dsIdentifyBeacon({
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        contact_source: 'progressive_chat',
        chatTurns: userTurns
      });
    }
    if (!(profile.email || profile.phone)) return true;
    emailCaptured = true;
    const localHandle = profile.name || (profile.email ? profile.email.split('@')[0] : '') || 'Website visitor';
    const leadEndpointUrl = appConfig.leadEndpointUrl || '/api/lead';
    const payload = {
      formType: 'assistant_email',
      sourcePage: window.location.pathname,
      fullName: localHandle.slice(0, 80),
      businessEmail: profile.email,
      phone: profile.phone,
      visitorId: dsVisitorId,
      name: localHandle.slice(0, 80),
      email: profile.email,
      aiInterestArea: 'Website AI assistant',
      service: 'Website AI assistant',
      businessProblem: `Chat progressive profile: ${rawQuestion.slice(0, 300)}`,
      message: `Chat progressive profile on ${window.location.pathname}`,
      consent: true,
      landingPage: visitorAttribution.landingPage,
      referrer: visitorAttribution.referrer,
      utmSource: visitorAttribution.utmSource,
      utmMedium: visitorAttribution.utmMedium,
      utmCampaign: visitorAttribution.utmCampaign,
      utmTerm: visitorAttribution.utmTerm,
      utmContent: visitorAttribution.utmContent,
      gclid: visitorAttribution.gclid,
      msclkid: visitorAttribution.msclkid,
      liFatId: visitorAttribution.liFatId,
      clientProof: { interacted: true, dwellMs: Math.max(2500, Date.now() - pageLoadedAt) },
      transcript: transcript.slice(-6).join(' | ') || `Visitor shared contact in chat`,
      submittedAt: new Date().toISOString()
    };
    trackEvent('lead_submit_attempt', { form_name: 'assistant_email_capture', service: 'Website AI assistant' });
    try {
      const response = await fetch(leadEndpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.ok && result.delivery?.accepted === true) {
        trackEvent('lead_submit_success', { form_name: 'assistant_email_capture', service: 'Website AI assistant' });
        trackEvent('generate_lead', { form_name: 'assistant_email_capture', service: 'Website AI assistant' });
        return true;
      }
      trackEvent('lead_submit_error', { form_name: 'assistant_email_capture', failure_stage: 'request', http_status: response.status });
    } catch {
      trackEvent('lead_submit_error', { form_name: 'assistant_email_capture', failure_stage: 'network' });
    }
    return false;
  };

  const answerQuestion = async (question) => {
    userTurns += 1;
    try { sessionStorage.setItem('ds_chat_turns', String(userTurns)); } catch { /* ignore */ }
    transcript.push(`Visitor: ${question}`);
    addMessage(question, 'user');

    const detectedEmail = extractChatEmail(question);
    const detectedPhone = extractChatPhone(question);
    const detectedName = extractChatName(question);
    if (detectedName && !profile.name) {
      await persistChatProfile(question, { name: detectedName });
      nameAsked = true;
      if (!(detectedEmail || detectedPhone) && !emailCaptured) {
        contactAsked = true;
        emailAsked = true;
        const ask = `Thanks, ${detectedName}. ${CONTACT_ASK}`;
        transcript.push(`Assistant: ${ask}`);
        addMessage(ask, 'bot');
        return;
      }
    }
    if ((detectedEmail || detectedPhone) && !emailCaptured) {
      emailAsked = true;
      contactAsked = true;
      const savedOk = await persistChatProfile(question, {
        name: detectedName || profile.name,
        email: detectedEmail,
        phone: detectedPhone
      });
      const confirmMsg = savedOk
        ? `Thanks — your contact details are recorded securely. ${DS_TRUST_TIMING} You can also pick a 30-minute time at cal.com/digiscience/30-min-free-cloud-assessment.`
        : 'Thanks — please also confirm via the short enquiry form below or email subscription@digisciencetechsol.com so nothing is missed.';
      transcript.push(`Assistant: ${confirmMsg}`);
      addMessage(confirmMsg, 'bot');
      if (!savedOk) addLeadForm();
      const remainder = question.replace(detectedEmail || '', '').replace(detectedPhone || '', '').trim();
      if (remainder.length < 6) return;
    }

    if (/contact|call|email|talk|demo|meeting|lead|consult/.test(question.toLowerCase()) && !detectedEmail && !detectedPhone) {
      const reply = localAnswer(question);
      transcript.push(`Assistant: ${reply}`);
      addMessage(reply, 'bot', true);
      if (!profile.name && !nameAsked) {
        nameAsked = true;
        addMessage(NAME_ASK, 'bot');
      } else if (!emailCaptured) {
        addLeadForm();
      }
      return;
    }

    const appendEmailPrompt = (baseText) => {
      if (!nameAsked && !profile.name && !emailCaptured && userTurns === 1) {
        nameAsked = true;
        emailAsked = true;
        trackEvent('form_start', { form_name: 'assistant_email_capture', service: 'Website AI assistant' });
        return `${baseText}\n\n${NAME_ASK}`;
      }
      if (profile.name && !emailCaptured && !contactAsked && userTurns >= 2) {
        contactAsked = true;
        emailAsked = true;
        return `${baseText}\n\n${CONTACT_ASK}`;
      }
      if (!emailAsked && !emailCaptured && userTurns === 1) {
        emailAsked = true;
        trackEvent('form_start', { form_name: 'assistant_email_capture', service: 'Website AI assistant' });
        return `${baseText}\n\n${EMAIL_ASK}`;
      }
      if (emailAsked && !emailCaptured && !emailReminded && userTurns >= 3) {
        emailReminded = true;
        return `${baseText}\n\n${EMAIL_REMIND}`;
      }
      return baseText;
    };

    if (appConfig.assistantEndpointUrl) {
      try {
        const thinking = addMessage('Thinking through the DigiScience knowledge base...');
        const response = await fetch(appConfig.assistantEndpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question,
            page: window.location.pathname,
            transcript: transcript.slice(-8),
            source: 'website-assistant'
          })
        });
        thinking.remove();
        if (response.ok) {
          const data = await response.json();
          const answer = appendEmailPrompt(data.answer || localAnswer(question));
          transcript.push(`Assistant: ${answer}`);
          addMessage(answer);
          if (data.captureLead && !emailCaptured) addLeadForm();
          return;
        }
      } catch (error) {
        console.warn('Assistant endpoint unavailable, using website knowledge base.', error);
      }
    }

    const answer = localAnswer(question);
    transcript.push(`Assistant: ${answer.replace(/<[^>]+>/g, '')}`);
    addMessage(answer, 'bot', true);
    if (!emailAsked && !emailCaptured && userTurns === 1) {
      emailAsked = true;
      trackEvent('form_start', { form_name: 'assistant_email_capture', service: 'Website AI assistant' });
      addMessage(EMAIL_ASK, 'bot');
    } else if (emailAsked && !emailCaptured && !emailReminded && userTurns >= 3) {
      emailReminded = true;
      addMessage(EMAIL_REMIND, 'bot');
    }
  };

  quickPrompts.forEach(([label, prompt]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => answerQuestion(prompt));
    quickActions.appendChild(button);
  });

  inputForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const question = questionInput.value.trim();
    if (!question) return;
    questionInput.value = '';
    answerQuestion(question);
  });

  const setOpen = (open, source = 'launcher') => {
    panel.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      const openCountF071 = dsBumpChatOpenCountF071();
      trackEvent('chat_open', {
        source,
        page_path: window.location.pathname,
        open_count: openCountF071,
        variant: `${dsChatHandoffVariantTokenF047()} ${dsChatPricedPathsVariantTokenF068()} ${dsChatRepeatHandoffVariantTokenF071()}`.trim()
      });
      mountChatPricedPathsF068();
      mountChatServiceHandoffF047();
      mountChatRepeatHandoffF071(openCountF071);
      window.setTimeout(() => questionInput.focus(), 120);
    }
  };

  toggle.addEventListener('click', () => setOpen(!panel.classList.contains('open'), 'launcher'));
  closeButton.addEventListener('click', () => setOpen(false, 'close'));

  // Behavioral progressive capture: open chat after dwell or deep scroll (once/session).
  const CHAT_BEHAVIOR_KEY = 'dsChatBehaviorOpened';
  const chatBehaviorDone = () => {
    try { return sessionStorage.getItem(CHAT_BEHAVIOR_KEY) === '1'; } catch { return false; }
  };
  const markChatBehavior = () => {
    try { sessionStorage.setItem(CHAT_BEHAVIOR_KEY, '1'); } catch { /* ignore */ }
  };
  const tryBehaviorOpen = (reason) => {
    if (chatBehaviorDone() || panel.classList.contains('open')) return;
    if (document.querySelector('.ds-email-capture.is-open, .ds-scroll-nudge.is-open')) return;
    try {
      if (window.localStorage.getItem('dsEmailCaptureDone') === '1') return;
      if (window.localStorage.getItem(EMAIL_STORAGE_KEY)) return;
    } catch { /* ignore */ }
    markChatBehavior();
    setOpen(true, reason);
    if (!emailCaptured && !nameAsked) {
      nameAsked = true;
      emailAsked = true;
      addMessage(NAME_ASK, 'bot');
    }
  };
  window.setTimeout(() => tryBehaviorOpen('dwell_40s'), 40000);
  window.addEventListener('scroll', () => {
    if (chatBehaviorDone()) return;
    const doc = document.documentElement;
    const ratio = (window.scrollY || doc.scrollTop || 0) / Math.max(doc.scrollHeight - window.innerHeight, 1);
    // FinOps pages use the scroll nudge at 40%; the chat yields on scroll and still opens on dwell/exit.
    const fctx = dsFinopsContext();
    if (fctx && !fctx.noNudge) return;
    if (ratio >= 0.5) tryBehaviorOpen('scroll_50');
  }, { passive: true });
  document.addEventListener('mouseout', (ev) => {
    if (chatBehaviorDone()) return;
    if (Date.now() - pageLoadedAt < 35000) return;
    if (ev.clientY > 12 || ev.relatedTarget) return;
    tryBehaviorOpen('exit_intent_chat');
  });

  addMessage('Hello. I can help with the DigiScience Solution Assessment, FinOps and cloud cost, pricing guidance, AI readiness, governance, industry use cases, and the 45-day pilot. Free tool: the 2-minute cloud waste triage at /cloud-waste-triage. WhatsApp (https://wa.me/918448160510) or work email works best if you want a follow-up note.', 'bot');
};

if (window.matchMedia('(max-width: 820px)').matches) {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => initLeadAssistant(), { timeout: 2400 });
  } else {
    window.setTimeout(initLeadAssistant, 1200);
  }
} else {
  initLeadAssistant();
}

if (menuToggle && navLinks) {
  menuToggle.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
  });

  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  },
  { threshold: 0.12 }
) : null;

document.querySelectorAll('.reveal').forEach((element) => observer?.observe(element));

document.querySelectorAll('.faq-item').forEach((item) => {
  const button = item.querySelector('.faq-question');
  const indicator = button ? button.querySelector('span') : null;
  if (!button) return;

  const syncFaqState = () => {
    const open = item.classList.contains('open');
    button.setAttribute('aria-expanded', String(open));
    if (indicator) indicator.textContent = open ? '−' : '+';
  };

  syncFaqState();

  button.addEventListener('click', () => {
    item.classList.toggle('open');
    syncFaqState();
  });
});

document.querySelectorAll('[data-service]').forEach((link) => {
  link.addEventListener('click', () => {
    const service = link.getAttribute('data-service');
    if (serviceSelect && service) {
      serviceSelect.value = service;
    }
  });
});

if (contactForm && formNote) {
  const formType = window.location.pathname.includes('ai-readiness-intake') ? 'ai_readiness_intake' : 'contact';
  const formName = formType === 'ai_readiness_intake' ? 'ai_readiness_intake_form' : 'contact_form';
  let formStarted = false;
  let submissionInFlight = false;
  contactForm.addEventListener('invalid', (event) => {
    const field = event.target;
    if (field && field.form === contactForm) {
      const check = dsCheckLeadField(field);
      if (!check.ok) dsShowInlineFieldError(field, check.message);
    }
    trackEvent('form_validation_error', { form_name: formName, failure_reason: 'native_validation', error_field: field?.name || '' });
  }, true);

  contactForm.addEventListener('focusin', () => {
    if (formStarted) return;
    formStarted = true;
    trackEvent('form_start', {
      form_name: formName,
      service: serviceSelect ? serviceSelect.value : ''
    });
  });

  const showFormNote = (message, kind = 'info') => {
    formNote.textContent = message;
    formNote.classList.remove('is-success', 'is-info');
    formNote.classList.add(kind === 'success' ? 'is-success' : 'is-info', 'show');
  };

  const setSubmitting = (submitting) => {
    if (!submitButton) return;
    submitButton.disabled = submitting;
    submitButton.textContent = submitting ? 'Submitting...' : (submitButton.dataset.defaultText || 'Submit Enquiry');
  };

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submissionInFlight) return;

    const inlineFail = dsValidateLeadForm(contactForm, formName);
    if (!inlineFail.ok) {
      trackEvent('form_validation_error', {
        form_name: formName,
        failure_reason: inlineFail.failure_reason,
        error_field: inlineFail.error_field || ''
      });
      showFormNote(inlineFail.message);
      return;
    }
    if (!contactForm.reportValidity()) {
      trackEvent('form_validation_error', { form_name: formName, failure_reason: 'required_fields' });
      showFormNote('Check the highlighted fields, then submit your enquiry again.');
      return;
    }

    const getField = (name) => contactForm.elements[name] ? String(contactForm.elements[name].value || '').trim() : '';
    if (submitButton && !submitButton.dataset.defaultText) {
      submitButton.dataset.defaultText = submitButton.textContent;
    }

    const composedMessage = [
      getField('message'),
      getField('businessProblem') ? `Business problem: ${getField('businessProblem')}` : '',
      getField('desiredOutcome') ? `Desired outcome: ${getField('desiredOutcome')}` : '',
      getField('businessContext') ? `Business context: ${getField('businessContext')}` : '',
      getField('workflowPain') ? `Workflow pain: ${getField('workflowPain')}` : '',
      getField('useCaseCandidate') ? `AI use case candidate: ${getField('useCaseCandidate')}` : '',
      getField('dataAvailability') ? `Data availability: ${getField('dataAvailability')}` : '',
      getField('successMetrics') ? `Success metrics: ${getField('successMetrics')}` : ''
    ].filter(Boolean).join('\n\n');

    const payload = {
      sourcePage: window.location.pathname,
      serviceId: Object.hasOwn(serviceOptions, serviceQueryKey) ? serviceQueryKey : '',
      formType,
      fullName: getField('name'),
      businessEmail: getField('email'),
      phone: getField('phone'),
      company: getField('company'),
      websiteOrLinkedIn: getField('profileUrl'),
      role: getField('role') || getField('industryRole'),
      industry: getField('industry'),
      cloudPlatform: getField('cloud'),
      aiInterestArea: getField('service') || (formType === 'ai_readiness_intake' ? 'AI Readiness Intake' : ''),
      businessProblem: getField('businessProblem') || composedMessage,
      desiredOutcome: getField('desiredOutcome'),
      timeline: getField('timeline'),
      budgetRange: getField('budget'),
      consent: Boolean(contactForm.elements.consent && contactForm.elements.consent.checked),
      nurtureOptIn: Boolean(contactForm.elements.nurtureOptIn && contactForm.elements.nurtureOptIn.checked),
      intentPages: dsIntentPagesList(),
      businessContext: getField('businessContext'),
      workflowPain: getField('workflowPain'),
      useCaseCandidate: getField('useCaseCandidate'),
      dataAvailability: getField('dataAvailability'),
      currentSystems: getField('currentSystems'),
      governanceRequirements: getField('governanceRequirements'),
      complianceConstraints: getField('complianceConstraints'),
      successMetrics: getField('successMetrics'),
      stakeholders: getField('stakeholders'),
      website: getField('website'),
      'cf-turnstile-response': getField('cf-turnstile-response'),
      name: getField('name'),
      email: getField('email'),
      service: getField('service') || (formType === 'ai_readiness_intake' ? 'AI Readiness Intake' : ''),
      message: composedMessage,
      page: window.location.pathname,
      landingPage: visitorAttribution.landingPage,
      referrer: visitorAttribution.referrer,
      utmSource: visitorAttribution.utmSource,
      utmMedium: visitorAttribution.utmMedium,
      utmCampaign: visitorAttribution.utmCampaign,
      utmTerm: visitorAttribution.utmTerm,
      utmContent: visitorAttribution.utmContent,
      gclid: visitorAttribution.gclid,
      msclkid: visitorAttribution.msclkid,
      liFatId: visitorAttribution.liFatId,
      clientProof: getClientProof(),
      submittedAt: new Date().toISOString()
    };

    if (!payload.fullName || !payload.businessEmail || !payload.businessProblem) {
      const vf = dsValidateLeadForm(contactForm, formName);
      trackEvent('form_validation_error', {
        form_name: formName,
        failure_reason: 'missing_identity_or_problem',
        error_field: vf.error_field || ''
      });
      showFormNote(vf.message || 'Enter your name, work email, and need in one line before submitting.');
      return;
    }

    if (!isValidEmail(payload.businessEmail)) {
      dsShowInlineFieldError(contactForm.elements.email, DS_INVALID_EMAIL_MSG);
      trackEvent('form_validation_error', { form_name: formName, failure_reason: 'invalid_email', error_field: 'email' });
      showFormNote(DS_INVALID_EMAIL_MSG);
      contactForm.elements.email.focus();
      return;
    }

    if (!payload.consent) {
      dsShowConsentError(contactForm);
      trackEvent('form_validation_error', { form_name: formName, failure_reason: 'missing_consent', error_field: 'consent' });
      showFormNote(DS_CONSENT_MSG);
      return;
    }

    if (typeof window.dsEnsureTurnstileToken === 'function') {
      try { await window.dsEnsureTurnstileToken(contactForm); } catch { /* human proof may still pass */ }
      payload['cf-turnstile-response'] = getField('cf-turnstile-response');
    }

    const leadEndpointUrl = appConfig.leadEndpointUrl || '/api/lead';

    // Resilient fallback: preserve buyer text and offer immediate direct email or calendar booking if API is unreachable.
    const showFallback = (detail = 'The enquiry service is temporarily unavailable.') => {
      if (!formNote) return;
      const subject = encodeURIComponent(`DigiScience Enquiry: ${payload.aiInterestArea || 'Solution Assessment'}`);
      const body = encodeURIComponent(`Name: ${payload.fullName}\nCompany: ${payload.company || ''}\n\nRequirement:\n${payload.businessProblem}`);
      formNote.textContent = `${detail} Your details remain in this form. You can retry now, `;
      const mailLink = document.createElement('a');
      mailLink.href = `mailto:subscription@digisciencetechsol.com?subject=${subject}&body=${body}`;
      mailLink.dataset.fallbackContact = 'email';
      mailLink.textContent = 'email subscription@digisciencetechsol.com directly';
      const sep = document.createTextNode(', or ');
      const calLink = document.createElement('a');
      calLink.href = 'https://cal.com/digiscience/30-min-free-cloud-assessment';
      calLink.target = '_blank';
      calLink.rel = 'noopener';
      calLink.dataset.fallbackContact = 'calendar';
      calLink.textContent = 'book a 30-min call';
      formNote.append(mailLink, sep, calLink, document.createTextNode('.'));
      formNote.classList.remove('is-success', 'is-info');
      formNote.classList.add('is-info', 'show');
    };

    try {
      submissionInFlight = true;
      setSubmitting(true);
      showFormNote('Submitting your enquiry securely. Please wait...');
      trackEvent('lead_submit_attempt', {
        form_name: formName,
        service: payload.aiInterestArea || 'Website enquiry'
      });

      const response = await fetch(leadEndpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok || result.delivery?.accepted !== true) {
        trackEvent('lead_submit_error', {
          form_name: formName,
          failure_stage: 'request',
          http_status: response.status
        });
        showFallback(result.error || 'The enquiry service could not accept this submission.');
        return;
      }

      trackEvent('lead_submit_success', {
        form_name: formName,
        service: payload.aiInterestArea || 'Website enquiry'
      });
      trackEvent('generate_lead', {
        form_name: formName,
        service: payload.aiInterestArea || 'Website enquiry'
      });
      try {
        if (typeof window.__dsPpLightF026Save === 'function') {
          window.__dsPpLightF026Save(getField('name'), getField('email'));
        }
      } catch { /* ignore */ }

      contactForm.reset();
      showFormNote('Your enquiry has been submitted successfully. Redirecting...', 'success');
      const redirectType = formType === 'ai_readiness_intake' ? 'intake' : 'contact';
      window.setTimeout(() => {
        window.location.href = `/thank-you?type=${redirectType}`;
      }, 700);
    } catch (error) {
      console.error(error);
      trackEvent('lead_submit_error', { form_name: formName, failure_stage: 'network' });
      showFallback('We could not submit your enquiry right now.');
    } finally {
      submissionInFlight = false;
      setSubmitting(false);
      if (window.turnstile && typeof window.turnstile.reset === 'function') { try { window.turnstile.reset(); } catch (error) { /* widget not on this page */ } }
    }
  });
}

// One-line "tell us what you need" box: a lighter way to raise a hand than the full enquiry form.
document.querySelectorAll('[data-quick-form]').forEach((quickForm) => {
  const dsQuickFormName = (form) => form.dataset.dsFormName || 'quick_need';
  const dsQuickServiceKey = (form) => String(form.dataset.dsServiceKey || '').trim();
  const note = quickForm.querySelector('.form-note');
  const button = quickForm.querySelector('button[type="submit"]');
  const say = (message, kind = 'info') => {
    note.textContent = message;
    note.classList.remove('is-success', 'is-info');
    note.classList.add(kind === 'success' ? 'is-success' : 'is-info', 'show');
  };
  quickForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const field = (name) => quickForm.elements[name] ? String(quickForm.elements[name].value || '').trim() : '';
    const formName = dsQuickFormName(quickForm);
    const serviceKey = dsQuickServiceKey(quickForm);
    const serviceLabel = (serviceKey && serviceOptions[serviceKey]) ? serviceOptions[serviceKey] : 'One-line question';
    const need = field('need') || field('businessProblem');
    const email = field('email');
    const validateName = quickForm.dataset.dsValidateAs === 'contact' ? formName : 'quick_need';
    const quickFail = dsValidateLeadForm(quickForm, validateName);
    if (!quickFail.ok) {
      trackEvent('form_validation_error', {
        form_name: formName,
        failure_reason: quickFail.failure_reason,
        error_field: quickFail.error_field || ''
      });
      say(quickFail.message);
      return;
    }
    const payload = {
      formType: serviceKey ? 'contact' : 'quick_need',
      sourcePage: window.location.pathname,
      fullName: field('name') || 'Website visitor',
      businessEmail: email,
      phone: field('phone'),
      visitorId: dsVisitorId,
      serviceId: serviceKey || '',
      service: serviceLabel,
      aiInterestArea: serviceLabel,
      businessProblem: need,
      consent: quickForm.elements.consent ? Boolean(quickForm.elements.consent.checked) : true,
      website: field('website'),
      'cf-turnstile-response': field('cf-turnstile-response'),
      landingPage: visitorAttribution.landingPage,
      referrer: visitorAttribution.referrer,
      utmSource: visitorAttribution.utmSource,
      utmMedium: visitorAttribution.utmMedium,
      utmCampaign: visitorAttribution.utmCampaign,
      utmTerm: visitorAttribution.utmTerm,
      utmContent: visitorAttribution.utmContent,
      gclid: visitorAttribution.gclid,
      msclkid: visitorAttribution.msclkid,
      liFatId: visitorAttribution.liFatId,
      clientProof: getClientProof(),
      submittedAt: new Date().toISOString()
    };
    try {
      button.disabled = true;
      say('Sending...');
      trackEvent('lead_submit_attempt', { form_name: formName, service: serviceLabel });
      const response = await fetch(appConfig.leadEndpointUrl || '/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok || result.delivery?.accepted !== true) {
        trackEvent('lead_submit_error', { form_name: formName, failure_stage: 'request', http_status: response.status });
        note.textContent = `${result.error || 'We could not send this right now.'} Your text is still here; retry or `;
        const fallbackMail = document.createElement('a');
        fallbackMail.href = `mailto:subscription@digisciencetechsol.com?subject=${encodeURIComponent('DigiScience Question')}&body=${encodeURIComponent(need)}`;
        fallbackMail.dataset.fallbackContact = 'email';
        fallbackMail.textContent = 'email subscription@digisciencetechsol.com';
        note.append(fallbackMail, document.createTextNode('.'));
        note.classList.remove('is-success', 'is-info');
        note.classList.add('is-info', 'show');
        if (window.turnstile && typeof window.turnstile.reset === 'function') { try { window.turnstile.reset(); } catch (error) { /* no widget */ } }
        return;
      }
      trackEvent('lead_submit_success', { form_name: formName, service: serviceLabel });
      stitchVisitorIdentity({ name: field('name'), email, phone: field('phone') });
      trackEvent('generate_lead', { form_name: formName, service: serviceLabel });
      quickForm.reset();
      say(`Thank you — stored securely. ${DS_TRUST_TIMING} Or book on Cal.com anytime.`, 'success');
    } catch (error) {
      console.error(error);
      trackEvent('lead_submit_error', { form_name: formName, failure_stage: 'network' });
      say('We could not send this right now. Your text is still here; please try again.');
    } finally {
      button.disabled = false;
    }
  });
});

document.querySelectorAll('a[href^="mailto:"]:not([data-track])').forEach((link) => {
  link.addEventListener('click', () => trackEvent('click_mailto', { event_label: link.getAttribute('href') }));
});

document.querySelectorAll('a[href^="tel:"]:not([data-track])').forEach((link) => {
  link.addEventListener('click', () => trackEvent('click_phone', { event_label: link.getAttribute('href') }));
});

document.querySelectorAll('[data-track]').forEach((element) => {
  element.addEventListener('click', () => {
    trackEvent(element.getAttribute('data-track'), {
      event_label: element.textContent.trim() || element.getAttribute('href') || 'tracked click'
    });
    if (element.getAttribute('data-ds-rfq-enquiry') === '1') {
      trackEvent('click_rfq_guide_enquiry', {
        event_label: 'in_body',
        service: 'ai-workflow-pilot',
        source: 'in_body',
        page_path: window.location.pathname,
      });
    }
    if (element.getAttribute('data-ds-landing-zone-enquiry') === '1') {
      trackEvent('click_landing_zone_enquiry', {
        event_label: 'in_body',
        service: 'cost-review',
        source: 'in_body',
        page_path: window.location.pathname,
      });
    }
    if (element.getAttribute('data-ds-azure-hub-enquiry') === '1') {
      trackEvent('click_azure_hub_enquiry', {
        event_label: 'in_body',
        service: 'cost-review',
        source: 'in_body',
        page_path: window.location.pathname,
      });
    }
    if (element.getAttribute('data-ds-aws-hub-enquiry') === '1') {
      trackEvent('click_aws_hub_enquiry', {
        event_label: 'in_body',
        service: 'cost-review',
        source: 'in_body',
        page_path: window.location.pathname,
      });
    }
    if (element.getAttribute('data-ds-aws-audit-guide-enquiry') === '1') {
      trackEvent('click_aws_audit_guide_enquiry', {
        event_label: 'in_body',
        service: 'cost-review',
        source: 'in_body',
        page_path: window.location.pathname,
      });
    }
    if (element.getAttribute('data-ds-manufacturing-guide-enquiry') === '1') {
      trackEvent('click_manufacturing_guide_enquiry', {
        event_label: 'in_body',
        service: 'cost-review',
        source: 'in_body',
        page_path: window.location.pathname,
      });
    }
  });
});

document.querySelectorAll('a[href*="ai-readiness"]:not([data-track])').forEach((link) => {
  link.addEventListener('click', () => trackEvent('click_ai_readiness', { event_label: link.getAttribute('href') }));
});

document.querySelectorAll('a[href="/solution-assessment"], a[href^="/solution-assessment?"]').forEach((link) => {
  if (link.hasAttribute('data-track')) return;
  link.addEventListener('click', () => trackEvent('click_solution_assessment', { event_label: link.getAttribute('href') }));
});

document.querySelectorAll('a[href*="45-day-ai-pilot"]:not([data-track])').forEach((link) => {
  link.addEventListener('click', () => trackEvent('click_45_day_pilot', { event_label: link.getAttribute('href') }));
});

document.querySelectorAll('a[href*="proof-assets"]:not([data-track])').forEach((link) => {
  link.addEventListener('click', () => trackEvent('click_proof_asset', { event_label: link.getAttribute('href') }));
});

document.querySelectorAll('a[href*="pricing"]:not([data-track]), [data-pricing-package]:not([data-track])').forEach((element) => {
  element.addEventListener('click', () => trackEvent('click_pricing_package', {
    event_label: element.textContent.trim() || element.getAttribute('href') || 'pricing'
  }));
});

document.querySelectorAll('a[href*="wa.me"]:not([data-track])').forEach((link) => {
  link.addEventListener('click', () => (window._paq && window._paq.push(['trackEvent', 'Contact', 'WhatsAppClick', window.location.pathname]), trackEvent('click_whatsapp', { event_label: link.getAttribute('href') })));
});

document.querySelectorAll('a[href^="/contact"]:not([data-track])').forEach((link) => {
  link.addEventListener('click', () => trackEvent('click_contact', {
    event_label: link.textContent.trim() || link.getAttribute('href') || 'contact'
  }));
});

document.querySelectorAll('a[href*="cal.com/digiscience"]:not([data-track])').forEach((link) => {
  link.addEventListener('click', () => trackEvent('click_book_call', { event_label: link.getAttribute('href') }));
});


// --- GA4 Scroll-Depth (25/50/75/100%) & Dwell-Time (30/60/120/180s) Engagement Telemetry ---
const initEngagementTracking = () => {
  const marks = { 25: false, 50: false, 75: false, 100: false };
  let dwellSeconds = 0;
  const scrollRatio = () => {
    const doc = document.documentElement;
    const top = window.scrollY || doc.scrollTop || 0;
    const height = Math.max(doc.scrollHeight - window.innerHeight, 1);
    return top / height;
  };
  const onScroll = () => {
    const ratio = scrollRatio();
    [25, 50, 75, 100].forEach((mark) => {
      if (!marks[mark] && ratio * 100 >= mark) {
        marks[mark] = true;
        trackEvent('scroll_depth', { percent_scrolled: mark, page_path: window.location.pathname });
      }
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const dwellTimer = window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    dwellSeconds += 15;
    if (dwellSeconds === 30 || dwellSeconds === 60 || dwellSeconds === 120 || dwellSeconds % 180 === 0) {
      trackEvent('dwell_tick', { engagement_seconds: dwellSeconds, page_path: window.location.pathname });
    }
  }, 15000);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && dwellSeconds > 0) {
      trackEvent('dwell_tick', { engagement_seconds: dwellSeconds, trigger: 'visibility_hide', page_path: window.location.pathname });
    }
  });
  window.addEventListener('beforeunload', () => window.clearInterval(dwellTimer));
};
initEngagementTracking();

// --- Geo-Aware INR / USD Pricing Display & Interactive Currency Toggle ---
const initGeoCurrency = () => {
  const COOKIE_NAME = 'ds_currency';
  const readQueryCurrency = () => {
    try {
      const p = new URLSearchParams(window.location.search);
      const cur = (p.get('currency') || '').toUpperCase();
      if (cur === 'INR' || cur === 'USD') return cur;
      const geo = (p.get('geo') || '').toUpperCase();
      if (geo === 'IN') return 'INR';
      if (geo && geo.length === 2) return 'USD';
    } catch { /* ignore */ }
    return '';
  };
  const readCookieCurrency = () => {
    const m = document.cookie.match(/(?:^|;\s*)ds_currency=(INR|USD)/);
    return m ? m[1] : '';
  };
  const writeCookieCurrency = (cur) => {
    document.cookie = `${COOKIE_NAME}=${cur}; Path=/; Max-Age=86400; SameSite=Lax`;
  };
  const detectInitialCurrency = () => {
    const q = readQueryCurrency();
    if (q) { writeCookieCurrency(q); return q; }
    const c = readCookieCurrency();
    if (c) return c;
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      const langs = (navigator.languages || [navigator.language || '']).join(',');
      if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta' || /-IN\b/i.test(langs)) return 'INR';
    } catch { /* ignore */ }
    return 'USD';
  };

  let activeCurrency = detectInitialCurrency();
  const applyCurrency = (cur) => {
    activeCurrency = cur;
    writeCookieCurrency(cur);
    document.documentElement.setAttribute('data-ds-currency', cur);
    document.querySelectorAll('[data-ds-inr][data-ds-usd]').forEach((el) => {
      el.textContent = cur === 'INR' ? el.getAttribute('data-ds-inr') : el.getAttribute('data-ds-usd');
    });
    document.querySelectorAll('[data-ds-currency-btn]').forEach((btn) => {
      const isSelected = btn.getAttribute('data-ds-currency-btn') === cur;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });
  };

  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (['/solution-assessment', '/45-day-ai-pilot'].includes(path)) {
    const targetHero = document.querySelector('.pricing-hero .container, .page-hero .container');
    if (targetHero && !targetHero.querySelector('.ds-currency-bar')) {
      const bar = document.createElement('div');
      bar.className = 'ds-currency-bar';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Display fee band currency');
      bar.innerHTML = `
        <span class="ds-currency-note">AI Readiness Report: <strong data-ds-inr="INR 29,999" data-ds-usd="USD 799"></strong></span>
        <span class="ds-currency-toggle">
          <button type="button" data-ds-currency-btn="INR">INR ₹</button>
          <button type="button" data-ds-currency-btn="USD">USD $</button>
        </span>
      `;
      bar.querySelectorAll('[data-ds-currency-btn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.getAttribute('data-ds-currency-btn');
          applyCurrency(next);
          trackEvent('currency_toggle', { currency: next, page_path: path });
        });
      });
      targetHero.appendChild(bar);
    }
  }
  document.querySelectorAll('.cur-toggle [data-ds-currency-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-ds-currency-btn');
      applyCurrency(next);
      trackEvent('currency_toggle', { currency: next, page_path: path });
    });
  });
  applyCurrency(activeCurrency);
};
initGeoCurrency();

// --- WhatsApp click-to-chat attribution (visitorId + page + UTMs in prefilled text) ---
const buildDsWhatsAppHref = (intent = 'Hi DigiScience, I want a next-step note') => {
  const parts = [String(intent || '').trim() || 'Hi DigiScience, I want a next-step note'];
  parts.push(`vid:${String(dsVisitorId || '').slice(0, 16)}`);
  parts.push(`p:${(window.location.pathname || '/').slice(0, 80)}`);
  if (visitorAttribution.utmSource) parts.push(`src:${String(visitorAttribution.utmSource).slice(0, 40)}`);
  if (visitorAttribution.utmCampaign) parts.push(`cmp:${String(visitorAttribution.utmCampaign).slice(0, 40)}`);
  if (visitorAttribution.gclid) parts.push('gclid:1');
  return `https://wa.me/918448160510?text=${encodeURIComponent(parts.join(' | '))}`;
};
const decorateDsWhatsAppLinks = () => {
  document.querySelectorAll('a[href*="wa.me/918448160510"]').forEach((link) => {
    if (link.dataset.dsWaDecorated === '1') return;
    const current = link.getAttribute('href') || '';
    let intent = 'Hi DigiScience, I want a next-step note';
    try {
      const u = new URL(current, window.location.origin);
      const existing = u.searchParams.get('text');
      if (existing) intent = existing.split(' | vid:')[0].split(' | p:')[0].trim() || intent;
    } catch { /* ignore */ }
    link.setAttribute('href', buildDsWhatsAppHref(intent));
    link.dataset.dsWaDecorated = '1';
  });
};
decorateDsWhatsAppLinks();
document.addEventListener('click', (ev) => {
  const link = ev.target && ev.target.closest && ev.target.closest('a[href*="wa.me/918448160510"]');
  if (!link) return;
  const intent = (() => {
    try {
      const u = new URL(link.getAttribute('href') || '', window.location.origin);
      const t = u.searchParams.get('text') || '';
      return t.split(' | vid:')[0].split(' | p:')[0].trim() || 'Hi DigiScience, I want a next-step note';
    } catch {
      return 'Hi DigiScience, I want a next-step note';
    }
  })();
  link.setAttribute('href', buildDsWhatsAppHref(intent));
  if (typeof window.dsIdentifyBeacon === 'function') {
    window.dsIdentifyBeacon({ contact_source: 'whatsapp_click', chatTurns: 0 });
  }
  trackEvent('click_whatsapp', { source: 'attributed_wa', page_path: window.location.pathname });
}, true);

// --- Sticky Scroll Quick-Action Bar on Content & Offer Pages ---
const initStickyConversionBar = () => {
  const p = window.location.pathname.replace(/\/+$/, '') || '/';
  if (['/contact', '/ai-readiness-intake', '/thank-you', '/success', '/privacy', '/terms', '/lead-dashboard'].includes(p)) return;
  if (document.querySelector('.ds-sticky-cta')) return;

  const ctx = dsFinopsContext(p);
  const bar = document.createElement('aside');
  const dsServiceStickyKinds = new Set(['service', 'home', 'pricing', 'scorecard', 'rfq_guide', 'landing_zone_guide', 'manufacturing_guide', 'aws_audit_guide', 'aws_hub', 'azure_hub', 'alt_finops']);
  bar.className = `ds-sticky-cta${ctx && dsServiceStickyKinds.has(ctx.kind) ? ' ds-service-sticky' : ''}`;
  bar.setAttribute('aria-label', ctx && dsServiceStickyKinds.has(ctx.kind) ? 'Get started or book a call' : 'Quick booking and WhatsApp contact');
  bar.hidden = true;
  const waIntent = (ctx && ctx.waText) || 'Hi DigiScience, I want to discuss one AI or cloud problem';
  const stickyPrimary = (ctx && ctx.stickyPrimary) || { label: 'Book a 30-minute call', href: DS_BOOK_URL, track: 'booking' };
  const extraBtn = ctx && ctx.stickyExtra
    ? `<a class="ds-sticky-btn ds-sticky-secondary" data-ds-sticky-extra href="${ctx.stickyExtra.href}">${ctx.stickyExtra.label}</a>`
    : '';
  bar.innerHTML = `
    <span class="ds-sticky-label">${(ctx && ctx.stickyLabel) || 'Discuss one AI or cloud problem:'}</span>
    <a class="ds-sticky-btn ds-sticky-primary" data-ds-sticky-primary href="${stickyPrimary.href}">${stickyPrimary.label}</a>
    <a class="ds-sticky-btn ds-sticky-secondary" href="https://wa.me/918448160510?text=${encodeURIComponent(waIntent)}">WhatsApp</a>
    ${extraBtn}
  `;
  document.body.appendChild(bar);
  if (p === '/pricing') {
    dsPricingStickyBarF038 = bar;
    bar.setAttribute('data-ds-pricing-sticky-f038', '1');
    dsApplyPricingStickyF038(bar, dsPricingStickyChooserKeyF038 || 'cost');
  }
  const primaryLink = bar.querySelector('[data-ds-sticky-primary]');
  const emitStickyTrack = (track, label) => {
    if (track === 'booking') {
      trackEvent('sticky_cta_click', { event_label: label || 'sticky_bar_calcom', target: 'booking', page_path: p });
      trackEvent('click_book_call', { event_label: label || 'sticky_bar_calcom' });
      trackEvent('click_booking', { event_label: label || 'sticky_bar_calcom' });
    } else if (track === 'service' && stickyPrimary.clickEvent) {
      trackEvent('sticky_cta_click', { event_label: label || 'sticky_bar_get_started', target: 'form', page_path: p });
      const clickEv = (p === '/pricing' && primaryLink && primaryLink.dataset.dsPricingClickEvent)
        ? primaryLink.dataset.dsPricingClickEvent
        : stickyPrimary.clickEvent;
      trackEvent(clickEv, { event_label: 'sticky_bar_get_started', source: 'sticky_bar', page_path: p });
      if (p === '/pricing' || stickyPrimary.pricingEnquiry) {
        const ck = (bar.dataset.dsPricingChooserKey || 'cost');
        trackEvent('click_pricing_enquiry', {
          event_label: 'sticky_bar',
          service: DS_CHOOSER_TO_SERVICE_F027[ck] || 'cost-review',
          page_path: p,
        });
      }
      if (stickyPrimary.rfqGuideEnquiry || p === '/guides/enquiry-process-flowchart-and-rfq-triage') {
        trackEvent('click_rfq_guide_enquiry', {
          event_label: 'sticky_bar',
          service: 'ai-workflow-pilot',
          source: 'sticky_bar',
          page_path: p,
        });
      }
      if (stickyPrimary.landingZoneGuideEnquiry || p === '/guides/azure-aws-ai-landing-zone-readiness') {
        trackEvent('click_landing_zone_enquiry', {
          event_label: 'sticky_bar',
          service: 'cost-review',
          source: 'sticky_bar',
          page_path: p,
        });
      }
      if (stickyPrimary.azureHubEnquiry || p === '/azure-cost-optimization') {
        trackEvent('click_azure_hub_enquiry', {
          event_label: 'sticky_bar',
          service: 'cost-review',
          source: 'sticky_bar',
          page_path: p,
        });
      }
      if (stickyPrimary.awsHubEnquiry || p === '/aws-cost-optimization') {
        trackEvent('click_aws_hub_enquiry', {
          event_label: 'sticky_bar',
          service: 'cost-review',
          source: 'sticky_bar',
          page_path: p,
        });
      }
      if (stickyPrimary.awsAuditGuideEnquiry || p === '/guides/aws-cost-audit-checklist') {
        trackEvent('click_aws_audit_guide_enquiry', {
          event_label: 'sticky_bar',
          service: 'cost-review',
          source: 'sticky_bar',
          page_path: p,
        });
      }
      if (stickyPrimary.manufacturingGuideEnquiry || p === '/guides/manufacturing-enquiry-workflow') {
        trackEvent('click_manufacturing_guide_enquiry', {
          event_label: 'sticky_bar',
          service: 'cost-review',
          source: 'sticky_bar',
          page_path: p,
        });
      }
      if (stickyPrimary.altStickyEnquiry) {
        trackEvent('click_alt_sticky_enquiry', {
          event_label: 'sticky_bar',
          service: 'cost-review',
          source: 'sticky_bar',
          page_path: p,
        });
      }
    } else {
      trackEvent('sticky_cta_click', { event_label: label || `sticky_bar_${track}`, target: track, page_path: p });
    }
  };
  const extraLink = bar.querySelector('[data-ds-sticky-extra]');
  if (extraLink) {
    const extraTrack = (ctx.stickyExtra && ctx.stickyExtra.track) || 'extra';
    extraLink.addEventListener('click', () => {
      if (extraTrack === 'booking') emitStickyTrack('booking', 'sticky_bar_extra_booking');
      else if (extraTrack === 'scorecard') emitStickyTrack('scorecard', 'sticky_bar_extra_scorecard');
      else if (extraTrack === 'sample') emitStickyTrack('sample', 'sticky_bar_extra_sample');
      else trackEvent('sticky_cta_click', { event_label: 'sticky_bar_extra', target: ctx.stickyExtra.href, page_path: p });
    });
  }

  const primaryTrack = stickyPrimary.track || 'booking';
  primaryLink.addEventListener('click', () => emitStickyTrack(
    primaryTrack,
    primaryTrack === 'booking' ? 'sticky_bar_calcom' : primaryTrack === 'service' ? 'sticky_bar_get_started' : `sticky_bar_${primaryTrack}`
  ));
  bar.querySelector('a[href*="wa.me"]').addEventListener('click', () => {
    trackEvent('sticky_cta_click', { event_label: 'sticky_bar_whatsapp', target: 'whatsapp', page_path: p });
    trackEvent('click_whatsapp', { event_label: 'sticky_bar_whatsapp' });
  });

  const toggleSticky = () => {
    const doc = document.documentElement;
    const maxScroll = Math.max(doc.scrollHeight - window.innerHeight, 1);
    const ratio = (window.scrollY || doc.scrollTop || 0) / maxScroll;
    const scrollCutoff = (ctx && ctx.stickyScrollRatio != null) ? ctx.stickyScrollRatio : (ctx ? 0.2 : 0.35);
    const shouldShow =
      ratio >= scrollCutoff && maxScroll > 320 && !document.body.classList.contains('ds-form-field-focus');
    bar.hidden = !shouldShow;
    bar.classList.toggle('is-visible', shouldShow);
  };
  window.addEventListener('scroll', toggleSticky, { passive: true });
  toggleSticky();
};
initStickyConversionBar();

// --- Scroll-triggered soft capture (non-modal, value-first): free triage / comparison PDF + WhatsApp path ---
const initFinopsScrollNudge = () => {
  const p = window.location.pathname.replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  const ctx = dsFinopsContext(p);
  if (!ctx) return;
  if (!document.getElementById('ds-finops-leadgen-style')) {
    const st = document.createElement('style');
    st.id = 'ds-finops-leadgen-style';
    st.textContent = `
      .ds-scroll-nudge{position:fixed;left:22px;bottom:84px;z-index:87;width:min(360px,calc(100vw - 44px));padding:16px 16px 14px;border-radius:16px;background:rgba(8,17,32,.97);border:1px solid rgba(120,190,255,.32);box-shadow:0 18px 44px rgba(0,0,0,.5);color:var(--text,#eaf2ff);transform:translateY(14px);opacity:0;transition:opacity .25s ease,transform .25s ease}
      .ds-scroll-nudge[hidden]{display:none!important}
      .ds-scroll-nudge.is-open{opacity:1;transform:none}
      .ds-scroll-nudge .eyebrow{margin:0 0 4px;font-size:.72rem}
      .ds-scroll-nudge h2{margin:0 24px 6px 0;font-size:1.05rem;line-height:1.3}
      .ds-scroll-nudge p.ds-nudge-body{margin:0 0 12px;font-size:.88rem;line-height:1.5;color:var(--muted,#a9b8d0)}
      .ds-scroll-nudge-close{position:absolute;top:8px;right:10px;background:none;border:0;color:inherit;font-size:1.3rem;line-height:1;cursor:pointer;opacity:.7}
      .ds-scroll-nudge-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
      .ds-scroll-nudge-actions a{font-size:.84rem;font-weight:750;padding:8px 13px;border-radius:999px;text-decoration:none}
      .ds-scroll-nudge-primary{background:var(--primary-2,#7fd6ff);color:#06111f}
      .ds-scroll-nudge-secondary{border:1px solid rgba(255,255,255,.22);color:inherit}
      .ds-scroll-nudge-wa{width:100%;text-align:left;font-size:.8rem;color:var(--primary-2,#7fd6ff);padding-top:2px}
      @media (max-width:720px){
        .ds-sticky-cta{left:10px;right:10px;bottom:10px;border-radius:14px;flex-wrap:wrap;justify-content:center;gap:8px;padding:9px 10px}
        .ds-sticky-label{flex:1 0 100%;text-align:center;font-size:.8rem}
        .ds-scroll-nudge{left:10px;right:10px;width:auto;bottom:112px}
      }
    `;
    document.head.appendChild(st);
  }

  if (ctx.noNudge || !ctx.nudge) return;
  if (document.querySelector('.ds-scroll-nudge')) return;

  const KEY_UNTIL = 'dsScrollNudgeDismissUntil';
  const KEY_SESSION = 'dsScrollNudgeShown';
  const NUDGE_SCROLL_RATIO = 0.4;
  const NUDGE_MIN_MS = 8000;
  const suppressed = () => {
    try {
      if (window.localStorage.getItem('dsEmailCaptureDone') === '1') return true;
      if (dsPromptSnoozed()) return true;
      if (dsPromptDoneThisSession()) return true;
      const until = Number(window.localStorage.getItem(KEY_UNTIL) || '0');
      if (until && Date.now() < until) return true;
      if (window.sessionStorage.getItem(KEY_SESSION) === '1') return true;
    } catch { /* ignore */ }
    return false;
  };
  if (suppressed()) return;

  const n = ctx.nudge;
  const el = document.createElement('aside');
  el.className = 'ds-scroll-nudge';
  el.hidden = true;
  el.setAttribute('role', 'complementary');
  el.setAttribute('aria-label', 'Free FinOps tool');
  el.innerHTML = `
    <button type="button" class="ds-scroll-nudge-close" aria-label="Dismiss">×</button>
    <p class="eyebrow">${n.eyebrow}</p>
    <h2>${n.title}</h2>
    <p class="ds-nudge-body">${n.body}</p>
    <div class="ds-scroll-nudge-actions">
      <a class="ds-scroll-nudge-primary" data-target="primary" href="${n.primary.href}">${n.primary.label}</a>
      <a class="ds-scroll-nudge-secondary" data-target="secondary" href="${n.secondary.href}">${n.secondary.label}</a>
      <a class="ds-scroll-nudge-wa" data-target="whatsapp" href="https://wa.me/918448160510?text=${encodeURIComponent(n.waText)}">${n.waLabel} →</a>
    </div>
  `;
  document.body.appendChild(el);

  let shown = false;
  const hide = (via) => {
    el.classList.remove('is-open');
    el.hidden = true;
    dsMarkPromptDoneSession();
    dsSnoozeGrowthPrompts(7);
    try { window.localStorage.setItem(KEY_UNTIL, String(Date.now() + 7 * 86400000)); } catch { /* ignore */ }
    trackEvent('scroll_nudge_dismiss', { via, kind: ctx.kind, page_path: p, variant: 'prompt_audit_f009' });
  };
  el.querySelector('.ds-scroll-nudge-close').addEventListener('click', () => hide('close'));
  el.querySelectorAll('a[data-target]').forEach((a) => {
    a.addEventListener('click', () => {
      trackEvent('scroll_nudge_click', { target: a.getAttribute('data-target'), kind: ctx.kind, page_path: p });
      if (a.getAttribute('data-target') === 'whatsapp') trackEvent('click_whatsapp', { source: 'scroll_nudge', page_path: p });
      try { window.localStorage.setItem(KEY_UNTIL, String(Date.now() + 7 * 86400000)); } catch { /* ignore */ }
    });
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && el.classList.contains('is-open')) hide('escape');
  });

  const check = () => {
    if (shown || suppressed()) return;
    if (Date.now() - pageLoadedAt < NUDGE_MIN_MS) return;
    if (dsPromptBlockedByFormFocus() || dsPageHasPrimaryLeadForm(p)) return;
    if (document.querySelector('.ds-email-capture.is-open, .ai-assistant-panel.open')) return;
    const doc = document.documentElement;
    const ratio = (window.scrollY || doc.scrollTop || 0) / Math.max(doc.scrollHeight - window.innerHeight, 1);
    if (ratio < NUDGE_SCROLL_RATIO) return;
    shown = true;
    window.__DS_NUDGE_SHOWN__ = true;
    dsMarkPromptDoneSession();
    try { window.sessionStorage.setItem(KEY_SESSION, '1'); } catch { /* ignore */ }
    el.hidden = false;
    window.requestAnimationFrame(() => el.classList.add('is-open'));
    trackEvent('scroll_nudge_open', { kind: ctx.kind, page_path: p, trigger: 'scroll_40', variant: 'prompt_audit_f009' });
  };
  window.addEventListener('scroll', check, { passive: true });
  window.setTimeout(check, NUDGE_MIN_MS + 200);
};
initFinopsScrollNudge();

// --- Sitewide Exit-Intent (45s + top mouseout), 60% Scroll, or 50s Timed Email Capture Modal ---
const initExitIntentCapture = () => {
  if (window.__DS_EMAIL_CAPTURE__) return;
  window.__DS_EMAIL_CAPTURE__ = true;

  const path = window.location.pathname.replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (['/contact', '/ai-readiness-intake', '/thank-you', '/success', '/privacy', '/terms', '/lead-dashboard'].includes(path)) return;
  if (dsPageHasPrimaryLeadForm(path)) return;

  const STORAGE_DONE = 'dsEmailCaptureDone';
  const STORAGE_DISMISS_UNTIL = 'dsEmailCaptureDismissUntil';
  const SESSION_DISMISS = 'dsEmailCaptureSessionDismissed';
  const SCROLL_TRIGGER_RATIO = 0.6;
  const TIME_ON_PAGE_MS = 50000;
  const ctx = dsFinopsContext(path);
  const exitCopy = ctx && ctx.exit ? ctx.exit : null;
  // Page-specific FinOps offers can use a shorter exit-intent dwell than the generic 45s.
  const EXIT_MIN_MS = exitCopy ? 15000 : 45000;
  const DISMISS_DAYS = 7;

  const isSuppressed = () => {
    try {
      if (window.localStorage.getItem(STORAGE_DONE) === '1') return true;
      if (dsPromptSnoozed()) return true;
      if (dsPromptDoneThisSession()) return true;
      const until = Number(window.localStorage.getItem(STORAGE_DISMISS_UNTIL) || '0');
      if (until && Date.now() < until) return true;
      if (window.sessionStorage.getItem(SESSION_DISMISS) === '1') return true;
    } catch { /* ignore */ }
    return false;
  };
  if (isSuppressed()) return;

  let isOpen = false;
  let shownOnce = dsPromptDoneThisSession();
  let triggerReason = 'time';
  let timeTimer = null;

  const modal = document.createElement('div');
  modal.className = 'ds-email-capture';
  modal.hidden = true;
  modal.innerHTML = `
    <div class="ds-email-capture-backdrop" data-ds-capture-dismiss tabindex="-1" aria-hidden="true"></div>
    <div class="ds-email-capture-panel" role="dialog" aria-modal="true" aria-labelledby="ds-capture-title">
      <button type="button" class="ds-email-capture-close" data-ds-capture-dismiss aria-label="Close">×</button>
      <p class="eyebrow">${exitCopy ? exitCopy.eyebrow : 'Practical Enterprise AI Notes'}</p>
      <h2 id="ds-capture-title">${exitCopy ? exitCopy.title : 'Get AI Governance &amp; Architecture Checklists'}</h2>
      <p class="ds-email-capture-lead">${exitCopy ? exitCopy.lead : 'Fastest in India: WhatsApp us first. Or leave WhatsApp / work email for practical notes — and unlock the free <a href="/get-finops-comparison-onepager">FinOps comparison PDF</a> or <a href="/cloud-waste-triage">waste triage</a> (result before any ask). Opt-in only.'}</p>
      <form class="ds-email-capture-form" novalidate>
        <input type="text" name="website" autocomplete="off" tabindex="-1" aria-hidden="true" class="hidden-field" />
        <div class="ds-email-capture-grid">
          <input name="name" type="text" maxlength="80" autocomplete="given-name" placeholder="First name (optional)" aria-label="First name (optional)" />
          <input name="phone" type="tel" maxlength="32" autocomplete="tel" inputmode="tel" placeholder="WhatsApp number (preferred)" aria-label="WhatsApp number (preferred)" />
          <input name="email" type="email" maxlength="180" autocomplete="email" inputmode="email" required placeholder="Work email *" aria-label="Work email" />
        </div>
        <input name="need" type="text" maxlength="240" placeholder="Optional: workflow or question on your mind" aria-label="Optional workflow or question" />
        <label class="checkbox-line compact">
          <input type="checkbox" name="consent" value="yes" required />
          <span>I agree to receive this resource and follow-up under the <a href="/privacy">Privacy notice</a>.</span>
        </label>
        <label class="checkbox-line compact">
          <input type="checkbox" name="nurture" value="yes" />
          <span>Optional: also email me the 3-part guide series (checklist, DPDP guide, sample assessment). Unsubscribe any time.</span>
        </label>
        <div class="ds-email-capture-actions">
          <a class="btn btn-primary" href="https://wa.me/918448160510?text=${encodeURIComponent(exitCopy ? exitCopy.waText : 'Hi DigiScience, I want AI governance / architecture notes')}" data-ds-wa-primary>${exitCopy ? exitCopy.waLabel : 'Chat on WhatsApp'}</a>
          <button type="submit" class="btn btn-secondary">${exitCopy ? exitCopy.submitLabel : 'Send checklist &amp; notes'}</button>
          ${exitCopy && exitCopy.extra ? `<a class="btn btn-secondary" data-ds-exit-extra href="${exitCopy.extra.href}">${exitCopy.extra.label}</a>` : ''}
          <a class="btn btn-secondary" href="https://cal.com/digiscience/30-min-free-cloud-assessment">Or book 30-min call</a>
        </div>
        <p class="ds-email-capture-status" role="status" aria-live="polite"></p>
      </form>
    </div>
  `;
  if (window.matchMedia('(max-width: 720px)').matches) {
    modal.classList.add('is-mobile-sheet');
  }
  document.body.appendChild(modal);

  const form = modal.querySelector('.ds-email-capture-form');
  const emailInput = form.elements.email;
  const nameInput = form.elements.name;
  const needInput = form.elements.need;
  const statusEl = modal.querySelector('.ds-email-capture-status');
  const submitBtn = form.querySelector('button[type="submit"]');
  const waPrimary = modal.querySelector('[data-ds-wa-primary]');
  const exitExtra = modal.querySelector('[data-ds-exit-extra]');
  if (exitExtra) {
    exitExtra.addEventListener('click', () => {
      trackEvent('email_capture_tool_click', { trigger: triggerReason, target: exitCopy.extra.href, page_path: path });
    });
  }
  if (waPrimary) {
    waPrimary.addEventListener('click', () => {
      trackEvent('click_whatsapp', { source: 'email_capture_primary', trigger: triggerReason, page_path: path });
      try { window.localStorage.setItem(STORAGE_DONE, '1'); } catch { /* ignore */ }
    });
  }
  // WhatsApp-first: email required attribute softens when phone is present
  emailInput.removeAttribute('required');

  const showModal = (reason) => {
    // Allow programmatic reopen from value-first tools (worksheet / triage).
    const force = reason === 'cost_worksheet' || reason === 'cloud_waste_triage';
    if (isOpen || isSuppressed()) return;
    if (!force && shownOnce) return;
    if (!force && (dsPromptBlockedByFormFocus() || dsPageHasPrimaryLeadForm(path))) return;
    if (document.querySelector('.ai-assistant-panel.open')) return;
    if (!force && document.querySelector('.ds-scroll-nudge.is-open')) return;
    triggerReason = reason || 'time';
    isOpen = true;
    shownOnce = true;
    dsMarkPromptDoneSession();
    modal.hidden = false;
    modal.classList.add('is-open');
    trackEvent('email_capture_open', { trigger: triggerReason, page_path: path, variant: 'prompt_audit_f009' });
    window.setTimeout(() => {
      try { emailInput.focus({ preventScroll: true }); } catch { emailInput.focus(); }
    }, 50);
  };
  window.addEventListener('ds-open-email-capture', (ev) => {
    const reason = (ev && ev.detail && ev.detail.trigger) || 'manual';
    showModal(reason);
  });
  window.dsOpenEmailCapture = showModal;

  const dismissModal = (via = 'button') => {
    if (!isOpen) return;
    isOpen = false;
    modal.classList.remove('is-open');
    modal.hidden = true;
    dsMarkPromptDoneSession();
    dsSnoozeGrowthPrompts(DISMISS_DAYS);
    try {
      window.sessionStorage.setItem(SESSION_DISMISS, '1');
      window.localStorage.setItem(STORAGE_DISMISS_UNTIL, String(Date.now() + DISMISS_DAYS * 86400000));
    } catch { /* ignore */ }
    trackEvent('email_capture_dismiss', { trigger: triggerReason, via, page_path: path, variant: 'prompt_audit_f009' });
  };

  modal.querySelectorAll('[data-ds-capture-dismiss]').forEach((el) => {
    el.addEventListener('click', () => dismissModal('close_click'));
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && isOpen) dismissModal('escape');
  });

  const onScrollCheck = () => {
    if (isOpen || shownOnce || isSuppressed()) return;
    const doc = document.documentElement;
    const ratio = (window.scrollY || doc.scrollTop || 0) / Math.max(doc.scrollHeight - window.innerHeight, 1);
    // On FinOps pages the 40% scroll nudge is the scroll capture; modal stays for exit-intent / time.
    if (exitCopy && !ctx.noNudge) return;
    if (ratio >= SCROLL_TRIGGER_RATIO) showModal('scroll_60');
  };
  window.addEventListener('scroll', onScrollCheck, { passive: true });

  document.addEventListener('mouseout', (ev) => {
    if (isOpen || shownOnce || isSuppressed()) return;
    if (Date.now() - pageLoadedAt < EXIT_MIN_MS) return;
    if (ev.clientY > 12 || ev.relatedTarget) return;
    showModal('exit_intent');
  });

  timeTimer = window.setTimeout(() => {
    timeTimer = null;
    showModal('time_50s');
  }, TIME_ON_PAGE_MS);

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const email = String(emailInput.value || '').trim();
    const phone = String((form.elements.phone && form.elements.phone.value) || '').trim();
    const givenName = String(nameInput.value || '').trim();
    const noteText = String(needInput.value || '').trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const phoneDigits = phone.replace(/\D/g, '');
    const phoneOk = phoneDigits.length >= 10 && phoneDigits.length <= 15;
    if (!emailOk && !phoneOk) {
      statusEl.textContent = 'Enter WhatsApp number or work email (WhatsApp preferred).';
      (form.elements.phone || emailInput).focus();
      return;
    }
    if (email && !emailOk) {
      statusEl.textContent = 'Please enter a valid work email, or leave email blank and use WhatsApp.';
      emailInput.focus();
      return;
    }
    if (!form.elements.consent.checked) {
      statusEl.textContent = 'Please tick the privacy consent box.';
      return;
    }
    submitBtn.disabled = true;
    statusEl.textContent = 'Sending...';
    trackEvent('lead_submit_attempt', { form_name: 'exit_email_capture', trigger: triggerReason });

    const handle = givenName || (emailOk ? email.split('@')[0].slice(0, 80) : phone.slice(0, 24)) || 'Website visitor';
    const payload = {
      formType: 'email_capture',
      sourcePage: window.location.pathname,
      fullName: handle,
      businessEmail: emailOk ? email : '',
      phone,
      visitorId: dsVisitorId,
      name: handle,
      email: emailOk ? email : '',
      aiInterestArea: exitCopy ? exitCopy.interest : 'Governance & Architecture Notes Opt-In',
      businessProblem: noteText ? `${noteText} (via ${triggerReason} capture on ${path})` : `Email capture opt-in (${triggerReason}) on ${path}`,
      consent: true,
      nurtureOptIn: Boolean(form.elements.nurture && form.elements.nurture.checked),
      intentPages: dsIntentPagesList(),
      website: String(form.elements.website.value || '').trim(),
      landingPage: visitorAttribution.landingPage,
      referrer: visitorAttribution.referrer,
      utmSource: visitorAttribution.utmSource,
      utmMedium: visitorAttribution.utmMedium,
      utmCampaign: visitorAttribution.utmCampaign,
      utmTerm: visitorAttribution.utmTerm,
      utmContent: visitorAttribution.utmContent,
      gclid: visitorAttribution.gclid,
      msclkid: visitorAttribution.msclkid,
      liFatId: visitorAttribution.liFatId,
      clientProof: { interacted: true, dwellMs: Math.max(2500, Date.now() - pageLoadedAt) },
      submittedAt: new Date().toISOString()
    };

    try {
      const response = await fetch(appConfig.leadEndpointUrl || '/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok || result.delivery?.accepted !== true) {
        trackEvent('lead_submit_error', { form_name: 'exit_email_capture', failure_stage: 'request', http_status: response.status });
        statusEl.textContent = result.error || 'Could not confirm right now — please try the 30-min call button.';
        submitBtn.disabled = false;
        return;
      }
      stitchVisitorIdentity({ name: givenName, email, phone });
      try { window.localStorage.setItem(STORAGE_DONE, '1'); } catch { /* ignore */ }
      if (timeTimer) window.clearTimeout(timeTimer);
      trackEvent('lead_submit_success', { form_name: 'exit_email_capture', trigger: triggerReason });
      trackEvent('generate_lead', { form_name: 'exit_email_capture', trigger: triggerReason });
      statusEl.textContent = exitCopy ? 'Thanks — we will send it shortly on the contact you shared.' : 'Thanks — you are on the list and we will share the checklist notes shortly.';
      window.setTimeout(() => {
        isOpen = false;
        modal.classList.remove('is-open');
        modal.hidden = true;
      }, 1100);
    } catch {
      trackEvent('lead_submit_error', { form_name: 'exit_email_capture', failure_stage: 'network' });
      statusEl.textContent = 'Connection error — please retry or book a 30-min call directly.';
    } finally {
      submitBtn.disabled = false;
    }
  });
};
initExitIntentCapture();

// F-005: honest purpose / next-step / timing microcopy beside each /api/lead form (variant trust_microcopy_f005 on wired pages).
const DS_TRUST_CAL_URL = 'https://cal.com/digiscience/30-min-free-cloud-assessment';
const DS_TRUST_TIMING =
  'Inbound email replies are temporarily paused. We store your submission securely. When replies resume, we aim to respond within 2 business days.';
const DS_TRUST_PURPOSE = {
  contact_form: 'To understand your cloud or AI need and suggest the right next step (assessment, pilot, or governance review).',
  quick_need: 'To answer your one-line question when inbound replies resume.',
  scorecard_lead_form: 'To prepare a one-page gap report from your scorecard answers.',
  design_partner_form: 'To review your application for one of the two founding design-partner assessment slots.',
  lead_form: 'To route your enquiry to the right DigiScience contact.',
};
const dsFormTrustKind = (form) => {
  if (form.id === 'contactForm' || form.hasAttribute('data-lead-form')) return 'contact_form';
  if (form.hasAttribute('data-quick-form')) return 'quick_need';
  if (form.hasAttribute('data-ds-scorecard-lead')) return 'scorecard_lead_form';
  if (form.id === 'dpLead') return 'design_partner_form';
  return 'lead_form';
};
const installFormTrustMicrocopy = () => {
  const dishonestIntro = /replies?\s+within\s+(one|1)\s+business\s+day/i;
  document.querySelectorAll('form[action="/api/lead"]').forEach((form) => {
    const intro = form.querySelector(':scope > h2 + p, :scope > h3 + p');
    if (intro && dishonestIntro.test(intro.textContent)) {
      intro.innerHTML =
        `Share your workflow or constraint in one line. We store it under our <a href="/privacy">privacy notice</a>. ${DS_TRUST_TIMING}, or <a href="${DS_TRUST_CAL_URL}">pick a 30-minute slot on Cal.com</a> anytime (self-serve).`;
    }
    form.querySelectorAll(':scope > p').forEach((p) => {
      if (/^We reply within 2 business days\.?$/i.test(p.textContent.trim())) p.remove();
    });
    if (form.querySelector('.ds-form-trust')) return;
    const submit = form.querySelector('button[type="submit"]');
    if (!submit) return;
    const kind = dsFormTrustKind(form);
    const purpose = DS_TRUST_PURPOSE[kind] || DS_TRUST_PURPOSE.lead_form;
    const trust = document.createElement('div');
    trust.className = 'ds-form-trust privacy-note';
    trust.setAttribute('role', 'note');
    trust.innerHTML = `<p><strong>Purpose:</strong> ${purpose} See <a href="/privacy">how enquiry data is used (DPDP)</a>.</p>
<p><strong>What happens next:</strong> (1) On-screen confirmation if send succeeds. (2) We use your details only for this request — no resale, no unrelated lists. (3) ${DS_TRUST_TIMING} (4) <a href="${DS_TRUST_CAL_URL}">Book a 30-minute call</a> on Cal.com is self-serve and available now.</p>
<p>Optional 3-part guide series only if you tick that separate box. Consent above is required and never pre-ticked.</p>`;
    submit.parentNode.insertBefore(trust, submit);
  });
};
installFormTrustMicrocopy();

// F-011: verifiable proof beside lead forms — benchmark dataset, sample assessment, dated sources.
const DS_BENCHMARK_URL = '/research/ai-governance-disclosure-benchmark/';
const DS_BENCHMARK_CSV = '/research/ai-governance-disclosure-benchmark/scores.csv';
const dsWireProofBlockLinks = (root) => {
  root.querySelectorAll('a[data-track]').forEach((el) => {
    el.addEventListener('click', () =>
      trackEvent(el.getAttribute('data-track'), { event_label: el.getAttribute('href') || el.textContent.trim() })
    );
  });
};
const installTrueSocialProofF011 = () => {
  const dishonestForms = /^(assistant_|exit_)/;
  document.querySelectorAll('form[action="/api/lead"]').forEach((form) => {
    if (form.querySelector('.ds-true-proof')) {
      dsWireProofBlockLinks(form.querySelector('.ds-true-proof'));
      return;
    }
    const fname = form.id || (form.hasAttribute('data-quick-form') ? 'quick_need' : 'lead_form');
    if (dishonestForms.test(fname)) return;
    const anchor =
      form.querySelector(':scope > .form-selection-note:not([hidden])') ||
      form.querySelector(':scope > .form-grid') ||
      form.querySelector(':scope > label') ||
      form.querySelector(':scope > h2, :scope > h3');
    if (!anchor) return;
    const proof = document.createElement('div');
    proof.className = 'ds-true-proof';
    proof.setAttribute('role', 'complementary');
    proof.setAttribute('aria-label', 'Verifiable proof you can inspect before enquiring');
    proof.innerHTML = `<p class="ds-true-proof-lead"><strong>Inspect before you enquire.</strong> No fabricated quotes — only dated, source-linked artefacts you can verify.</p>
<ul>
<li><a href="${DS_BENCHMARK_URL}" data-track="click_proof_asset">30-firm AI governance disclosure benchmark</a> (baseline 6&nbsp;Dec&nbsp;2026): scores from public filings only; mean <strong>4.2/10</strong> across 28 readable firms (<a href="${DS_BENCHMARK_CSV}" data-track="click_proof_asset">scores.csv</a>).</li>
<li><a href="${DS_SAMPLE_URL}" data-track="click_proof_asset">Sample Solution Assessment</a>: synthetic invoice-approval scenario showing decision-pack structure — not a client engagement.</li>
</ul>
<p class="ds-true-proof-note">Figures come from our published research; they are not a compliance finding about your firm. Prefer live conversation? <a href="${DS_TRUST_CAL_URL}" data-track="click_booking">Book a 30-minute call</a> (self-serve).</p>`;
    if (anchor.classList && anchor.classList.contains('form-selection-note')) {
      anchor.insertAdjacentElement('afterend', proof);
    } else {
      form.insertBefore(proof, anchor);
    }
    dsWireProofBlockLinks(proof);
  });
};
installTrueSocialProofF011();

// F-013: explicit label ids, form error summary mount, Turnstile name (WCAG/WAI form patterns).
const dsEnsureLeadFieldId = (field, form, index) => {
  if (field.id) return field.id;
  const formKey = (form.id || form.getAttribute('data-ds-form-key') || 'lead').replace(/[^a-zA-Z0-9_-]/g, '');
  const base = String(field.name || field.type || `f${index}`).replace(/[^a-zA-Z0-9_-]/g, '') || `f${index}`;
  let id = `ds-${formKey}-${base}`;
  let n = 0;
  while (document.getElementById(id)) {
    n += 1;
    id = `ds-${formKey}-${base}-${n}`;
  }
  field.id = id;
  return id;
};
const installFormAccessibilityF013 = () => {
  const selector = 'form[action="/api/lead"], form#contactForm, form.ai-lead-form';
  document.querySelectorAll(selector).forEach((form, formIdx) => {
    if (!form.id && !form.getAttribute('data-ds-form-key')) {
      form.setAttribute('data-ds-form-key', form.hasAttribute('data-quick-form') ? 'quick' : `lead${formIdx}`);
    }
    const formKey = form.id || form.getAttribute('data-ds-form-key');
    const heading = form.querySelector('h2, h3');
    if (heading) {
      if (!heading.id) heading.id = `ds-form-title-${formKey}`;
      if (!form.getAttribute('aria-labelledby')) form.setAttribute('aria-labelledby', heading.id);
    }
    const fields = [...form.querySelectorAll('input:not([type="hidden"]):not(.hidden-field), textarea, select')];
    fields.forEach((field, idx) => {
      const id = dsEnsureLeadFieldId(field, form, idx);
      const label = field.closest('label');
      if (label && !label.htmlFor) label.htmlFor = id;
    });
    form.querySelectorAll('.cf-turnstile').forEach((mount) => {
      if (!mount.getAttribute('aria-label')) mount.setAttribute('aria-label', 'Spam protection check');
    });
    if (!form.querySelector('.ds-form-error-summary')) {
      const summary = document.createElement('div');
      summary.className = 'ds-form-error-summary';
      summary.id = `ds-form-err-summary-${formKey}`;
      summary.setAttribute('role', 'alert');
      summary.setAttribute('aria-live', 'assertive');
      summary.tabIndex = -1;
      summary.hidden = true;
      form.insertBefore(summary, form.firstChild);
    }
  });
};
installFormAccessibilityF013();

// F-007: mobile keyboards, tap targets, hide sticky/nudge while a lead form field is focused (no overlay on typing).
const installMobileFormLayout = () => {
  try {
    if (navigator.virtualKeyboard && 'overlaysContent' in navigator.virtualKeyboard) navigator.virtualKeyboard.overlaysContent = true;
  } catch { /* optional API */ }
  const setFormFieldFocus = (on) => { document.body.classList.toggle('ds-form-field-focus', on); };
  const leadSelectors = 'form[action="/api/lead"], form#contactForm';
  document.querySelectorAll(leadSelectors).forEach((form) => {
    const fields = [...form.querySelectorAll('input:not([type="hidden"]):not(.hidden-field), textarea, select')];
    fields.forEach((field, idx) => {
      if (field.type === 'email' && !field.hasAttribute('inputmode')) field.setAttribute('inputmode', 'email');
      if (field.type === 'tel' && !field.hasAttribute('inputmode')) field.setAttribute('inputmode', 'tel');
      if (!field.hasAttribute('enterkeyhint')) field.setAttribute('enterkeyhint', idx < fields.length - 1 ? 'next' : 'send');
      field.addEventListener(
        'focus',
        () => {
          setFormFieldFocus(true);
          if (window.matchMedia('(max-width: 768px)').matches) {
            window.requestAnimationFrame(() => {
              try { field.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* ignore */ }
            });
          }
        },
        { passive: true }
      );
    });
    form.addEventListener('focusout', () => {
      window.setTimeout(() => {
        if (!form.contains(document.activeElement)) setFormFieldFocus(false);
      }, 0);
    });
  });
};
installMobileFormLayout();
installDeferredTurnstileF010();
installFormInlineValidation();

// F-022: Mark required (*) and optional (optional) on /contact and quick_need forms (Baymard guideline #686).
const DS_FIELD_MARK_REQUIRED = 'ds-field-mark-required';
const DS_FIELD_MARK_OPTIONAL = 'ds-field-mark-optional';
const dsEnsureFieldMarksVariantF022 = () => {
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bfield_marks_f022\b/.test(v)) {
      document.documentElement.setAttribute('data-ds-variant', v ? `${v} field_marks_f022` : 'field_marks_f022');
    }
  } catch { /* DOM unavailable */ }
};
const dsInsertFieldLegendF022 = (form) => {
  if (form.querySelector('.ds-field-legend')) return;
  const legend = document.createElement('p');
  legend.className = 'ds-field-legend';
  legend.innerHTML = 'Fields marked <span class="ds-field-mark-required" aria-hidden="true">*</span> are required. Optional fields are marked <span class="ds-field-mark-optional">(optional)</span>.';
  const note = form.querySelector('.form-selection-note');
  if (note && !note.hidden) note.insertAdjacentElement('afterend', legend);
  else {
    const honeypot = form.querySelector('input.hidden-field, input[name="website"].hidden-field');
    if (honeypot) honeypot.insertAdjacentElement('afterend', legend);
    else form.insertAdjacentElement('afterbegin', legend);
  }
};
const dsStripInlineOptionalText = (label) => {
  label.childNodes.forEach((node) => {
    if (node.nodeType !== Node.TEXT_NODE || !/\(optional\)/i.test(node.textContent)) return;
    node.textContent = node.textContent.replace(/\s*\(optional\)\s*/gi, ' ').replace(/\s+/g, ' ').trim();
    if (node.textContent) node.textContent += ' ';
    else label.removeChild(node);
  });
};
const dsMarkFieldLabelF022 = (label, field) => {
  if (!label || !field || field.type === 'hidden' || field.classList.contains('hidden-field')) return;
  const required = field.required || field.hasAttribute('required');
  if (required) {
    field.setAttribute('aria-required', 'true');
    if (!label.querySelector(`.${DS_FIELD_MARK_REQUIRED}`)) {
      const mark = document.createElement('span');
      mark.className = DS_FIELD_MARK_REQUIRED;
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '*';
      label.insertBefore(mark, field);
      label.insertBefore(document.createTextNode(' '), field);
    }
    return;
  }
  dsStripInlineOptionalText(label);
  if (!label.querySelector(`.${DS_FIELD_MARK_OPTIONAL}`)) {
    const mark = document.createElement('span');
    mark.className = DS_FIELD_MARK_OPTIONAL;
    mark.textContent = '(optional)';
    label.insertBefore(document.createTextNode(' '), field);
    label.insertBefore(mark, field);
  }
};
const dsMarkCheckboxLabelF022 = (label, checkbox) => {
  if (!label || !checkbox) return;
  const textSpan = label.querySelector(':scope > span');
  if (!textSpan) return;
  const required = checkbox.required || checkbox.hasAttribute('required');
  if (required) {
    checkbox.setAttribute('aria-required', 'true');
    if (!textSpan.querySelector(`.${DS_FIELD_MARK_REQUIRED}`)) {
      const mark = document.createElement('span');
      mark.className = DS_FIELD_MARK_REQUIRED;
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = ' *';
      textSpan.appendChild(mark);
    }
    return;
  }
  if (textSpan.querySelector(`.${DS_FIELD_MARK_OPTIONAL}`)) return;
  const mark = document.createElement('span');
  mark.className = DS_FIELD_MARK_OPTIONAL;
  mark.textContent = ' (optional)';
  textSpan.appendChild(mark);
};
const installFieldRequirementMarksF022 = () => {
  const forms = document.querySelectorAll('#contactForm, form[data-quick-form]');
  if (!forms.length) return;
  dsEnsureFieldMarksVariantF022();
  forms.forEach((form) => {
    if (form.dataset.dsFieldMarksF022) return;
    form.dataset.dsFieldMarksF022 = '1';
    dsInsertFieldLegendF022(form);
    form.querySelectorAll('label').forEach((label) => {
      const field = label.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not(.hidden-field), textarea, select');
      if (field) {
        dsMarkFieldLabelF022(label, field);
        return;
      }
      const cb = label.querySelector('input[type="checkbox"]');
      if (cb) dsMarkCheckboxLabelF022(label, cb);
    });
  });
};
installFieldRequirementMarksF022();

// F-025: Service-specific need label + placeholder on /contact when ?service= matches a paid deliverable (variant service_prompt_f025_*).
const DS_SERVICE_PROMPT_F025 = {
  'cost-review': {
    label: 'In one line, what cloud or LLM spend should we review?',
    placeholder: 'e.g. ~$12k/mo AWS + OpenAI; want ranked waste before renewal.',
    emptyMsg: 'Enter your cloud or LLM spend context in one line.'
  },
  'ai-readiness-report': {
    label: 'In one line, which AI use case should we assess?',
    placeholder: 'e.g. Support copilot on Zendesk; need go/no-go before Q2 build.',
    emptyMsg: 'Enter the AI use case you want assessed in one line.'
  },
  'ai-workflow-pilot': {
    label: 'In one line, which workflow should we pilot?',
    placeholder: 'e.g. Invoice triage; target 40% faster with human approval on outputs.',
    emptyMsg: 'Enter the workflow you want piloted in one line.'
  }
};
const dsSetLabelTextBeforeFieldF025 = (label, beforeNode, text) => {
  if (!label || !beforeNode) return;
  let n = label.firstChild;
  while (n && n !== beforeNode) {
    const next = n.nextSibling;
    if (n.nodeType === Node.TEXT_NODE) label.removeChild(n);
    n = next;
  }
  label.insertBefore(document.createTextNode(`${text} `), beforeNode);
};
const installServicePromptF025 = () => {
  const form = document.getElementById('contactForm');
  if (!form) return;
  const cfg = DS_SERVICE_PROMPT_F025[serviceQueryKey];
  const token = cfg ? `service_prompt_f025_${serviceQueryKey}` : 'service_prompt_f025_generic';
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(v)) {
      document.documentElement.setAttribute('data-ds-variant', v ? `${v} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (!cfg) return;
  const field = form.querySelector('input[name="businessProblem"]');
  if (!field) return;
  field.placeholder = cfg.placeholder;
  DS_FIELD_EMPTY_MSG.businessProblem = cfg.emptyMsg;
  const label = field.closest('label');
  if (!label) return;
  const anchor = label.querySelector(`.${DS_FIELD_MARK_REQUIRED}`) || field;
  dsSetLabelTextBeforeFieldF025(label, anchor, cfg.label);
};
installServicePromptF025();

// F-075: Focus first empty required field after service chip/note (variant contact_chip_focus_f075_*; pairs F-055).
const DS_CONTACT_CHIP_FOCUS_F075_SESSION = 'dsContactChipFocusArmF075';
const dsContactChipFocusArmF075 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_CONTACT_CHIP_FOCUS_F075_SESSION);
    if (cached === 'focus' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(12, 14), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'focus' : 'control';
  try { window.sessionStorage.setItem(DS_CONTACT_CHIP_FOCUS_F075_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsFirstEmptyRequiredFieldF075 = (form) => {
  if (!form) return null;
  const fields = form.querySelectorAll(
    'input[required]:not([type=hidden]):not([type=checkbox]), textarea[required], select[required]'
  );
  for (const field of fields) {
    try {
      if (field.disabled || field.closest('[hidden]')) continue;
      const style = window.getComputedStyle(field);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
    } catch { /* ignore */ }
    if (!String(field.value || '').trim()) return field;
  }
  return null;
};

// F-055: Visible service confirmation chip + focus matched need field on /contact?service= (variant contact_service_chip_f055_*).
const DS_SERVICE_CHIP_META_F055 = {
  'cost-review': {
    label: 'Cloud & AI Cost Review',
    inr: '₹24,999',
    usd: '$499',
    days: '5 working days'
  },
  'ai-readiness-report': {
    label: 'AI Readiness Report',
    inr: '₹29,999',
    usd: '$799',
    days: '7 working days'
  },
  'ai-workflow-pilot': {
    label: 'AI Workflow Pilot',
    inr: '₹74,999',
    usd: '$1,800',
    days: '3 to 4 weeks'
  }
};
const DS_CONTACT_SERVICE_CHIP_F055_SESSION = 'dsContactServiceChipArmF055';
const dsContactServiceChipArmF055 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_CONTACT_SERVICE_CHIP_F055_SESSION);
    if (cached === 'chip' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(6, 8), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'chip' : 'control';
  try { window.sessionStorage.setItem(DS_CONTACT_SERVICE_CHIP_F055_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsContactServiceChipVariantTokenF055 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/contact' || !DS_PAID_CONTACT_SERVICE_KEYS.includes(serviceQueryKey)) return '';
  return `contact_service_chip_f055_${dsContactServiceChipArmF055()}`;
};
const installContactServiceChipF055 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/contact' || !DS_PAID_CONTACT_SERVICE_KEYS.includes(serviceQueryKey)) return;
  const arm = dsContactServiceChipArmF055();
  const token = `contact_service_chip_f055_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!new RegExp(`\\b${token}\\b`).test(v)) {
      document.documentElement.setAttribute('data-ds-variant', v ? `${v} ${token}` : token);
    }
  } catch { /* ignore */ }
  const meta = DS_SERVICE_CHIP_META_F055[serviceQueryKey];
  const form = document.getElementById('contactForm');
  const note = formSelectionNote;
  if (!meta || !note) return;
  note.hidden = false;
  if (arm === 'control') {
    note.className = 'form-selection-note';
    note.textContent = `You are enquiring about the ${meta.label}. Prices on /pricing.`;
    return;
  }
  note.className = 'form-selection-note contact-service-chip-f055';
  note.setAttribute('role', 'status');
  const kicker = dsContactReferrerChipLineF079 || 'Your enquiry is matched to';
  note.innerHTML = `<span class="contact-service-chip-inner">
<span class="contact-service-chip-kicker">${kicker}</span>
<strong class="contact-service-chip-title">${meta.label}</strong>
<span class="contact-service-chip-price price-val" data-ds-inr="${meta.inr}" data-ds-usd="${meta.usd}">${meta.inr} / ${meta.usd}</span>
<span class="contact-service-chip-time">${meta.days} · fixed price (invoice currency per company country)</span>
</span>
<a class="contact-service-chip-change" href="/pricing">Choose a different service</a>`;
  const need = form && form.querySelector('input[name="businessProblem"]');
  if (need && document.location.hash === '#lead-form' && dsContactChipFocusArmF075() !== 'focus') {
    window.requestAnimationFrame(() => {
      try {
        need.focus({ preventScroll: true });
        need.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } catch { /* ignore */ }
    });
  }
};
installContactServiceChipF055();

const installContactChipFocusF075 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/contact' || !DS_PAID_CONTACT_SERVICE_KEYS.includes(serviceQueryKey)) return;
  const arm = dsContactChipFocusArmF075();
  const token = `contact_chip_focus_f075_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bcontact_chip_focus_f075_(focus|control)\b/.test(v)) {
      const stripped = v.replace(/\bcontact_chip_focus_f075\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'focus') return;
  const form = document.getElementById('contactForm');
  if (!form || form.dataset.dsStart) return;
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.requestAnimationFrame(() => {
    const field = dsFirstEmptyRequiredFieldF075(form);
    if (!field) return;
    try {
      field.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
    } catch { /* ignore */ }
    window.setTimeout(() => {
      if (form.dataset.dsStart) return;
      try {
        field.focus({ preventScroll: true });
        trackEvent('contact_chip_focus_path', {
          variant: token,
          form_name: form.id || 'contactForm',
          page_path: path,
          service: serviceQueryKey,
        });
      } catch { /* ignore */ }
    }, reduce ? 0 : 380);
  });
};
installContactChipFocusF075();

// F-024: Inline 3-field enquiry on /cloud-ai-cost-review vs redirect-only control (variant inline_form_f024_*).
const DS_INLINE_FORM_F024_SESSION = 'dsInlineFormArmF024';
const dsInlineFormArmF024 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_FORM_F024_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(2, 4), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_FORM_F024_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installInlineFormAbF024 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/cloud-ai-cost-review') return;
  const arm = dsInlineFormArmF024();
  const token = `inline_form_f024_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_form_f024_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_form_f024\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const panel = document.querySelector('[data-ds-f024-panel]');
  const form = document.getElementById('costReviewInlineForm');
  if (panel) panel.hidden = false;
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  document.querySelectorAll('a[href="/contact?service=cost-review#lead-form"][data-track="click_service_cost-review"]:not([data-ds-f081-enquiry="1"])').forEach((link) => {
    link.setAttribute('href', '#cost-review-enquiry-f024');
    link.setAttribute('data-ds-f024-scroll', '1');
  });
  const nextBlock = document.getElementById('what-happens-next');
  if (nextBlock) {
    const firstStep = nextBlock.querySelector('ol li');
    if (firstStep) {
      firstStep.innerHTML = 'You complete the short enquiry on this page (three fields, consent unticked; see <a href="/privacy">how enquiry data is used</a>).';
    }
  }
};
installInlineFormAbF024();

// F-030: Inline 3-field enquiry on /ai-readiness-report vs redirect-only control (variant inline_form_f030_*).
const DS_INLINE_FORM_F030_SESSION = 'dsInlineFormArmF030';
const dsInlineFormArmF030 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_FORM_F030_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(4, 6), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_FORM_F030_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installInlineFormAbF030 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-readiness-report') return;
  const arm = dsInlineFormArmF030();
  const token = `inline_form_f030_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_form_f030_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_form_f030\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const panel = document.querySelector('[data-ds-f030-panel]');
  const form = document.getElementById('readinessReportInlineForm');
  if (panel) panel.hidden = false;
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  document.querySelectorAll('a[href="/contact?service=ai-readiness-report#lead-form"][data-track="click_service_ai-readiness-report"]:not([data-ds-f080-enquiry="1"])').forEach((link) => {
    link.setAttribute('href', '#readiness-report-enquiry-f030');
    link.setAttribute('data-ds-f030-scroll', '1');
  });
  const nextBlock = document.getElementById('what-happens-next');
  if (nextBlock) {
    const firstStep = nextBlock.querySelector('ol li');
    if (firstStep) {
      firstStep.innerHTML = 'You complete the short enquiry on this page (three fields, consent unticked; see <a href="/privacy">how enquiry data is used</a>).';
    }
  }
};
installInlineFormAbF030();

// F-032: Inline 3-field enquiry on /ai-workflow-pilot vs redirect-only control (variant inline_form_f032_*).
const DS_INLINE_FORM_F032_SESSION = 'dsInlineFormArmF032';
const dsInlineFormArmF032 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_FORM_F032_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(8, 10), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_FORM_F032_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installInlineFormAbF032 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-workflow-pilot') return;
  const arm = dsInlineFormArmF032();
  const token = `inline_form_f032_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_form_f032_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_form_f032\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const panel = document.querySelector('[data-ds-f032-panel]');
  const form = document.getElementById('workflowPilotInlineForm');
  if (panel) panel.hidden = false;
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  document.querySelectorAll('a[href="/contact?service=ai-workflow-pilot#lead-form"][data-track="click_service_ai-workflow-pilot"]').forEach((link) => {
    link.setAttribute('href', '#workflow-pilot-enquiry-f032');
    link.setAttribute('data-ds-f032-scroll', '1');
  });
  const nextBlock = document.getElementById('what-happens-next');
  if (nextBlock) {
    const firstStep = nextBlock.querySelector('ol li');
    if (firstStep) {
      firstStep.innerHTML = 'You complete the short enquiry on this page (three fields, consent unticked; see <a href="/privacy">how enquiry data is used</a>).';
    }
  }
};
installInlineFormAbF032();

// F-042: Inline 3-field enquiry on FinOps comparison hubs vs redirect-only control (variant inline_form_f042_*).
const DS_INLINE_FORM_F042_PATHS = {
  '/cloudability-alternatives': {
    formId: 'cloudabilityAlternativesInlineForm',
    anchor: '#cloudability-enquiry-f042',
  },
  '/aws-cost-explorer-alternatives': {
    formId: 'awsCostExplorerAlternativesInlineForm',
    anchor: '#aws-cost-explorer-enquiry-f042',
  },
};
const DS_INLINE_FORM_F042_SESSION = 'dsInlineFormArmF042';
const dsInlineFormArmF042 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_FORM_F042_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_FORM_F042_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installInlineFormAbF042 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  const cfg = DS_INLINE_FORM_F042_PATHS[path];
  if (!cfg) return;
  const arm = dsInlineFormArmF042();
  const token = `inline_form_f042_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_form_f042_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_form_f042\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const panel = document.querySelector('[data-ds-f042-panel]');
  const form = document.getElementById(cfg.formId);
  if (panel) panel.hidden = false;
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  document.querySelectorAll('a[data-ds-f042-enquiry="1"]').forEach((link) => {
    link.setAttribute('href', cfg.anchor);
    link.setAttribute('data-ds-f042-scroll', '1');
  });
  const stickyPrimary = document.querySelector('.ds-sticky-cta [data-ds-sticky-primary]');
  if (stickyPrimary && dsAltStickyArmF051() === 'priced') {
    stickyPrimary.setAttribute('href', cfg.anchor);
    stickyPrimary.setAttribute('data-ds-f042-scroll', '1');
  }
};
const installAltStickyAbF051 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (!DS_ALT_STICKY_F051_PATHS.has(path)) return;
  const arm = dsAltStickyArmF051();
  const token = `alt_sticky_f051_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\balt_sticky_f051_(priced|control)\b/.test(v)) {
      const stripped = v.replace(/\balt_sticky_f051\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
};
installAltStickyAbF051();

// F-029: Stamp outcome_cta_f029_* on RBI + DPDP HTML variant for GA4 segmentation.
const installOutcomeCtaAbF029 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (!DS_OUTCOME_CTA_F029_PATHS.has(path)) return;
  const arm = dsOutcomeCtaArmF029();
  const token = `outcome_cta_f029_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\boutcome_cta_f029_(outcome|control)\b/.test(v)) {
      const stripped = v.replace(/\boutcome_cta_f029\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
};
installOutcomeCtaAbF029();

// F-066: Honest dual priced-service strip at end of RBI + DPDP free pages (variant free_resource_strip_f066_*).
const DS_FREE_RESOURCE_STRIP_F066_PATHS = new Set(['/rbi-free-ai-implementation-checklist', '/dpdp-rules-ai-compliance-nbfc']);
const DS_FREE_RESOURCE_STRIP_F066_SESSION = 'dsFreeResourceStripArmF066';
const dsFreeResourceStripArmF066 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_FREE_RESOURCE_STRIP_F066_SESSION);
    if (cached === 'strip' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'strip' : 'control';
  try { window.sessionStorage.setItem(DS_FREE_RESOURCE_STRIP_F066_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsFreeResourceUtmCampaignF066 = (path) => (path.includes('rbi-free') ? 'rbi_checklist' : 'dpdp_checklist');
const dsFreeResourceContactHrefF066 = (serviceKey, path) => {
  const camp = dsFreeResourceUtmCampaignF066(path);
  return `/contact?service=${encodeURIComponent(serviceKey)}&utm_source=free_resource&utm_campaign=${camp}#lead-form`;
};
const installFreeResourceStripF066 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (!DS_FREE_RESOURCE_STRIP_F066_PATHS.has(path)) return;
  const arm = dsFreeResourceStripArmF066();
  const token = `free_resource_strip_f066_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bfree_resource_strip_f066_(strip|control)\b/.test(v)) {
      const stripped = v.replace(/\bfree_resource_strip_f066\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'strip') return;
  const host = document.querySelector('[data-ds-f066-control-cta]');
  if (!host) return;
  host.hidden = true;
  const section = document.createElement('section');
  section.className = 'section section-tight';
  section.setAttribute('data-ds-free-resource-strip-f066', '1');
  const lead = path.includes('rbi-free')
    ? 'Free checklist above stays open—paid services are optional fixed-fee deliverables with accountable owner Rajiv DG.'
    : 'Free DPDP mapping above stays open—these are separate fixed-fee services if you want a written readiness pack.';
  section.innerHTML = `<div class="container ds-free-resource-strip">
    <p class="eyebrow">Fixed-price services · nothing gated</p>
    <h2 class="section-title smaller">Need a written deliverable after the checklist?</h2>
    <p class="fine">${lead} Display prices toggle with currency on <a href="/pricing">pricing</a>; invoice currency follows your company country.</p>
    <div class="ds-free-resource-strip-grid cards">
      <article class="card">
        <h3>Cloud &amp; AI Cost Review</h3>
        <p><span class="price-val" data-ds-inr="₹24,999" data-ds-usd="$499">₹24,999 / $499</span> · 5 working days</p>
        <p class="fine">Billing export only—ranked cloud and LLM waste with evidence per finding.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="${dsFreeResourceContactHrefF066('cost-review', path)}" data-ds-f066-enquiry="cost-review">Start cost review enquiry</a>
          <a class="btn btn-secondary" href="/cloud-ai-cost-review">Service page</a>
        </div>
      </article>
      <article class="card">
        <h3>AI Readiness Report</h3>
        <p><span class="price-val" data-ds-inr="₹29,999" data-ds-usd="$799">₹29,999 / $799</span> · 7 working days</p>
        <p class="fine">Written recommendation, risks and implementation brief for one AI workflow—maps to governance / DPDP evidence gaps.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="${dsFreeResourceContactHrefF066('ai-readiness-report', path)}" data-ds-f066-enquiry="ai-readiness-report">Start readiness enquiry</a>
          <a class="btn btn-secondary" href="/ai-readiness-report">Service page</a>
        </div>
      </article>
    </div>
  </div>`;
  host.parentNode.insertBefore(section, host);
  section.querySelectorAll('a[data-ds-f066-enquiry]').forEach((link) => {
    link.addEventListener('click', () => {
      trackEvent('click_free_resource_enquiry', {
        service: link.getAttribute('data-ds-f066-enquiry') || '',
        source_path: path,
        utm_campaign: dsFreeResourceUtmCampaignF066(path)
      });
    });
  });
};
installFreeResourceStripF066();

installInlineFormAbF042();

// F-078: Inline 3-field cost-review enquiry on AWS cost optimization hub (variant inline_aws_hub_f078_*).
const DS_INLINE_AWS_HUB_F078_PATH = '/aws-cost-optimization';
const DS_INLINE_AWS_HUB_F078_ANCHOR = '#aws-cost-optimization-enquiry-f078';
const DS_INLINE_AWS_HUB_F078_SESSION = 'dsInlineAwsHubArmF078';
const dsInlineAwsHubArmF078 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_AWS_HUB_F078_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(8, 10), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_AWS_HUB_F078_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installInlineFormAbF078 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== DS_INLINE_AWS_HUB_F078_PATH) return;
  const arm = dsInlineAwsHubArmF078();
  const token = `inline_aws_hub_f078_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_aws_hub_f078_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_aws_hub_f078\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const panel = document.querySelector('[data-ds-f078-panel]');
  const form = document.getElementById('awsCostOptimizationInlineForm');
  if (panel) panel.hidden = false;
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  document.querySelectorAll('a[data-ds-f078-enquiry="1"]').forEach((link) => {
    link.setAttribute('href', DS_INLINE_AWS_HUB_F078_ANCHOR);
    link.setAttribute('data-ds-f078-scroll', '1');
  });
  const stickyPrimary = document.querySelector('.ds-sticky-cta [data-ds-sticky-primary]');
  if (stickyPrimary) {
    stickyPrimary.setAttribute('href', DS_INLINE_AWS_HUB_F078_ANCHOR);
    stickyPrimary.setAttribute('data-ds-f078-scroll', '1');
  }
};
installInlineFormAbF078();

// F-080: Inline 3-field readiness enquiry on /ai-readiness-report (variant inline_readiness_hub_f080_*; mirrors F-078 hub pattern).
const DS_INLINE_READINESS_HUB_F080_PATH = '/ai-readiness-report';
const DS_INLINE_READINESS_HUB_F080_ANCHOR = '#ai-readiness-report-enquiry-f080';
const DS_INLINE_READINESS_HUB_F080_SESSION = 'dsInlineReadinessHubArmF080';
const dsInlineReadinessHubArmF080 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_READINESS_HUB_F080_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_READINESS_HUB_F080_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installInlineFormAbF080 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== DS_INLINE_READINESS_HUB_F080_PATH) return;
  const arm = dsInlineReadinessHubArmF080();
  const token = `inline_readiness_hub_f080_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_readiness_hub_f080_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_readiness_hub_f080\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const panel = document.querySelector('[data-ds-f080-panel]');
  const f030Panel = document.querySelector('[data-ds-f030-panel]');
  const form = document.getElementById('aiReadinessReportInlineFormF080');
  if (panel) panel.hidden = false;
  if (f030Panel) f030Panel.hidden = true;
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  document.querySelectorAll('a[data-ds-f080-enquiry="1"]').forEach((link) => {
    link.setAttribute('href', DS_INLINE_READINESS_HUB_F080_ANCHOR);
    link.setAttribute('data-ds-f080-scroll', '1');
  });
  const stickyPrimary = document.querySelector('.ds-sticky-cta [data-ds-sticky-primary]');
  if (stickyPrimary) {
    stickyPrimary.setAttribute('href', DS_INLINE_READINESS_HUB_F080_ANCHOR);
    stickyPrimary.setAttribute('data-ds-f080-scroll', '1');
  }
  const nextBlock = document.getElementById('what-happens-next');
  if (nextBlock) {
    const firstStep = nextBlock.querySelector('ol li');
    if (firstStep) {
      firstStep.innerHTML = 'You complete the short enquiry on this page (three fields, consent unticked; see <a href="/privacy">how enquiry data is used</a>).';
    }
  }
};
installInlineFormAbF080();

// F-081: Inline 3-field cost-review enquiry on /cloud-ai-cost-review (variant inline_cost_review_f081_*; mirrors F-078 hub pattern).
const DS_INLINE_COST_REVIEW_F081_PATH = '/cloud-ai-cost-review';
const DS_INLINE_COST_REVIEW_F081_ANCHOR = '#cost-review-enquiry-f081';
const DS_INLINE_COST_REVIEW_F081_SESSION = 'dsInlineCostReviewArmF081';
const dsInlineCostReviewArmF081 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_COST_REVIEW_F081_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(14, 16), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_COST_REVIEW_F081_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installInlineFormAbF081 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== DS_INLINE_COST_REVIEW_F081_PATH) return;
  const arm = dsInlineCostReviewArmF081();
  const token = `inline_cost_review_f081_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_cost_review_f081_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_cost_review_f081\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const panel = document.querySelector('[data-ds-f081-panel]');
  const f024Panel = document.querySelector('[data-ds-f024-panel]');
  const form = document.getElementById('cloudAiCostReviewInlineFormF081');
  if (panel) panel.hidden = false;
  if (f024Panel) f024Panel.hidden = true;
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  document.querySelectorAll('a[data-ds-f081-enquiry="1"]').forEach((link) => {
    link.setAttribute('href', DS_INLINE_COST_REVIEW_F081_ANCHOR);
    link.setAttribute('data-ds-f081-scroll', '1');
  });
  const stickyPrimary = document.querySelector('.ds-sticky-cta [data-ds-sticky-primary]');
  if (stickyPrimary) {
    stickyPrimary.setAttribute('href', DS_INLINE_COST_REVIEW_F081_ANCHOR);
    stickyPrimary.setAttribute('data-ds-f081-scroll', '1');
  }
  const nextBlock = document.getElementById('what-happens-next');
  if (nextBlock) {
    const firstStep = nextBlock.querySelector('ol li');
    if (firstStep) {
      firstStep.innerHTML = 'You complete the short enquiry on this page (three fields, consent unticked; see <a href="/privacy">how enquiry data is used</a>).';
    }
  }
};
installInlineFormAbF081();

// F-082: Inline 3-field cost-review enquiry on /research/finops-export-review-scope-2026 (variant inline_research_f082_*; mirrors F-078).
const DS_INLINE_RESEARCH_F082_PATH = '/research/finops-export-review-scope-2026';
const DS_INLINE_RESEARCH_F082_ANCHOR = '#finops-export-scope-enquiry-f082';
const DS_INLINE_RESEARCH_F082_SESSION = 'dsInlineResearchArmF082';
const dsInlineResearchArmF082 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_RESEARCH_F082_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(4, 6), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_RESEARCH_F082_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installInlineFormAbF082 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== DS_INLINE_RESEARCH_F082_PATH) return;
  const arm = dsInlineResearchArmF082();
  const token = `inline_research_f082_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_research_f082_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_research_f082\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const panel = document.querySelector('[data-ds-f082-panel]');
  const form = document.getElementById('finopsExportScopeInlineFormF082');
  if (panel) panel.hidden = false;
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  document.querySelectorAll('a[data-ds-f082-enquiry="1"]').forEach((link) => {
    link.setAttribute('href', DS_INLINE_RESEARCH_F082_ANCHOR);
    link.setAttribute('data-ds-f082-scroll', '1');
  });
};
installInlineFormAbF082();

// F-086: Method section to F-082 inline jump on FinOps export research (variant research_methodology_f086_*).
const DS_RESEARCH_METHODLOGY_F086_PATH = '/research/finops-export-review-scope-2026';
const DS_RESEARCH_METHODLOGY_F086_ANCHOR = '#finops-export-scope-enquiry-f082';
const DS_RESEARCH_METHODLOGY_F086_SESSION = 'dsResearchMethodologyJumpArmF086';
const dsResearchMethodologyJumpArmF086 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_RESEARCH_METHODLOGY_F086_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_RESEARCH_METHODLOGY_F086_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installResearchMethodologyInlineJumpF086 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== DS_RESEARCH_METHODLOGY_F086_PATH) return;
  const arm = dsResearchMethodologyJumpArmF086();
  const token = `research_methodology_f086_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bresearch_methodology_f086_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\bresearch_methodology_f086\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'show' || dsInlineResearchArmF082() !== 'inline') return;
  const cue = document.querySelector('[data-ds-f086-cue]');
  if (cue) cue.hidden = false;
  document.querySelectorAll('a[data-ds-f086-jump="1"]').forEach((link) => {
    link.setAttribute('href', DS_RESEARCH_METHODLOGY_F086_ANCHOR);
    if (link.dataset.dsF086JumpWired) return;
    link.dataset.dsF086JumpWired = '1';
    link.addEventListener('click', () => {
      trackEvent('click_research_methodology_inline_jump', {
        page_path: path,
        service: 'cost-review',
        source: 'methodology_cue',
      });
    });
  });
};
installResearchMethodologyInlineJumpF086();

// F-077: Scope-honesty strip above inline F-042 forms on FinOps hubs (variant alt_scope_trust_f077_*).
const DS_ALT_SCOPE_TRUST_F077_PATHS = new Set(['/cloudability-alternatives', '/aws-cost-explorer-alternatives']);
const DS_ALT_SCOPE_TRUST_F077_SESSION = 'dsAltScopeTrustArmF077';
const dsAltScopeTrustArmF077 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_ALT_SCOPE_TRUST_F077_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(12, 14), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_ALT_SCOPE_TRUST_F077_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installAltScopeTrustF077 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (!DS_ALT_SCOPE_TRUST_F077_PATHS.has(path)) return;
  const arm = dsAltScopeTrustArmF077();
  const token = `alt_scope_trust_f077_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\balt_scope_trust_f077_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\balt_scope_trust_f077\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'show' || dsInlineFormArmF042() !== 'inline') return;
  document.querySelectorAll('[data-ds-f077-scope]').forEach((el) => { el.hidden = false; });
};
installAltScopeTrustF077();

// F-084: Verdict-to-inline scroll cue on AWS CE alternatives hub (variant alt_verdict_inline_f084_*).
const DS_ALT_VERDICT_INLINE_F084_PATH = '/aws-cost-explorer-alternatives';
const DS_ALT_VERDICT_INLINE_F084_ANCHOR = '#aws-cost-explorer-enquiry-f042';
const DS_ALT_VERDICT_INLINE_F084_SESSION = 'dsAltVerdictInlineArmF084';
const dsAltVerdictInlineArmF084 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_ALT_VERDICT_INLINE_F084_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(6, 8), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_ALT_VERDICT_INLINE_F084_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installAltVerdictInlineF084 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== DS_ALT_VERDICT_INLINE_F084_PATH) return;
  const arm = dsAltVerdictInlineArmF084();
  const token = `alt_verdict_inline_f084_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\balt_verdict_inline_f084_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\balt_verdict_inline_f084\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'show' || dsInlineFormArmF042() !== 'inline') return;
  const cue = document.querySelector('[data-ds-f084-cue]');
  if (cue) cue.hidden = false;
  document.querySelectorAll('a[data-ds-f084-jump="1"]').forEach((link) => {
    link.setAttribute('href', DS_ALT_VERDICT_INLINE_F084_ANCHOR);
    if (link.dataset.dsF084JumpWired) return;
    link.dataset.dsF084JumpWired = '1';
    link.addEventListener('click', () => {
      trackEvent('click_alt_verdict_inline_jump', {
        page_path: path,
        service: 'cost-review',
        source: 'verdict_cue',
      });
    });
  });
};
installAltVerdictInlineF084();

// F-050: On /pricing inline arm, route priced CTAs to on-page 3-field form (synced with chooser via F-027).
const installInlineFormAbF050 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/pricing') return;
  const arm = dsInlineFormArmF050();
  const token = `inline_pricing_f050_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_pricing_f050_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_pricing_f050\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const form = document.getElementById('pricingInlineForm');
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  const rewire = (selector, serviceKey) => {
    document.querySelectorAll(selector).forEach((link) => {
      link.setAttribute('href', DS_PRICING_INLINE_ANCHOR_F050);
      link.setAttribute('data-ds-f050-scroll', '1');
      if (serviceKey) link.dataset.dsF050ServiceKey = serviceKey;
    });
  };
  rewire('a[href="/contact?service=cost-review#lead-form"][data-track="click_service_cost-review"]', 'cost-review');
  rewire('a[href="/contact?service=ai-readiness-report#lead-form"][data-track="click_service_ai-readiness-report"]', 'ai-readiness-report');
  rewire('a[href="/contact?service=ai-workflow-pilot#lead-form"][data-track="click_service_ai-workflow-pilot"]', 'ai-workflow-pilot');
  document.querySelectorAll('a[data-ds-f050-full-contact]').forEach((link) => {
    const sk = String(form && form.dataset.dsServiceKey ? form.dataset.dsServiceKey : 'cost-review');
    link.setAttribute('href', DS_PRICING_CONTACT_F050[sk] || '/contact#lead-form');
  });
  if (dsPricingStickyBarF038) dsApplyPricingStickyF038(dsPricingStickyBarF038, dsPricingStickyChooserKeyF038 || 'cost');
  dsWirePricingInlineScrollF050();
};
installInlineFormAbF050();

// F-074: On /pricing inline arm, map URL hash (#cost-review, #readiness, #pilot) to F-027 quick-need service match (variant pricing_hash_sync_f074_*).
const DS_PRICING_HASH_SYNC_F074_SESSION = 'dsPricingHashSyncF074Arm';
const DS_PRICING_HASH_TO_CHOOSER_F074 = {
  'cost-review': 'cost',
  readiness: 'readiness',
  pilot: 'pilot',
};
const dsPricingHashSyncArmF074 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_PRICING_HASH_SYNC_F074_SESSION);
    if (cached === 'sync' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(1, 3), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'sync' : 'control';
  try { window.sessionStorage.setItem(DS_PRICING_HASH_SYNC_F074_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsParsePricingServiceHashF074 = () => {
  const raw = String(window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
  if (!raw || raw === 'pricing-quick-need' || raw === 'pricing-inline-enquiry-f050') return null;
  return DS_PRICING_HASH_TO_CHOOSER_F074[raw] ? raw : null;
};
const dsApplyPricingHashSyncF074 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/pricing') return;
  if (dsPricingHashSyncArmF074() !== 'sync') return;
  if (dsInlineFormArmF050() !== 'inline') return;
  const hashKey = dsParsePricingServiceHashF074();
  if (!hashKey) return;
  const chooserKey = DS_PRICING_HASH_TO_CHOOSER_F074[hashKey];
  if (!chooserKey) return;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bpricing_hash_sync_f074_sync\b/.test(v)) {
      document.documentElement.setAttribute('data-ds-variant', v ? `${v} pricing_hash_sync_f074_sync` : 'pricing_hash_sync_f074_sync');
    }
  } catch { /* ignore */ }
  dsApplyChooserQuickNeedF027(chooserKey);
};
const installPricingHashSyncF074 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/pricing') return;
  const arm = dsPricingHashSyncArmF074();
  const token = `pricing_hash_sync_f074_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bpricing_hash_sync_f074_(sync|control)\b/.test(v)) {
      const stripped = v.replace(/\bpricing_hash_sync_f074\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  dsApplyPricingHashSyncF074();
  window.addEventListener('hashchange', () => { dsApplyPricingHashSyncF074(); });
};

// F-031: Honest one-line contact CTA after governance checklist planner CSV/JSON download (variant post_download_cta_f031_*).
const DS_POST_DOWNLOAD_CTA_F031_SESSION = 'dsPostDownloadCtaArmF031';
const dsPostDownloadCtaArmF031 = () => {
  if (dsTrackingOptedOut()) return 'hide';
  try {
    const cached = window.sessionStorage.getItem(DS_POST_DOWNLOAD_CTA_F031_SESSION);
    if (cached === 'show' || cached === 'hide') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(6, 8), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'hide';
  try { window.sessionStorage.setItem(DS_POST_DOWNLOAD_CTA_F031_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installPostDownloadCtaF031 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/proof-assets/responsible-ai-governance-checklist') return;
  const arm = dsPostDownloadCtaArmF031();
  const token = `post_download_cta_f031_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bpost_download_cta_f031_(show|hide)\b/.test(v)) {
      const stripped = v.replace(/\bpost_download_cta_f031\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  const cta = document.querySelector('[data-ds-f031-cta]');
  if (!cta || arm !== 'show') return;
  const contact = cta.querySelector('[data-ds-f031-contact]');
  if (contact && !contact.dataset.dsF031Wired) {
    contact.dataset.dsF031Wired = '1';
    contact.addEventListener('click', () => trackEvent('click_contact_form', {
      event_label: 'governance_checklist_post_download',
      link_url: contact.getAttribute('href') || ''
    }));
  }
  window.dsOnGovernancePlanDownload = (format) => {
    if (!cta || cta.hidden === false) return;
    cta.hidden = false;
    trackEvent('checklist_plan_download', {
      event_label: String(format || 'file'),
      source_path: path
    });
  };
};
installPostDownloadCtaF031();

// F-039: Above-fold FinOps cost-review enquiry line on governance checklist (variant checklist_cost_f039_*).
const DS_CHECKLIST_COST_F039_SESSION = 'dsChecklistCostArmF039';
const dsChecklistCostArmF039 = () => {
  if (dsTrackingOptedOut()) return 'hide';
  try {
    const cached = window.sessionStorage.getItem(DS_CHECKLIST_COST_F039_SESSION);
    if (cached === 'show' || cached === 'hide') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(8, 10), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'hide';
  try { window.sessionStorage.setItem(DS_CHECKLIST_COST_F039_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installChecklistCostCtaF039 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/proof-assets/responsible-ai-governance-checklist') return;
  const arm = dsChecklistCostArmF039();
  const token = `checklist_cost_f039_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bchecklist_cost_f039_(show|hide)\b/.test(v)) {
      const stripped = v.replace(/\bchecklist_cost_f039\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  const cta = document.querySelector('[data-ds-f039-cta]');
  if (!cta || arm !== 'show') return;
  cta.hidden = false;
  const contact = cta.querySelector('[data-ds-f039-contact]');
  if (contact && !contact.dataset.dsF039Wired) {
    contact.dataset.dsF039Wired = '1';
    contact.addEventListener('click', () => trackEvent('click_contact_form', {
      event_label: 'governance_checklist_hero_finops_cost',
      link_url: contact.getAttribute('href') || ''
    }));
  }
};
installChecklistCostCtaF039();

// F-053: Persistent hero AI Readiness enquiry beside F-039 cost arm (variant checklist_readiness_f053_*).
const DS_CHECKLIST_READINESS_F053_SESSION = 'dsChecklistReadinessArmF053';
const dsChecklistReadinessArmF053 = () => {
  if (dsTrackingOptedOut()) return 'hide';
  try {
    const cached = window.sessionStorage.getItem(DS_CHECKLIST_READINESS_F053_SESSION);
    if (cached === 'show' || cached === 'hide') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'hide';
  try { window.sessionStorage.setItem(DS_CHECKLIST_READINESS_F053_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installChecklistReadinessCtaF053 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/proof-assets/responsible-ai-governance-checklist') return;
  const arm = dsChecklistReadinessArmF053();
  const token = `checklist_readiness_f053_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bchecklist_readiness_f053_(show|hide)\b/.test(v)) {
      const stripped = v.replace(/\bchecklist_readiness_f053\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  const cta = document.querySelector('[data-ds-f053-cta]');
  if (!cta || arm !== 'show') return;
  cta.hidden = false;
  const contact = cta.querySelector('[data-ds-f053-contact]');
  if (contact && !contact.dataset.dsF053Wired) {
    contact.dataset.dsF053Wired = '1';
    contact.addEventListener('click', () => trackEvent('click_checklist_readiness_enquiry', {
      event_label: 'governance_checklist_hero_readiness',
      service: 'readiness',
      link_url: contact.getAttribute('href') || ''
    }));
  }
};
installChecklistReadinessCtaF053();

// F-065: Above-fold scorecard self-check strip on governance checklist (variant checklist_scorecard_f065_*).
const DS_CHECKLIST_SCORECARD_F065_SESSION = 'dsChecklistScorecardArmF065';
const dsChecklistScorecardArmF065 = () => {
  if (dsTrackingOptedOut()) return 'hide';
  try {
    const cached = window.sessionStorage.getItem(DS_CHECKLIST_SCORECARD_F065_SESSION);
    if (cached === 'show' || cached === 'hide') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(14, 16), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'hide';
  try { window.sessionStorage.setItem(DS_CHECKLIST_SCORECARD_F065_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installChecklistScorecardStripF065 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/proof-assets/responsible-ai-governance-checklist') return;
  const arm = dsChecklistScorecardArmF065();
  const token = `checklist_scorecard_f065_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bchecklist_scorecard_f065_(show|hide)\b/.test(v)) {
      const stripped = v.replace(/\bchecklist_scorecard_f065\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  const strip = document.querySelector('[data-ds-f065-strip]');
  if (!strip || arm !== 'show') return;
  strip.hidden = false;
  const link = strip.querySelector('[data-ds-f065-scorecard]');
  if (link && !link.dataset.dsF065Wired) {
    link.dataset.dsF065Wired = '1';
    link.addEventListener('click', () => trackEvent('click_checklist_scorecard_hop', {
      event_label: 'governance_checklist_scorecard_strip',
      link_url: link.getAttribute('href') || '',
      variant: token
    }));
  }
};
installChecklistScorecardStripF065();

// F-054: Inline 3-field readiness enquiry at end of governance checklist vs redirect control (variant inline_checklist_f054_*).
const DS_INLINE_CHECKLIST_F054_PATH = '/proof-assets/responsible-ai-governance-checklist';
const DS_INLINE_CHECKLIST_F054_ANCHOR = '#governance-checklist-enquiry-f054';
const DS_INLINE_CHECKLIST_F054_SESSION = 'dsInlineChecklistArmF054';
const dsInlineChecklistArmF054 = () => {
  if (dsTrackingOptedOut()) return 'redirect';
  try {
    const cached = window.sessionStorage.getItem(DS_INLINE_CHECKLIST_F054_SESSION);
    if (cached === 'inline' || cached === 'redirect') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(14, 16), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'inline' : 'redirect';
  try { window.sessionStorage.setItem(DS_INLINE_CHECKLIST_F054_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installInlineFormAbF054 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== DS_INLINE_CHECKLIST_F054_PATH) return;
  const arm = dsInlineChecklistArmF054();
  const token = `inline_checklist_f054_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\binline_checklist_f054_(inline|redirect)\b/.test(v)) {
      const stripped = v.replace(/\binline_checklist_f054\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'inline') return;
  const panel = document.querySelector('[data-ds-f054-panel]');
  const form = document.getElementById('governanceChecklistInlineForm');
  if (panel) panel.hidden = false;
  if (form && !form.dataset.dsFieldMarksF022) installFieldRequirementMarksF022();
  document.querySelectorAll('a[data-ds-f054-enquiry="1"]').forEach((link) => {
    link.setAttribute('href', DS_INLINE_CHECKLIST_F054_ANCHOR);
    link.setAttribute('data-ds-f054-scroll', '1');
  });
  document.querySelectorAll('[data-ds-f031-contact="1"], [data-ds-f053-contact="1"]').forEach((link) => {
    link.setAttribute('href', DS_INLINE_CHECKLIST_F054_ANCHOR);
    link.setAttribute('data-ds-f054-scroll', '1');
  });
};
installInlineFormAbF054();

// F-085: Main-query answer (V-208) to F-054 inline panel jump on governance checklist (variant checklist_mainquery_jump_f085_*).
const DS_CHECKLIST_MAINQUERY_F085_PATH = '/proof-assets/responsible-ai-governance-checklist';
const DS_CHECKLIST_MAINQUERY_F085_ANCHOR = '#governance-checklist-enquiry-f054';
const DS_CHECKLIST_MAINQUERY_F085_SESSION = 'dsChecklistMainqueryJumpArmF085';
const dsChecklistMainqueryJumpArmF085 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_CHECKLIST_MAINQUERY_F085_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(8, 10), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_CHECKLIST_MAINQUERY_F085_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installChecklistMainqueryInlineJumpF085 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== DS_CHECKLIST_MAINQUERY_F085_PATH) return;
  const arm = dsChecklistMainqueryJumpArmF085();
  const token = `checklist_mainquery_jump_f085_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bchecklist_mainquery_jump_f085_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\bchecklist_mainquery_jump_f085\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'show' || dsInlineChecklistArmF054() !== 'inline') return;
  const cue = document.querySelector('[data-ds-f085-cue]');
  if (cue) cue.hidden = false;
  document.querySelectorAll('a[data-ds-f085-jump="1"]').forEach((link) => {
    link.setAttribute('href', DS_CHECKLIST_MAINQUERY_F085_ANCHOR);
    if (link.dataset.dsF085JumpWired) return;
    link.dataset.dsF085JumpWired = '1';
    link.addEventListener('click', () => {
      trackEvent('click_checklist_mainquery_inline_jump', {
        page_path: path,
        service: 'ai-readiness-report',
        source: 'mainquery_cue',
      });
    });
  });
};
installChecklistMainqueryInlineJumpF085();

// F-067: Single-line dismissible scroll nudge (50%) → F-054 enquiry anchor on governance checklist.
const DS_CHECKLIST_NUDGE_F067_SESSION = 'dsChecklistScrollNudgeF067Arm';
const DS_CHECKLIST_NUDGE_F067_UNTIL = 'dsChecklistScrollNudgeF067Until';
const DS_CHECKLIST_NUDGE_F067_SHOWN = 'dsChecklistScrollNudgeF067Shown';
const dsChecklistScrollNudgeArmF067 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_CHECKLIST_NUDGE_F067_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(12, 14), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_CHECKLIST_NUDGE_F067_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installChecklistScrollNudgeF067 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== DS_INLINE_CHECKLIST_F054_PATH) return;
  const arm = dsChecklistScrollNudgeArmF067();
  const token = `checklist_scroll_nudge_f067_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bchecklist_scroll_nudge_f067_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\bchecklist_scroll_nudge_f067\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'show') return;
  if (document.querySelector('.ds-checklist-line-nudge-f067')) return;

  const suppressed = () => {
    try {
      if (dsPromptSnoozed()) return true;
      if (dsPromptDoneThisSession()) return true;
      const until = Number(window.localStorage.getItem(DS_CHECKLIST_NUDGE_F067_UNTIL) || '0');
      if (until && Date.now() < until) return true;
      if (window.sessionStorage.getItem(DS_CHECKLIST_NUDGE_F067_SHOWN) === '1') return true;
    } catch { /* ignore */ }
    return false;
  };
  if (suppressed()) return;

  if (!document.getElementById('ds-checklist-nudge-f067-style')) {
    const st = document.createElement('style');
    st.id = 'ds-checklist-nudge-f067-style';
    st.textContent = `
      .ds-checklist-line-nudge-f067{position:fixed;left:16px;right:16px;bottom:14px;z-index:86;max-width:720px;margin:0 auto;padding:10px 40px 10px 14px;border-radius:12px;background:rgba(8,17,32,.96);border:1px solid rgba(120,190,255,.28);box-shadow:0 12px 32px rgba(0,0,0,.45);color:var(--text,#eaf2ff);font-size:.86rem;line-height:1.45;transform:translateY(12px);opacity:0;transition:opacity .22s ease,transform .22s ease}
      .ds-checklist-line-nudge-f067[hidden]{display:none!important}
      .ds-checklist-line-nudge-f067.is-open{opacity:1;transform:none}
      .ds-checklist-line-nudge-f067 a{color:var(--primary-2,#7fd6ff);font-weight:750;text-underline-offset:2px}
      .ds-checklist-line-nudge-close{position:absolute;top:6px;right:8px;background:none;border:0;color:inherit;font-size:1.25rem;line-height:1;cursor:pointer;opacity:.75;padding:4px}
      body.ds-form-field-focus .ds-checklist-line-nudge-f067{display:none!important}
      @media (max-width:720px){.ds-checklist-line-nudge-f067{bottom:78px;font-size:.82rem}}
    `;
    document.head.appendChild(st);
  }

  const inlineArm = dsInlineChecklistArmF054();
  const href = inlineArm === 'inline' ? DS_INLINE_CHECKLIST_F054_ANCHOR : '/contact?service=readiness#lead-form';
  const ctaText = inlineArm === 'inline'
    ? 'Open the 3-field readiness enquiry on this page'
    : 'Continue the readiness enquiry on contact';

  const el = document.createElement('aside');
  el.className = 'ds-checklist-line-nudge-f067';
  el.hidden = true;
  el.setAttribute('role', 'complementary');
  el.setAttribute('aria-label', 'Optional enquiry reminder');
  el.innerHTML = `
    <p class="ds-checklist-line-nudge-text">Halfway through the checklist? <a href="${href}" data-ds-f067-cta="1">${ctaText}</a> when you want a scoped AI Readiness Report path—content stays ungated.</p>
    <button type="button" class="ds-checklist-line-nudge-close" aria-label="Dismiss">×</button>
  `;
  document.body.appendChild(el);

  const nudgeVariant = 'checklist_scroll_nudge_f067';
  const nudgeKind = 'checklist_governance';
  let shown = false;
  const hide = (via) => {
    el.classList.remove('is-open');
    el.hidden = true;
    dsSnoozeGrowthPrompts(7);
    try {
      window.localStorage.setItem(DS_CHECKLIST_NUDGE_F067_UNTIL, String(Date.now() + 7 * 86400000));
      window.sessionStorage.setItem(DS_CHECKLIST_NUDGE_F067_SHOWN, '1');
    } catch { /* ignore */ }
    trackEvent('scroll_nudge_dismiss', { via, kind: nudgeKind, page_path: path, variant: nudgeVariant });
  };
  el.querySelector('.ds-checklist-line-nudge-close').addEventListener('click', () => hide('close'));
  const cta = el.querySelector('[data-ds-f067-cta]');
  if (cta) {
    cta.addEventListener('click', () => {
      trackEvent('scroll_nudge_click', { target: 'inline_enquiry', kind: nudgeKind, page_path: path, variant: nudgeVariant });
      try { window.localStorage.setItem(DS_CHECKLIST_NUDGE_F067_UNTIL, String(Date.now() + 7 * 86400000)); } catch { /* ignore */ }
      if (inlineArm === 'inline') {
        const panel = document.querySelector('[data-ds-f054-panel]');
        if (panel) panel.hidden = false;
      }
    });
  }
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && el.classList.contains('is-open')) hide('escape');
  });

  const SCROLL_RATIO = 0.5;
  const MIN_MS = 8000;
  const check = () => {
    if (shown || suppressed()) return;
    if (Date.now() - pageLoadedAt < MIN_MS) return;
    if (dsPromptBlockedByFormFocus()) return;
    if (document.querySelector('.ds-email-capture.is-open, .ai-assistant-panel.open')) return;
    const doc = document.documentElement;
    const ratio = (window.scrollY || doc.scrollTop || 0) / Math.max(doc.scrollHeight - window.innerHeight, 1);
    if (ratio < SCROLL_RATIO) return;
    shown = true;
    dsMarkPromptDoneSession();
    try { window.sessionStorage.setItem(DS_CHECKLIST_NUDGE_F067_SHOWN, '1'); } catch { /* ignore */ }
    el.hidden = false;
    window.requestAnimationFrame(() => el.classList.add('is-open'));
    trackEvent('scroll_nudge_open', { kind: nudgeKind, page_path: path, trigger: 'scroll_50', variant: nudgeVariant });
  };
  window.addEventListener('scroll', check, { passive: true });
  window.setTimeout(check, MIN_MS + 200);
};
installChecklistScrollNudgeF067();

// F-069: Single-line dismissible scroll nudge (50%) → F-050 pricing quick enquiry on / and /pricing.
const DS_PRICING_NUDGE_F069_SESSION = 'dsPricingScrollNudgeF069Arm';
const DS_PRICING_NUDGE_F069_UNTIL = 'dsPricingScrollNudgeF069Until';
const DS_PRICING_NUDGE_F069_SHOWN = 'dsPricingScrollNudgeF069Shown';
const DS_PRICING_QUICK_NEED_HASH = '#pricing-quick-need';
const dsPricingScrollNudgeArmF069 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_PRICING_NUDGE_F069_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_PRICING_NUDGE_F069_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installPricingScrollNudgeF069 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/' && path !== '/pricing') return;
  const arm = dsPricingScrollNudgeArmF069();
  const token = `pricing_scroll_nudge_f069_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bpricing_scroll_nudge_f069_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\bpricing_scroll_nudge_f069\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'show') return;
  if (document.querySelector('.ds-pricing-line-nudge-f069')) return;

  const suppressed = () => {
    try {
      if (dsPromptSnoozed()) return true;
      if (dsPromptDoneThisSession()) return true;
      const until = Number(window.localStorage.getItem(DS_PRICING_NUDGE_F069_UNTIL) || '0');
      if (until && Date.now() < until) return true;
      if (window.sessionStorage.getItem(DS_PRICING_NUDGE_F069_SHOWN) === '1') return true;
    } catch { /* ignore */ }
    return false;
  };
  if (suppressed()) return;

  if (!document.getElementById('ds-pricing-nudge-f069-style')) {
    const st = document.createElement('style');
    st.id = 'ds-pricing-nudge-f069-style';
    st.textContent = `
      .ds-pricing-line-nudge-f069{position:fixed;left:16px;right:16px;bottom:14px;z-index:86;max-width:720px;margin:0 auto;padding:10px 40px 10px 14px;border-radius:12px;background:rgba(8,17,32,.96);border:1px solid rgba(120,190,255,.28);box-shadow:0 12px 32px rgba(0,0,0,.45);color:var(--text,#eaf2ff);font-size:.86rem;line-height:1.45;transform:translateY(12px);opacity:0;transition:opacity .22s ease,transform .22s ease}
      .ds-pricing-line-nudge-f069[hidden]{display:none!important}
      .ds-pricing-line-nudge-f069.is-open{opacity:1;transform:none}
      .ds-pricing-line-nudge-f069 a{color:var(--primary-2,#7fd6ff);font-weight:750;text-underline-offset:2px}
      .ds-pricing-line-nudge-close-f069{position:absolute;top:6px;right:8px;background:none;border:0;color:inherit;font-size:1.25rem;line-height:1;cursor:pointer;opacity:.75;padding:4px}
      body.ds-form-field-focus .ds-pricing-line-nudge-f069{display:none!important}
      @media (max-width:720px){.ds-pricing-line-nudge-f069{bottom:78px;font-size:.82rem}}
    `;
    document.head.appendChild(st);
  }

  const onPricing = path === '/pricing';
  const inlineArm = onPricing && dsInlineFormArmF050() === 'inline';
  const href = onPricing
    ? (inlineArm ? DS_PRICING_QUICK_NEED_HASH : (DS_PRICING_CONTACT_F050['cost-review'] || '/contact#lead-form'))
    : `/pricing${DS_PRICING_QUICK_NEED_HASH}`;
  const ctaText = onPricing
    ? (inlineArm ? 'Jump to the 3-field enquiry on this page' : 'Continue the cost-review enquiry on contact')
    : 'Open the 3-field enquiry on pricing';

  const el = document.createElement('aside');
  el.className = 'ds-pricing-line-nudge-f069';
  el.hidden = true;
  el.setAttribute('role', 'complementary');
  el.setAttribute('aria-label', 'Optional pricing enquiry reminder');
  el.innerHTML = `
    <p class="ds-pricing-line-nudge-text">${onPricing ? 'Past the chooser?' : 'Compared the three fixed-price offers?'} <a href="${href}" data-ds-f069-cta="1">${ctaText}</a> when you want a scoped path—content stays ungated.</p>
    <button type="button" class="ds-pricing-line-nudge-close-f069" aria-label="Dismiss">×</button>
  `;
  document.body.appendChild(el);

  const nudgeVariant = 'pricing_scroll_nudge_f069';
  const nudgeKind = 'pricing_quick_need';
  let shown = false;
  const hide = (via) => {
    el.classList.remove('is-open');
    el.hidden = true;
    dsSnoozeGrowthPrompts(7);
    try {
      window.localStorage.setItem(DS_PRICING_NUDGE_F069_UNTIL, String(Date.now() + 7 * 86400000));
      window.sessionStorage.setItem(DS_PRICING_NUDGE_F069_SHOWN, '1');
    } catch { /* ignore */ }
    trackEvent('scroll_nudge_dismiss', { via, kind: nudgeKind, page_path: path, variant: nudgeVariant });
  };
  el.querySelector('.ds-pricing-line-nudge-close-f069').addEventListener('click', () => hide('close'));
  const cta = el.querySelector('[data-ds-f069-cta]');
  if (cta) {
    cta.addEventListener('click', (ev) => {
      trackEvent('scroll_nudge_click', { target: 'pricing_quick_need', kind: nudgeKind, page_path: path, variant: nudgeVariant });
      try { window.localStorage.setItem(DS_PRICING_NUDGE_F069_UNTIL, String(Date.now() + 7 * 86400000)); } catch { /* ignore */ }
      if (onPricing && inlineArm) {
        ev.preventDefault();
        dsApplyChooserQuickNeedF027('cost');
      }
    });
  }
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && el.classList.contains('is-open')) hide('escape');
  });

  const SCROLL_RATIO = 0.5;
  const MIN_MS = 8000;
  const check = () => {
    if (shown || suppressed()) return;
    if (Date.now() - pageLoadedAt < MIN_MS) return;
    if (dsPromptBlockedByFormFocus()) return;
    if (document.querySelector('.ds-email-capture.is-open, .ai-assistant-panel.open, .ds-scroll-nudge.is-open')) return;
    const doc = document.documentElement;
    const ratio = (window.scrollY || doc.scrollTop || 0) / Math.max(doc.scrollHeight - window.innerHeight, 1);
    if (ratio < SCROLL_RATIO) return;
    shown = true;
    dsMarkPromptDoneSession();
    try { window.sessionStorage.setItem(DS_PRICING_NUDGE_F069_SHOWN, '1'); } catch { /* ignore */ }
    el.hidden = false;
    window.requestAnimationFrame(() => el.classList.add('is-open'));
    trackEvent('scroll_nudge_open', { kind: nudgeKind, page_path: path, trigger: 'scroll_50', variant: nudgeVariant });
  };
  window.addEventListener('scroll', check, { passive: true });
  window.setTimeout(check, MIN_MS + 200);
};
installPricingScrollNudgeF069();

// F-056: Sourced disclosure-benchmark one-liner beside scorecard instant score (50% vs control).
const DS_SCORECARD_BENCHMARK_F056_SESSION = 'dsScorecardBenchmarkArmF056';
const dsScorecardBenchmarkArmF056 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_SCORECARD_BENCHMARK_F056_SESSION);
    if (cached === 'benchmark' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(4, 6), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'benchmark' : 'control';
  try { window.sessionStorage.setItem(DS_SCORECARD_BENCHMARK_F056_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsScorecardBenchmarkVariantTokenF056 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-governance-readiness-scorecard') return '';
  return `scorecard_benchmark_f056_${dsScorecardBenchmarkArmF056()}`;
};
const installScorecardBenchmarkF056 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-governance-readiness-scorecard') return;
  const arm = dsScorecardBenchmarkArmF056();
  const token = `scorecard_benchmark_f056_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bscorecard_benchmark_f056_(benchmark|control)\b/.test(v)) {
      const stripped = v.replace(/\bscorecard_benchmark_f056\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'benchmark') return;
  const scForm = document.getElementById('scForm');
  const scResult = document.getElementById('scResult');
  if (!scForm || !scResult) return;
  const injectBenchmarkLine = () => {
    if (scResult.hidden || document.getElementById('scBenchmarkF056')) return;
    const scoreEl = document.querySelector('#scResult .sc-score');
    if (!scoreEl) return;
    const peer = document.createElement('p');
    peer.id = 'scBenchmarkF056';
    peer.className = 'sc-benchmark-f056';
    peer.innerHTML = `<strong>Peer context (public disclosures, not this rubric):</strong> In our <a href="${DS_BENCHMARK_URL}" data-track="click_proof_asset">30-firm AI governance disclosure benchmark</a> (baseline 6&nbsp;Dec&nbsp;2026), readable filings from Indian NBFCs, fintechs and insurers averaged <strong>4.2/10</strong> on a related ten-criterion rubric (<a href="${DS_BENCHMARK_CSV}" data-track="click_proof_asset">scores.csv</a>). Your score above is from this 12-question self-check — compare themes, not points one-to-one.`;
    scoreEl.insertAdjacentElement('afterend', peer);
    dsWireProofBlockLinks(peer);
  };
  scForm.addEventListener('submit', () => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(injectBenchmarkLine));
  });
};
installScorecardBenchmarkF056();

// F-057: Band-matched primary priced enquiry CTA on scorecard result (50% routed vs control).
const DS_SCORECARD_BAND_CTA_F057_SESSION = 'dsScorecardBandCtaArmF057';
const DS_SCORECARD_BAND_LABELS_F057 = [
  [4, 'Early'],
  [8, 'Partial'],
  [11, 'Mostly in place'],
  [12, 'All in place on paper'],
];
const dsScorecardBandCtaArmF057 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_SCORECARD_BAND_CTA_F057_SESSION);
    if (cached === 'routed' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(8, 10), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'routed' : 'control';
  try { window.sessionStorage.setItem(DS_SCORECARD_BAND_CTA_F057_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsScorecardBandLabelF057 = (score) => {
  const row = DS_SCORECARD_BAND_LABELS_F057.find((x) => score <= x[0]);
  return row ? row[1] : 'Early';
};
const dsScorecardBandServiceKeyF057 = (score) => {
  if (score <= 8) return 'ai-readiness-report';
  if (score === 11) return 'cost-review';
  return 'ai-workflow-pilot';
};
const dsScorecardBandCtaCopyF057 = (serviceKey) => {
  if (serviceKey === 'ai-readiness-report') {
    return { label: 'Start AI Readiness Report enquiry', clickEvent: 'click_service_ai-readiness-report' };
  }
  if (serviceKey === 'ai-workflow-pilot') {
    return { label: 'Scope AI Workflow Pilot enquiry', clickEvent: 'click_service_ai-workflow-pilot' };
  }
  return { label: 'Start Cloud & AI Cost Review enquiry', clickEvent: 'click_service_cost-review' };
};
const installScorecardBandCtaF057 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-governance-readiness-scorecard') return;
  const arm = dsScorecardBandCtaArmF057();
  const token = `scorecard_band_cta_f057_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bscorecard_band_cta_f057_(routed|control)\b/.test(v)) {
      const stripped = v.replace(/\bscorecard_band_cta_f057\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'routed') return;
  const scForm = document.getElementById('scForm');
  const scBook = document.getElementById('scBook');
  if (!scForm || !scBook) return;
  const applyBandPrimary = (score) => {
    const serviceKey = dsScorecardBandServiceKeyF057(score);
    const band = dsScorecardBandLabelF057(score);
    const copy = dsScorecardBandCtaCopyF057(serviceKey);
    const href = `/contact?service=${serviceKey}#lead-form`;
    scBook.href = href;
    scBook.textContent = copy.label;
    scBook.classList.remove('btn-secondary');
    scBook.classList.add('btn-primary');
    scBook.removeAttribute('data-track');
    scBook.dataset.dsF057Service = serviceKey;
    scBook.dataset.dsF057Band = band;
    if (scBook.dataset.dsF057Wired) return;
    scBook.dataset.dsF057Wired = '1';
    scBook.addEventListener('click', () => {
      trackEvent('click_scorecard_band_service', {
        band,
        service: serviceKey,
        score,
        variant: token,
        page_path: path,
      });
      trackEvent(copy.clickEvent, {
        service: serviceKey,
        source: 'scorecard_band_cta_f057',
        band,
        score,
      });
    });
  };
  scForm.addEventListener('submit', () => {
    window.requestAnimationFrame(() => {
      const num = document.getElementById('scNum');
      const score = num ? parseInt(String(num.textContent || '0'), 10) : 0;
      if (Number.isFinite(score)) applyBandPrimary(score);
    });
  });
};
installScorecardBandCtaF057();

// F-072: Post-complete scroll/focus to optional gap form (50% focus vs control; pairs F-057).
const DS_SCORECARD_FORM_FOCUS_F072_SESSION = 'dsScorecardFormFocusArmF072';
const dsScorecardFormFocusArmF072 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_SCORECARD_FORM_FOCUS_F072_SESSION);
    if (cached === 'focus' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'focus' : 'control';
  try { window.sessionStorage.setItem(DS_SCORECARD_FORM_FOCUS_F072_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installScorecardFormFocusF072 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-governance-readiness-scorecard') return;
  const arm = dsScorecardFormFocusArmF072();
  const token = `scorecard_form_focus_f072_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bscorecard_form_focus_f072_(focus|control)\b/.test(v)) {
      const stripped = v.replace(/\bscorecard_form_focus_f072\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'focus') return;
  const scForm = document.getElementById('scForm');
  const reportOpt = document.getElementById('scReportOpt');
  const lead = document.getElementById('scLead');
  if (!scForm || !reportOpt || !lead) return;
  scForm.addEventListener('submit', () => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const pauseMs = reduce ? 180 : 650;
        window.setTimeout(() => {
          try {
            if (!reportOpt.open) reportOpt.open = true;
            const field = lead.querySelector('input[name="name"]');
            reportOpt.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
            trackEvent('scorecard_form_focus_path', { variant: token, form_name: 'scorecard_lead_form', page_path: path });
            window.setTimeout(() => {
              if (!field || lead.dataset.dsStart) return;
              try { field.focus({ preventScroll: true }); } catch { /* ignore */ }
            }, reduce ? 0 : 380);
          } catch { /* ignore */ }
        }, pauseMs);
      });
    });
  });
};
installScorecardFormFocusF072();

// F-073: Priced readiness/cost chips after optional gap-report email step (50% show vs control).
const DS_SCORECARD_EMAIL_BRIDGE_F073_SESSION = 'dsScorecardEmailBridgeArmF073';
const DS_SCORECARD_EMAIL_BRIDGE_CHIPS_F073 = [
  {
    service: 'ai-readiness-report',
    label: 'AI Readiness Report · ₹29,999 / $799',
    href: '/contact?service=ai-readiness-report#lead-form',
    clickEvent: 'click_service_ai-readiness-report',
  },
  {
    service: 'cost-review',
    label: 'Cloud & AI Cost Review · ₹24,999 / $499',
    href: '/contact?service=cost-review#lead-form',
    clickEvent: 'click_service_cost-review',
  },
];
const dsScorecardEmailBridgeArmF073 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_SCORECARD_EMAIL_BRIDGE_F073_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(12, 14), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_SCORECARD_EMAIL_BRIDGE_F073_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installScorecardEmailBridgeF073 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-governance-readiness-scorecard') return;
  const arm = dsScorecardEmailBridgeArmF073();
  const token = `scorecard_email_bridge_f073_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bscorecard_email_bridge_f073_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\bscorecard_email_bridge_f073\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'show') return;
  const reportOpt = document.getElementById('scReportOpt');
  const lead = document.getElementById('scLead');
  if (!reportOpt || !lead) return;
  let bridge = reportOpt.querySelector('[data-ds-f073-bridge]');
  if (!bridge) {
    bridge = document.createElement('div');
    bridge.className = 'sc-bridge-f073 sc-noprint';
    bridge.dataset.dsF073Bridge = '1';
    bridge.hidden = true;
    bridge.innerHTML = '<p>Fixed-price follow-ups (optional enquiry — score stays on this page):</p><div class="sc-chip-row"></div>';
    const row = bridge.querySelector('.sc-chip-row');
    DS_SCORECARD_EMAIL_BRIDGE_CHIPS_F073.forEach((chip) => {
      const a = document.createElement('a');
      a.href = chip.href;
      a.textContent = chip.label;
      a.dataset.dsF073Service = chip.service;
      row.appendChild(a);
    });
    const anchor = reportOpt.querySelector('p.sc-note');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bridge, anchor);
    else reportOpt.appendChild(bridge);
    bridge.querySelectorAll('a[data-ds-f073-service]').forEach((link) => {
      if (link.dataset.dsF073Wired) return;
      link.dataset.dsF073Wired = '1';
      link.addEventListener('click', () => {
        const service = link.dataset.dsF073Service || '';
        const chip = DS_SCORECARD_EMAIL_BRIDGE_CHIPS_F073.find((c) => c.service === service);
        trackEvent('click_scorecard_email_bridge', {
          service,
          variant: token,
          page_path: path,
          source: 'scorecard_optional_email',
        });
        if (chip) {
          trackEvent(chip.clickEvent, {
            service,
            source: 'scorecard_email_bridge_f073',
            variant: token,
          });
        }
      });
    });
  }
  const revealBridge = () => {
    if (!bridge) return;
    bridge.hidden = false;
  };
  reportOpt.addEventListener('toggle', () => {
    if (reportOpt.open) revealBridge();
  });
  lead.addEventListener('submit', () => {
    window.setTimeout(revealBridge, 400);
  }, true);
};
installScorecardEmailBridgeF073();

// F-059: Compact F-011 true-proof card on scorecard result, before optional email (50% show vs control).
const DS_SCORECARD_TRUE_PROOF_F059_SESSION = 'dsScorecardTrueProofArmF059';
const dsScorecardTrueProofArmF059 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_SCORECARD_TRUE_PROOF_F059_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(14, 16), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_SCORECARD_TRUE_PROOF_F059_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsScorecardTrueProofMarkupF059 = () =>
  `<p class="ds-true-proof-lead"><strong>Inspect before you email.</strong> No fabricated quotes — only dated, source-linked artefacts.</p>
<ul>
<li><a href="${DS_BENCHMARK_URL}" data-track="click_proof_asset">30-firm disclosure benchmark</a> (6&nbsp;Dec&nbsp;2026): public filings only; mean <strong>4.2/10</strong> (<a href="${DS_BENCHMARK_CSV}" data-track="click_proof_asset">scores.csv</a>).</li>
<li><a href="${DS_SAMPLE_URL}" data-track="click_proof_asset">Sample assessment (synthetic)</a> — illustrative decision-pack structure, not a client engagement.</li>
</ul>
<p class="ds-true-proof-note">Figures are published research, not a compliance finding about your firm.</p>`;
const installScorecardTrueProofF059 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-governance-readiness-scorecard') return;
  const arm = dsScorecardTrueProofArmF059();
  const token = `scorecard_true_proof_f059_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bscorecard_true_proof_f059_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\bscorecard_true_proof_f059\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'show') return;
  const scForm = document.getElementById('scForm');
  const reportOpt = document.getElementById('scReportOpt');
  if (!scForm || !reportOpt) return;
  const injectTrueProof = () => {
    if (reportOpt.closest('#scResult')?.hidden) return;
    let card = document.getElementById('scTrueProofF059');
    if (!card) {
      card = document.createElement('div');
      card.id = 'scTrueProofF059';
      card.className = 'ds-true-proof ds-true-proof--compact sc-true-proof-f059 sc-noprint';
      card.setAttribute('role', 'complementary');
      card.setAttribute('aria-label', 'Verifiable proof you can inspect before requesting the gap report');
      card.innerHTML = dsScorecardTrueProofMarkupF059();
      reportOpt.parentNode.insertBefore(card, reportOpt);
      dsWireProofBlockLinks(card);
    }
  };
  scForm.addEventListener('submit', () => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(injectTrueProof));
  });
};
installScorecardTrueProofF059();

// F-058: Compact below-submit trust on scorecard optional gap-report form (50% show vs control).
const DS_SCORECARD_SUBMIT_TRUST_F058_SESSION = 'dsScorecardSubmitTrustArmF058';
const dsScorecardSubmitTrustMarkupF058 = () =>
  `<p class="sc-submit-trust-f058"><strong>Purpose:</strong> ${DS_TRUST_PURPOSE.scorecard_lead_form} <a href="/privacy">How enquiry data is used (DPDP)</a>. <strong>After you send:</strong> on-screen confirmation; when inbound email replies resume we aim to email your gap report within 2 business days. You can <a href="/privacy">request correction or deletion</a> of enquiry data anytime.</p>`;
const dsScorecardSubmitTrustArmF058 = () => {
  if (dsTrackingOptedOut()) return 'control';
  try {
    const cached = window.sessionStorage.getItem(DS_SCORECARD_SUBMIT_TRUST_F058_SESSION);
    if (cached === 'show' || cached === 'control') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(3, 5), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'show' : 'control';
  try { window.sessionStorage.setItem(DS_SCORECARD_SUBMIT_TRUST_F058_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installScorecardSubmitTrustF058 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-governance-readiness-scorecard') return;
  const arm = dsScorecardSubmitTrustArmF058();
  const token = `scorecard_submit_trust_f058_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bscorecard_submit_trust_f058_(show|control)\b/.test(v)) {
      const stripped = v.replace(/\bscorecard_submit_trust_f058\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  if (arm !== 'show') return;
  const lead = document.getElementById('scLead');
  if (!lead || lead.querySelector('[data-ds-f058-trust]')) return;
  const submit = lead.querySelector('button[type="submit"]');
  if (!submit) return;
  const wrap = document.createElement('div');
  wrap.className = 'sc-submit-trust-wrap-f058';
  wrap.dataset.dsF058Trust = '1';
  wrap.setAttribute('role', 'note');
  wrap.setAttribute('aria-label', 'What happens when you request the gap report');
  wrap.innerHTML = dsScorecardSubmitTrustMarkupF058();
  const note = lead.querySelector('#scNote');
  if (note) submit.parentNode.insertBefore(wrap, note);
  else submit.insertAdjacentElement('afterend', wrap);
};
installScorecardSubmitTrustF058();

// F-062: Optional gap-report <details> summary copy A/B (honest gap-count vs neutral; stays closed).
const DS_SCORECARD_SUMMARY_F062_SESSION = 'dsScorecardSummaryArmF062';
const DS_SCORECARD_SUMMARY_NEUTRAL_F062 = 'Optional: email me the one-page gap report';
const dsScorecardSummaryArmF062 = () => {
  if (dsTrackingOptedOut()) return 'neutral';
  try {
    const cached = window.sessionStorage.getItem(DS_SCORECARD_SUMMARY_F062_SESSION);
    if (cached === 'curiosity' || cached === 'neutral') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(10, 12), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'curiosity' : 'neutral';
  try { window.sessionStorage.setItem(DS_SCORECARD_SUMMARY_F062_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const dsScorecardGapCountF062 = () => {
  const scoreEl = document.getElementById('scNum');
  const n = scoreEl ? parseInt(String(scoreEl.textContent || '').trim(), 10) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 12) return null;
  return 12 - n;
};
const dsScorecardSummaryCuriosityCopyF062 = (gapCount) => {
  if (gapCount === 0) {
    return 'Optional: email a one-page report — no gaps from this self-check';
  }
  const noun = gapCount === 1 ? 'gap' : 'gaps';
  return `Optional: email a one-page report on your ${gapCount} ${noun}`;
};
const installScorecardSummaryF062 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/ai-governance-readiness-scorecard') return;
  const arm = dsScorecardSummaryArmF062();
  const token = `scorecard_summary_f062_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bscorecard_summary_f062_(curiosity|neutral)\b/.test(v)) {
      const stripped = v.replace(/\bscorecard_summary_f062\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  const scForm = document.getElementById('scForm');
  const details = document.getElementById('scReportOpt');
  if (!scForm || !details) return;
  const summary = details.querySelector('summary');
  if (!summary) return;
  const applySummary = () => {
    if (details.open) return;
    if (arm === 'curiosity') {
      const gapCount = dsScorecardGapCountF062();
      if (gapCount === null) return;
      summary.textContent = dsScorecardSummaryCuriosityCopyF062(gapCount);
    } else {
      summary.textContent = DS_SCORECARD_SUMMARY_NEUTRAL_F062;
    }
  };
  scForm.addEventListener('submit', () => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(applySummary));
  });
  const resetBtn = document.getElementById('scReset');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      summary.textContent = DS_SCORECARD_SUMMARY_NEUTRAL_F062;
    });
  }
};
installScorecardSummaryF062();

// F-052: Show priced /contact?service= chips inside #home-service-discovery (50% chips arm).
const installHomeDiscoveryChipsF052 = () => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/') return;
  const arm = dsHomeDiscoveryArmF052();
  const token = `home_discovery_f052_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bhome_discovery_f052_(chips|control)\b/.test(v)) {
      const stripped = v.replace(/\bhome_discovery_f052\b/g, '').replace(/\s+/g, ' ').trim();
      document.documentElement.setAttribute('data-ds-variant', stripped ? `${stripped} ${token}` : token);
    }
  } catch { /* ignore */ }
  const panel = document.querySelector('[data-ds-f052-chips]');
  if (!panel || arm !== 'chips') return;
  panel.hidden = false;
  panel.querySelectorAll('[data-ds-f052-enquiry]').forEach((link) => {
    if (link.dataset.dsF052Wired) return;
    link.dataset.dsF052Wired = '1';
    link.addEventListener('click', () => {
      trackEvent('click_home_service_enquiry', {
        event_label: String(link.dataset.dsF052Enquiry || ''),
        service: String(link.dataset.dsF052Enquiry || ''),
        source: 'home_service_discovery',
        page_path: path,
      });
    });
  });
};
installHomeDiscoveryChipsF052();

// F-023: A/B contact submit label — "Send my enquiry" vs "Submit enquiry" (variant submit_copy_f023_*).
const DS_SUBMIT_COPY_F023_SESSION = 'dsSubmitCopyArmF023';
const dsSubmitCopyArmF023 = () => {
  if (dsTrackingOptedOut()) return 'submit';
  try {
    const cached = window.sessionStorage.getItem(DS_SUBMIT_COPY_F023_SESSION);
    if (cached === 'send_my' || cached === 'submit') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(0, 2), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'send_my' : 'submit';
  try { window.sessionStorage.setItem(DS_SUBMIT_COPY_F023_SESSION, arm); } catch { /* ignore */ }
  return arm;
};
const installSubmitCopyAbF023 = () => {
  const form = document.getElementById('contactForm');
  if (!form) return;
  const arm = dsSubmitCopyArmF023();
  const label = arm === 'send_my' ? 'Send my enquiry' : 'Submit enquiry';
  const token = `submit_copy_f023_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!/\bsubmit_copy_f023_(send_my|submit)\b/.test(v)) {
      document.documentElement.setAttribute('data-ds-variant', v ? `${v} ${token}` : token);
    }
  } catch { /* ignore */ }
  const btn = form.querySelector('button[type="submit"]');
  if (!btn) return;
  btn.textContent = label;
  btn.dataset.defaultText = label;
};
installSubmitCopyAbF023();

// F-026: Progressive profiling light on /contact — prefill name/email after prior submit; expand optional company on 2nd form_start in 7d (variant pp_light_f026_*).
const DS_PP_LIGHT_F026_KEY = 'dsPpLightF026';
const DS_PP_LIGHT_F026_WINDOW_MS = 7 * 86400000;
const DS_PP_LIGHT_F026_SESSION = 'dsPpLightArmF026';

const dsPpLightF026Arm = () => {
  if (dsTrackingOptedOut()) return 'off';
  try {
    const cached = window.sessionStorage.getItem(DS_PP_LIGHT_F026_SESSION);
    if (cached === 'on' || cached === 'off') return cached;
  } catch { /* ignore */ }
  const vid = String(dsVisitorId || '');
  const bucket = /^[a-f0-9]{16}$/i.test(vid) ? parseInt(vid.slice(4, 6), 16) : 0;
  const arm = (bucket % 2) === 0 ? 'on' : 'off';
  try { window.sessionStorage.setItem(DS_PP_LIGHT_F026_SESSION, arm); } catch { /* ignore */ }
  return arm;
};

const dsPpLightF026Read = () => {
  try {
    const raw = window.localStorage.getItem(DS_PP_LIGHT_F026_KEY);
    if (!raw) return { starts: [], profile: {} };
    const data = JSON.parse(raw);
    const starts = Array.isArray(data.starts) ? data.starts.map(Number).filter((t) => t > 0) : [];
    const cutoff = Date.now() - DS_PP_LIGHT_F026_WINDOW_MS;
    return {
      starts: starts.filter((t) => t >= cutoff),
      profile: data.profile && typeof data.profile === 'object' ? data.profile : {}
    };
  } catch {
    return { starts: [], profile: {} };
  }
};

const dsPpLightF026Write = (data) => {
  if (dsTrackingOptedOut()) return;
  try {
    window.localStorage.setItem(
      DS_PP_LIGHT_F026_KEY,
      JSON.stringify({
        starts: data.starts.slice(-20),
        profile: {
          name: String(data.profile.name || '').slice(0, 80),
          email: String(data.profile.email || '').slice(0, 120)
        }
      })
    );
  } catch { /* ignore */ }
};

const dsPpLightF026EnsureVariant = (arm) => {
  const token = `pp_light_f026_${arm}`;
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!new RegExp(`\\bpp_light_f026_(on|off)\\b`).test(v)) {
      document.documentElement.setAttribute('data-ds-variant', v ? `${v} ${token}` : token);
    }
  } catch { /* ignore */ }
};

const dsPpLightF026ApplyPrefill = (form) => {
  const { profile } = dsPpLightF026Read();
  const nameEl = form.elements.name;
  const emailEl = form.elements.email;
  if (nameEl && profile.name && !String(nameEl.value || '').trim()) nameEl.value = profile.name;
  if (emailEl && profile.email && !String(emailEl.value || '').trim()) emailEl.value = profile.email;
};

const dsPpLightF026OnFormStart = (form) => {
  const data = dsPpLightF026Read();
  data.starts.push(Date.now());
  dsPpLightF026Write(data);
  if (data.starts.length >= 2) {
    const details = form.querySelector('details.optional-intake');
    if (details && !details.open) details.open = true;
  }
};

window.__dsPpLightF026Save = (name, email) => {
  if (dsPpLightF026Arm() !== 'on' || dsTrackingOptedOut()) return;
  const n = String(name || '').trim();
  const e = String(email || '').trim();
  if (!n && !e) return;
  const data = dsPpLightF026Read();
  data.profile = { name: n || data.profile.name || '', email: e || data.profile.email || '' };
  dsPpLightF026Write(data);
  if (n || e) stitchVisitorIdentity({ name: n, email: e });
};

const installProgressiveProfilingLightF026 = () => {
  const form = document.getElementById('contactForm');
  if (!form) return;
  const arm = dsPpLightF026Arm();
  dsPpLightF026EnsureVariant(arm);
  if (arm !== 'on') return;
  dsPpLightF026ApplyPrefill(form);
  form.addEventListener(
    'focusin',
    () => {
      if (form.dataset.dsPpF026Started) return;
      form.dataset.dsPpF026Started = '1';
      dsPpLightF026OnFormStart(form);
    },
    { capture: true }
  );
};
installProgressiveProfilingLightF026();

// --- Funnel: form view / start / submit, scorecard start, booking links outside our own prompts ---
(() => {
  const forms = document.querySelectorAll('form[action="/api/lead"], form#contactForm');
  forms.forEach((form) => {
    if (form.hasAttribute('data-ds-scorecard-lead')) return;
    const name = form.id || form.dataset.dsFormName || (form.hasAttribute('data-quick-form') ? 'quick_need' : 'lead_form');
    const once = (flag, fn) => { if (form.dataset[flag]) return; form.dataset[flag] = '1'; fn(); };
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { once('dsView', () => trackEvent('form_view', { form_name: name })); io.disconnect(); }
      }, { threshold: 0.3 });
      io.observe(form);
    }
    form.addEventListener('focusin', () => {
      const device_class = window.innerWidth < 768 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop';
      once('dsStart', () => trackEvent('form_start', { form_name: name, device_class }));
    });
    // form_submit is emitted from lead_submit_attempt (validated attempt) inside trackEvent; no raw submit listener, which also fired on failed validation.
  });
  const sc = document.getElementById('scForm');
  if (sc) sc.addEventListener('change', () => { if (!sc.dataset.dsStart) { sc.dataset.dsStart = '1'; trackEvent('scorecard_start'); } });
  const scl = document.getElementById('scLead');
  if (scl) scl.addEventListener('focusin', () => { if (!scl.dataset.dsStart) { scl.dataset.dsStart = '1'; trackEvent('form_start', { form_name: 'scorecard_lead_form' }); } });
  document.addEventListener('click', (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href*="cal.com/digiscience"]') : null;
    if (a && !a.closest('.ds-sticky-cta, .ds-scroll-nudge, .ds-email-capture')) trackEvent('click_booking', { event_label: 'page_link' });
  });
})();

// F-027: After chooser completes on /pricing, message-match the on-page quick_need (placeholder + service key) and scroll/focus (variant chooser_quick_f027).
const dsAppendVariantTokenF027 = (token) => {
  try {
    const v = document.documentElement.getAttribute('data-ds-variant') || '';
    if (!new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(v)) {
      document.documentElement.setAttribute('data-ds-variant', v ? `${v} ${token}` : token);
    }
  } catch { /* ignore */ }
};
const dsApplyChooserQuickNeedF027 = (chooserKey) => {
  const path = String(window.location.pathname || '').replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  if (path !== '/pricing') return;
  const serviceKey = DS_CHOOSER_TO_SERVICE_F027[chooserKey];
  if (!serviceKey) return;
  const form = document.querySelector('#pricing-inline-enquiry-f050 form[data-quick-form], #pricingInlineForm, form.contact-form.quick-need[data-quick-form]');
  if (!form) return;
  const cfg = DS_SERVICE_PROMPT_F025[serviceKey];
  if (!cfg) return;
  dsAppendVariantTokenF027('chooser_quick_f027');
  if (typeof window.dsSetPricingStickyChooserF038 === 'function') window.dsSetPricingStickyChooserF038(chooserKey);
  form.dataset.dsServiceKey = serviceKey;
  const field = form.querySelector('input[name="need"]');
  if (!field) return;
  field.placeholder = cfg.placeholder;
  DS_FIELD_EMPTY_MSG.need = cfg.emptyMsg;
  const label = field.closest('label');
  if (label) {
    const anchor = label.querySelector(`.${DS_FIELD_MARK_REQUIRED}`) || field;
    dsSetLabelTextBeforeFieldF025(label, anchor, cfg.label);
  }
  const scrollTarget = document.getElementById('pricing-inline-enquiry-f050') || form;
  const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => {
    try {
      scrollTarget.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
    } catch { /* ignore */ }
    window.setTimeout(() => {
      try { field.focus({ preventScroll: true }); } catch { /* ignore */ }
    }, reduce ? 0 : 380);
  });
};

// F-018: 3-question service chooser on /pricing — client-only scoring, ends on matching service page (variant service_chooser_f018).
const installServiceChooserF018 = () => {
  const mount = document.querySelector('[data-ds-service-chooser]');
  if (!mount || mount.dataset.dsChooserInit) return;
  mount.dataset.dsChooserInit = '1';

  const services = {
    cost: {
      key: 'cost',
      serviceKey: 'cost-review',
      title: 'Cloud & AI Cost Review',
      path: '/cloud-ai-cost-review',
      contact: '/contact?service=cost-review#lead-form',
      trackNav: 'click_chooser_nav_cost-review',
      reason: 'Your answers point to finding ranked waste in cloud or AI/API spend first — the smallest fixed step (about 5 working days).',
    },
    readiness: {
      key: 'readiness',
      serviceKey: 'ai-readiness-report',
      title: 'AI Readiness Report',
      path: '/ai-readiness-report',
      contact: '/contact?service=ai-readiness-report#lead-form',
      trackNav: 'click_chooser_nav_ai-readiness-report',
      reason: 'Your answers point to checking production readiness and risks for an AI use case before you scale spend or access.',
    },
    pilot: {
      key: 'pilot',
      serviceKey: 'ai-workflow-pilot',
      title: 'AI Workflow Pilot',
      path: '/ai-workflow-pilot',
      contact: '/contact?service=ai-workflow-pilot#lead-form',
      trackNav: 'click_chooser_nav_ai-workflow-pilot',
      reason: 'Your answers point to building and measuring one real workflow — the pilot is the right fixed engagement.',
    },
  };

  const questions = [
    {
      id: 'goal',
      q: 'What do you need most right now?',
      options: [
        { label: 'Find waste in cloud or AI/API spend', score: { cost: 2 } },
        { label: 'Check if an AI use case can reach production safely', score: { readiness: 2 } },
        { label: 'Automate one real workflow with measured results', score: { pilot: 2 } },
      ],
    },
    {
      id: 'situation',
      q: 'What best describes your situation?',
      options: [
        { label: 'Meaningful bills, but unclear what to cut', score: { cost: 2 } },
        { label: 'Building or evaluating AI before production', score: { readiness: 2 } },
        { label: 'We know the workflow — need it built and measured', score: { pilot: 2 } },
      ],
    },
    {
      id: 'timeline',
      q: 'Which timeline fits?',
      options: [
        { label: 'About one week for a focused report', score: { cost: 1, readiness: 1 } },
        { label: 'Two to four weeks to build and measure one workflow', score: { pilot: 2 } },
        { label: 'Not sure — prefer the smallest step first', score: { cost: 2 } },
      ],
    },
  ];

  const scoreKeys = ['cost', 'readiness', 'pilot'];
  const scores = { cost: 0, readiness: 0, pilot: 0 };
  let step = -1;
  let completeSent = false;

  const pickWinner = () => {
    let best = 'cost';
    let bestVal = -1;
    scoreKeys.forEach((k) => {
      if (scores[k] > bestVal) { bestVal = scores[k]; best = k; }
    });
    return services[best];
  };

  const el = (html) => {
    const d = document.createElement('div');
    d.innerHTML = html.trim();
    return d.firstElementChild;
  };

  const wireTrackLinks = (root) => {
    root.querySelectorAll('[data-track]').forEach((node) => {
      node.addEventListener('click', () => trackEvent(node.getAttribute('data-track'), {
        event_label: node.getAttribute('href') || '',
        source: 'service_chooser',
      }));
    });
  };

  const render = () => {
    mount.innerHTML = '';
    if (step < 0) {
      const intro = el(`<div class="ds-chooser-card">
        <p class="ds-chooser-progress">3 questions · nothing saved</p>
        <h3>Pick the fixed service that matches your goal</h3>
        <p class="ds-chooser-reason">We recommend one of our three priced services with a plain reason. You can still compare every price in the table below.</p>
        <div class="ds-chooser-actions">
          <button type="button" class="btn btn-primary ds-chooser-start">Start chooser</button>
          <a class="btn btn-secondary" href="#pricing-cards">Skip to price table</a>
        </div>
        <p class="ds-chooser-foot">No cookies or answers are stored for this chooser.</p>
      </div>`);
      intro.querySelector('.ds-chooser-start').addEventListener('click', () => {
        trackEvent('service_chooser_start', { form_name: 'pricing_service_chooser' });
        step = 0;
        render();
      });
      mount.appendChild(intro);
      return;
    }
    if (step < questions.length) {
      const item = questions[step];
      const card = el(`<div class="ds-chooser-card" role="group" aria-labelledby="ds-chooser-q">
        <p class="ds-chooser-progress">Question ${step + 1} of ${questions.length}</p>
        <h3 id="ds-chooser-q">${item.q}</h3>
        <div class="ds-chooser-options"></div>
        <p class="ds-chooser-foot"><a href="#pricing-cards">Skip to price table</a></p>
      </div>`);
      const opts = card.querySelector('.ds-chooser-options');
      item.options.forEach((o) => {
        const b = el(`<button type="button" class="ds-chooser-option">${o.label}</button>`);
        b.addEventListener('click', () => {
          Object.entries(o.score || {}).forEach(([k, v]) => { if (scores[k] !== undefined) scores[k] += v; });
          step += 1;
          render();
        });
        opts.appendChild(b);
      });
      mount.appendChild(card);
      return;
    }

    const winner = pickWinner();
    if (!completeSent) {
      completeSent = true;
      trackEvent('service_chooser_complete', { form_name: 'pricing_service_chooser', service: winner.key, chooser_quick: 'f027' });
      if (typeof window.dsSetPricingStickyChooserF038 === 'function') window.dsSetPricingStickyChooserF038(winner.key);
    }
    const inlineArm = dsInlineFormArmF050() === 'inline';
    const enquiryHref = dsPricingEnquiryHrefF050(winner.serviceKey);
    const result = el(`<div class="ds-chooser-card ds-chooser-result">
      <p class="ds-chooser-progress">Your match</p>
      <h3>${winner.title}</h3>
      <p class="ds-chooser-reason">${winner.reason}</p>
      <p class="ds-chooser-foot">${inlineArm ? 'A three-field enquiry on this page is tailored to this match — no /contact hop.' : 'A short enquiry form on this page is tailored to this match; full contact form is also available.'}</p>
      <div class="ds-chooser-actions">
        ${inlineArm
    ? `<a class="btn btn-primary" href="${enquiryHref}" data-ds-chooser-enquiry-f050" data-ds-chooser-quick-f027>Start enquiry here</a>
        <a class="btn btn-secondary" href="${winner.path}" data-track="${winner.trackNav}">View full service page</a>
        <a class="btn btn-secondary" href="${winner.contact}" data-track="${winner.trackNav.replace('click_chooser_nav', 'click_service')}">Full contact form</a>`
    : `<a class="btn btn-primary" href="${winner.path}" data-track="${winner.trackNav}">View full service page</a>
        <a class="btn btn-secondary" href="${DS_PRICING_INLINE_ANCHOR_F050}" data-ds-chooser-quick-f027>One-line question</a>
        <a class="btn btn-secondary" href="${winner.contact}" data-track="${winner.trackNav.replace('click_chooser_nav', 'click_service')}">Full enquiry form</a>`}
        <button type="button" class="btn btn-secondary ds-chooser-retry">Start again</button>
      </div>
      <p class="ds-chooser-foot">Compare all prices in the <a href="#pricing-cards">table below</a>.</p>
    </div>`);
    result.querySelectorAll('[data-ds-chooser-quick-f027]').forEach((quickLink) => {
      quickLink.addEventListener('click', (ev) => {
        if (quickLink.getAttribute('href') === DS_PRICING_INLINE_ANCHOR_F050 || quickLink.hasAttribute('data-ds-chooser-enquiry-f050')) {
          ev.preventDefault();
          dsApplyChooserQuickNeedF027(winner.key);
        }
      });
    });
    dsWirePricingInlineScrollF050();
    result.querySelector('.ds-chooser-retry').addEventListener('click', () => {
      scoreKeys.forEach((k) => { scores[k] = 0; });
      completeSent = false;
      step = 0;
      render();
    });
    wireTrackLinks(result);
    mount.appendChild(result);
    dsApplyChooserQuickNeedF027(winner.key);
  };

  render();
};
installServiceChooserF018();
installPricingHashSyncF074();
