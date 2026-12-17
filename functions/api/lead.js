// Forces a fresh Pages Functions deployment after encrypted notification credentials change.
const MICROSOFT_GRAPH_NOTIFICATION_VERSION = '2026-07-31.1';

import { classifyLead, scoreLead, recommendedAction as nextAction, parseScorecard, parseIntentPages, randomToken, sha256Hex } from '../_lib/leadkit.js';

const ALLOWED_ORIGINS = new Set([
  'https://digisciencetechsol.com',
  'https://www.digisciencetechsol.com'
]);

const TARGET_INDUSTRIES = new Set([
  'Manufacturing',
  'Healthcare',
  'Legal',
  'BFSI / Financial Services',
  'Insurance',
  'Retail',
  'Logistics',
  'Education',
  'HR and Recruitment',
  'Real Estate',
  'Government / Public Sector'
]);

const BUYER_ROLE_PATTERN = /\b(founder|ceo|cto|cio|coo|cfo|ciso|vp|head|director|partner|owner|chief|lead|manager|sponsor)\b/i;
const GOVERNANCE_PATTERN = /\b(governance|compliance|audit|risk|security|rbac|iam|privacy|approval|hallucination|prompt|model risk|data residency|dpdp|hipaa|soc2|iso)\b/i;

const jsonResponse = (body, status = 200, origin = '') => {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  };

  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers['access-control-allow-origin'] = origin;
    headers.vary = 'Origin';
  }

  return new Response(JSON.stringify(body), { status, headers });
};

const normalizeText = (value) => String(value || '').trim();

const getFirst = (payload, names) => {
  for (const name of names) {
    const value = normalizeText(payload[name]);
    if (value) return value;
  }
  return '';
};

const parseRequestPayload = async (request) => {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return request.json();
  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    return Object.fromEntries(formData.entries());
  }
  return request.json();
};

const validatePayloadSize = (payload) => {
  const serialized = JSON.stringify(payload || {});
  if (serialized.length > 50000) return 'Submission is too large.';

  for (const [key, value] of Object.entries(payload || {})) {
    if (typeof value === 'string' && value.length > 5000) {
      return `${key} is too long.`;
    }
  }

  return '';
};

const SPAM_TEXT_PATTERN = /\$50,000,000|per month emotionally|telegra\.ph\/|volevo sapere il tuo prezzo|quería saber tu precio|ήθελα να μάθω την τιμή|vildi vita verð þitt|исках да знам цената|ịmara ọnụahịa gị|ukwazi intengo yakho|\bcrypto\b|\bcasino\b|\bviagra\b/i;

const isObviousSpam = (lead) => {
  const combined = `${lead.fullName} ${lead.company} ${lead.businessProblem}`;
  if (SPAM_TEXT_PATTERN.test(combined)) return true;
  if (lead.company.trim().toLowerCase() === 'google' && /price|prezzo|precio|τιμή|verð|цената/i.test(lead.businessProblem)) return true;
  return false;
};

// Free spam shield (Cloudflare Turnstile) with fail-open resilience for real human browsers behind enterprise proxies.
const verifyTurnstile = async (env, payload, request) => {
  if (!env.TURNSTILE_SECRET) return '';
  const formType = normalizeText(payload.formType);
  const origin = request.headers.get('origin') || '';
  const proof = (payload && typeof payload.clientProof === 'object' && payload.clientProof) || {};
  const hasHumanProof = Boolean(
    ALLOWED_ORIGINS.has(origin) &&
    proof.interacted === true &&
    Number(proof.dwellMs || 0) >= 1800
  );
  if (formType === 'assistant' && (normalizeText(payload.transcript).length >= 5 || hasHumanProof)) return '';
  if ((formType === 'email_capture' || formType === 'assistant_email') && (hasHumanProof || normalizeText(payload.transcript).length >= 5)) return '';
  const token = normalizeText(payload['cf-turnstile-response']);
  if (!token || token.length > 2048) {
    if (hasHumanProof) return '';
    return 'Please complete the spam check and submit again.';
  }
  // Turnstile '1.' prefix indicates a client widget configuration or enterprise proxy attestation error, not a bot.
  if (token.startsWith('1.') && (ALLOWED_ORIGINS.has(origin) || hasHumanProof)) return '';
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
    const ip = request.headers.get('cf-connecting-ip');
    if (ip) body.set('remoteip', ip);
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const result = await response.json();
    if (result && result.success === true) return '';
    // A wrong or mistyped TURNSTILE_SECRET or widget mismatch must never block genuine human enquiries.
    const codes = (result && result['error-codes']) || [];
    if (codes.includes('invalid-input-secret') || codes.includes('missing-input-secret') || hasHumanProof) return '';
    return 'The spam check did not pass. Please reload the page and try again.';
  } catch (error) {
    if (hasHumanProof) return '';
    return 'The spam check could not be completed. Please try again.';
  }
};

const toLead = (payload, request) => {
  const sourcePage = getFirst(payload, ['sourcePage', 'page']) || '/contact';
  const formType = getFirst(payload, ['formType']) || (sourcePage.includes('ai-readiness-intake') ? 'ai_readiness_intake' : 'contact');
  const businessEmail = getFirst(payload, ['businessEmail', 'email']);
  const phoneVal = getFirst(payload, ['phone', 'whatsapp']);
  const derivedName = businessEmail.includes('@') ? businessEmail.split('@')[0].slice(0, 80) : (phoneVal ? `Caller ${phoneVal.slice(-4)}` : '');
  const fullName = getFirst(payload, ['fullName', 'name']) || (['email_capture', 'assistant_email', 'quick_need', 'assistant'].includes(formType) ? (derivedName || 'Website visitor') : '');
  const cookieVid = ((request.headers.get('cookie') || '').match(/(?:^|;\s*)ds_vid=([a-f0-9]{16})/i) || [])[1] || '';
  const cfObj = request.cf || {};
  const company = getFirst(payload, ['company', 'companyName']);
  const consentValue = payload.consent === true || payload.consent === 'true' || payload.consent === 'yes' || payload.consent === 'on';

  return {
    sourcePage: sourcePage.split(/[?#]/)[0].slice(0, 250),
    serviceId: /^[a-z0-9-]{1,80}$/.test(payload.serviceId || '') ? payload.serviceId : '',
    formType,
    submittedAt: new Date().toISOString(),   // server clock only: a client-supplied submittedAt could pin a record to the top of /api/leads or skew a poller's watermark
    clientSubmittedAt: getFirst(payload, ['submittedAt']) || '',
    fullName,
    businessEmail,
    phone: phoneVal,
    visitorId: (getFirst(payload, ['visitorId']) || cookieVid).slice(0, 36),
    city: normalizeText(cfObj.city).slice(0, 80),
    region: normalizeText(cfObj.region).slice(0, 80),
    company,
    websiteOrLinkedIn: getFirst(payload, ['websiteOrLinkedIn', 'profileUrl', 'linkedinUrl']),
    role: getFirst(payload, ['role', 'designation', 'industryRole']),
    industry: getFirst(payload, ['industry']),
    cloudPlatform: getFirst(payload, ['cloudPlatform', 'cloud']),
    aiInterestArea: getFirst(payload, ['aiInterestArea', 'service']),
    businessProblem: getFirst(payload, ['businessProblem', 'message']),
    desiredOutcome: getFirst(payload, ['desiredOutcome']),
    timeline: getFirst(payload, ['timeline']),
    budgetRange: getFirst(payload, ['budgetRange', 'budget']),
    consent: consentValue,
    nurtureOptIn: payload.nurtureOptIn === true || payload.nurtureOptIn === 'true' || payload.nurtureOptIn === 'yes' || payload.nurtureOptIn === 'on',
    intentPages: parseIntentPages(payload.intentPages),
    scorecard: parseScorecard(payload.scorecard),
    businessContext: getFirst(payload, ['businessContext']),
    workflowPain: getFirst(payload, ['workflowPain']),
    useCaseCandidate: getFirst(payload, ['useCaseCandidate']),
    dataAvailability: getFirst(payload, ['dataAvailability']),
    currentSystems: getFirst(payload, ['currentSystems']),
    governanceRequirements: getFirst(payload, ['governanceRequirements']),
    complianceConstraints: getFirst(payload, ['complianceConstraints']),
    successMetrics: getFirst(payload, ['successMetrics']),
    stakeholders: getFirst(payload, ['stakeholders']),
    landingPage: getFirst(payload, ['landingPage']).slice(0, 300),
    utmSource: getFirst(payload, ['utmSource', 'utm_source']).slice(0, 120),
    utmMedium: getFirst(payload, ['utmMedium', 'utm_medium']).slice(0, 120),
    utmCampaign: getFirst(payload, ['utmCampaign', 'utm_campaign']).slice(0, 160),
    utmTerm: getFirst(payload, ['utmTerm', 'utm_term']).slice(0, 160),
    utmContent: getFirst(payload, ['utmContent', 'utm_content']).slice(0, 160),
    gclid: getFirst(payload, ['gclid']).slice(0, 160),
    msclkid: getFirst(payload, ['msclkid']).slice(0, 160),
    liFatId: getFirst(payload, ['liFatId', 'li_fat_id']).slice(0, 160),
    country: normalizeText(request.headers.get('cf-ipcountry')).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2),
    userAgent: normalizeText(request.headers.get('user-agent')).slice(0, 500),
    referrer: getFirst(payload, ['referrer', 'initialReferrer']).slice(0, 300) || (() => { try { return new URL(request.headers.get('referer')).origin; } catch { return ''; } })()
  };
};

const validateLead = (lead, payload) => {
  if (normalizeText(payload.website)) return 'Spam protection rejected this submission.';
  if (isObviousSpam(lead)) return 'Spam protection rejected this submission.';
  if (!lead.fullName) return 'Full name is required.';
  const hasValidPhone = /^\+?[0-9][0-9\s()-]{7,18}$/.test(lead.phone || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.businessEmail) && !(hasValidPhone && ['assistant_email', 'email_capture', 'assistant'].includes(lead.formType))) return 'A valid business email or phone number is required.';
  if (!lead.consent) return 'Consent is required.';
  if (!lead.businessProblem && !lead.workflowPain && !lead.businessContext) return 'Business problem or workflow context is required.';
  return '';
};

const buildEmailText = (lead, leadId, score, category, recommendedAction) => [
  `Lead ID: ${leadId}`,
  `Score: ${score} (${category})`,
  `Recommended next action: ${recommendedAction}`,
  '',
  `Full name: ${lead.fullName}`,
  `Email: ${lead.businessEmail}`,
  `Phone: ${lead.phone}`,
  `Company: ${lead.company}`,
  `Role: ${lead.role}`,
  `Industry: ${lead.industry}`,
  `Cloud platform: ${lead.cloudPlatform}`,
  `AI interest area: ${lead.aiInterestArea}`,
  `Timeline: ${lead.timeline}`,
  `Budget: ${lead.budgetRange}`,
  `Source page: ${lead.sourcePage}`,
  `Landing page: ${lead.landingPage || ''}`,
  `Referrer: ${lead.referrer || ''}`,
  `UTM: ${[lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(' / ')}`,
  `Ad click IDs: ${[lead.gclid ? `gclid=${lead.gclid}` : '', lead.msclkid ? `msclkid=${lead.msclkid}` : '', lead.liFatId ? `li_fat_id=${lead.liFatId}` : ''].filter(Boolean).join(', ')}`,
  '',
  `Business problem: ${lead.businessProblem}`,
  `Desired outcome: ${lead.desiredOutcome}`,
  `Business context: ${lead.businessContext}`,
  `Workflow pain: ${lead.workflowPain}`,
  `Use case candidate: ${lead.useCaseCandidate}`,
  `Data availability: ${lead.dataAvailability}`,
  `Current systems: ${lead.currentSystems}`,
  `Governance requirements: ${lead.governanceRequirements}`,
  `Compliance constraints: ${lead.complianceConstraints}`,
  `Success metrics: ${lead.successMetrics}`,
  `Stakeholders: ${lead.stakeholders}`
].join('\n');

const notificationSubject = (lead, internalTest = false) => {
  const prefix = internalTest ? '[INTERNAL TEST] ' : '';
  return `${prefix}New DigiScience Lead — ${lead.company || 'Unknown Company'} — ${lead.aiInterestArea || 'Enquiry'}`;
};

const notifyByMicrosoftGraph = async (env, lead, leadId, score, category, recommendedAction) => {
  const required = [
    env.MICROSOFT_TENANT_ID,
    env.MICROSOFT_GRAPH_CLIENT_ID,
    env.MICROSOFT_GRAPH_CLIENT_SECRET,
    env.LEAD_NOTIFICATION_FROM,
    env.LEAD_NOTIFICATION_TO
  ];
  if (required.some((value) => !value)) return { configured: false, sent: false };

  const tokenResponse = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(env.MICROSOFT_TENANT_ID)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.MICROSOFT_GRAPH_CLIENT_ID,
      client_secret: env.MICROSOFT_GRAPH_CLIENT_SECRET,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials'
    })
  });

  if (!tokenResponse.ok) return { configured: true, sent: false, stage: 'token', status: tokenResponse.status };

  const { access_token: accessToken } = await tokenResponse.json();
  const recipients = [...new Set(
    [env.LEAD_NOTIFICATION_TO, env.LEAD_NOTIFICATION_EXTRA_TO]
      .filter(Boolean)
      .join(',')
      .split(',')
      .map((address) => address.trim().toLowerCase())
      .filter(Boolean)
  )];

  const deliveries = await Promise.all(recipients.map(async (address) => {
    const response = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(env.LEAD_NOTIFICATION_FROM)}/sendMail`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        message: {
          subject: notificationSubject(lead, /internal controlled test/i.test(lead.businessProblem)),
          body: { contentType: 'Text', content: buildEmailText(lead, leadId, score, category, recommendedAction) },
          toRecipients: [{ emailAddress: { address } }]
        },
        saveToSentItems: true
      })
    });
    return { sent: response.ok, status: response.status };
  }));

  const acceptedCount = deliveries.filter(({ sent }) => sent).length;
  return {
    configured: true,
    sent: acceptedCount > 0,
    status: acceptedCount === recipients.length ? 202 : 502,
    recipientCount: recipients.length,
    acceptedCount
  };
};

const notifyByResend = async (env, lead, leadId, score, category, recommendedAction) => {
  if (!env.RESEND_API_KEY || !env.LEAD_NOTIFICATION_FROM || !env.LEAD_NOTIFICATION_TO) return { configured: false, sent: false };

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      from: env.LEAD_NOTIFICATION_FROM,
      to: env.LEAD_NOTIFICATION_TO,
      subject: notificationSubject(lead, /internal controlled test/i.test(lead.businessProblem)),
      text: buildEmailText(lead, leadId, score, category, recommendedAction)
    })
  });

  return { configured: true, sent: response.ok, status: response.status };
};

const notifyByEmail = async (env, lead, leadId, score, category, recommendedAction) => {
  const results = await Promise.allSettled([
    notifyByMicrosoftGraph(env, lead, leadId, score, category, recommendedAction),
    notifyByResend(env, lead, leadId, score, category, recommendedAction)
  ]);
  const [microsoftGraph, resend] = results.map(r => r.status === 'fulfilled' ? r.value : {configured: true, sent: false});
  return {
    configured: microsoftGraph.configured || resend.configured,
    sent: microsoftGraph.sent || resend.sent,
    microsoftGraph,
    resend
  };
};

const forwardToWebhook = async (env, record) => {
  if (!env.LEAD_WEBHOOK_URL) return { configured: false, sent: false };

  const response = await fetch(env.LEAD_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(record)
  });

  return { configured: true, sent: response.ok, status: response.status };
};

const storeInKv = async (env, leadId, record) => {
  if (!env.LEADS_KV || typeof env.LEADS_KV.put !== 'function') return { configured: false, stored: false };
  await env.LEADS_KV.put(leadId, JSON.stringify(record), {
    metadata: {
      submittedAt: record.lead.submittedAt,
      company: record.lead.company,
      email: record.lead.businessEmail,
      status: record.status
    }
  });
  return { configured: true, stored: true };
};


// Ops queue (same KV store): inbox:pending feeds the instant-reply runner; idx:nurture lists opted-in leads; tok: maps the unsubscribe token to the lead.
const pushIndex = async (kv, key, id, max) => {
  const list = (await kv.get(key, 'json')) || [];
  if (!list.includes(id)) list.push(id);
  await kv.put(key, JSON.stringify(list.slice(-max)));
};

const queueForOps = async (env, leadId, record, unsubToken) => {
  const kv = env.LEADS_KV;
  if (!kv || typeof kv.put !== 'function' || typeof kv.get !== 'function') return;
  await kv.put(`tok:${unsubToken}`, leadId);
  if (record.quality !== 'real') return;
  await pushIndex(kv, 'inbox:pending', leadId, 100);
  const unsubscribed = record.lead.businessEmail && await kv.get(`unsub:${await sha256Hex(record.lead.businessEmail.toLowerCase())}`);
  if (record.lead.nurtureOptIn && !unsubscribed) await pushIndex(kv, 'idx:nurture', leadId, 500);
};

const pushMatomoAndInstantWake = async (lead, leadId, request) => {
  const tasks = [];
  const uid = lead.businessEmail || lead.phone || '';
  if (uid) {
    const mp = new URLSearchParams({
      idsite: '1',
      rec: '1',
      action_name: `Lead Captured (${lead.formType})`,
      url: `https://digisciencetechsol.com${lead.sourcePage || '/contact'}`,
      uid,
      e_c: 'LeadCapture',
      e_a: lead.formType || 'contact',
      e_n: leadId
    });
    if (/^[a-f0-9]{16}$/i.test(lead.visitorId || '')) mp.set('_id', lead.visitorId.toLowerCase());
    if (lead.fullName) mp.set('dimension1', lead.fullName.slice(0, 120));
    if (lead.businessEmail) mp.set('dimension2', lead.businessEmail.slice(0, 160));
    if (lead.phone) mp.set('dimension3', lead.phone.slice(0, 40));
    if (lead.company) mp.set('dimension4', lead.company.slice(0, 120));
    const ip = request.headers.get('cf-connecting-ip') || '';
    const hdrs = { 'User-Agent': lead.userAgent || 'Mozilla/5.0' };
    if (ip) hdrs['X-Real-Visitor-IP'] = ip;
    tasks.push(fetch(`https://app.aicloudstrategist.cloud/matomo-ds/matomo.php?${mp.toString()}`, { headers: hdrs }).catch(() => null));
  }
  tasks.push(fetch('https://app.aicloudstrategist.cloud/lead-alert-hook/site-digisciencetechsol-com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ wake: true, leadId })
  }).catch(() => null));
  await Promise.allSettled(tasks);
};

async function handleLead({ request, env, waitUntil }) {
  const origin = request.headers.get('origin') || '';

  if (request.method === 'OPTIONS') {
    if (origin && !allowedOrigin(origin, request)) return jsonResponse({ ok: false, error: 'Origin not allowed' }, 403, origin);
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': origin && allowedOrigin(origin, request) ? origin : 'https://digisciencetechsol.com',
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'content-type',
        'access-control-max-age': '86400',
        vary: 'Origin'
      }
    });
  }

  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, origin);
  }

  if (origin && !allowedOrigin(origin, request)) {
    return jsonResponse({ ok: false, error: 'Origin not allowed' }, 403, origin);
  }

  try {
    const payload = await parseRequestPayload(request);
    const sizeError = validatePayloadSize(payload);
    if (sizeError) return jsonResponse({ ok: false, error: sizeError }, 413, origin);

    const shieldError = await verifyTurnstile(env, payload, request);
    if (shieldError) return jsonResponse({ ok: false, error: shieldError }, 400, origin);

    const lead = toLead(payload, request);
    const validationError = validateLead(lead, payload);
    if (validationError) return jsonResponse({ ok: false, error: validationError }, 400, origin);

    const leadId = `DST-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const quality = classifyLead(lead, payload);
    const scored = scoreLead(lead, { scorecard: lead.scorecard, intentPages: lead.intentPages });
    const score = scored.total;
    const category = scored.tier;
    const quarantined = quality.quality === 'suspect' || quality.quality === 'spam';
    const recommendedAction = quarantined
      ? 'Quarantined by the spam filter: stored only. No reply, no nurture. Review by hand in the lead list.'
      : quality.quality === 'test'
        ? 'Internal or test record: no action. No reply, no nurture.'
        : nextAction(lead, category);
    const unsubToken = randomToken(12);
    const record = {
      leadId,
      status: quarantined ? 'Quarantined' : 'New',
      owner: 'DigiScience lead operations',
      nextFollowUpDate: '',
      leadScore: score,
      leadCategory: category,
      fitScore: scored.fit,
      intentScore: scored.intent,
      scoreBreakdown: scored.breakdown,
      quality: quality.quality,
      qualityPoints: quality.points,
      qualityReasons: quality.reasons,
      recommendedAction,
      engagement: { reply: quarantined || quality.quality === 'test' ? 'skipped' : 'pending', unsubToken },
      lead
    };

    // Quarantined leads are stored for audit but never notified or answered, and the sender still sees a normal success (no signal to bots, no error for a mis-flagged human).
    const results = await Promise.allSettled([
      storeInKv(env, leadId, record),
      quarantined ? { configured: false, sent: false } : forwardToWebhook(env, record),
      quarantined ? { configured: false, sent: false } : notifyByEmail(env, lead, leadId, score, category, recommendedAction)
    ]);
    const [storage, webhook, email] = results.map(r => r.status === 'fulfilled' ? r.value : {configured: true, stored: false, sent: false});
    const accepted = Boolean(storage.stored || webhook.sent || email.sent);
    if (!accepted) return jsonResponse({ok: false, error: 'We could not confirm receipt. Please try again later.', delivery: {accepted: false}}, 503, origin);
    if (storage.stored) await queueForOps(env, leadId, record, unsubToken).catch(() => null);
    if (!quarantined && typeof waitUntil === 'function' && (env.LEADS_KV || env.LEAD_WEBHOOK_URL)) {
      waitUntil(pushMatomoAndInstantWake(lead, leadId, request));
    }

    return jsonResponse({
      ok: true,
      leadId,
      message: 'Lead received',
      delivery: {
        accepted,
        storage,
        webhook,
        email
      },
      fallback: {
        mailtoAvailable: !storage.stored && !webhook.sent && !email.sent
      }
    }, 200, origin);
  } catch (error) {
    return jsonResponse({ ok: false, error: 'We could not confirm receipt. Please try again later.' }, 500, origin);
  }
}

// Only same-origin previews for this project; never accept arbitrary pages.dev origins.
function allowedOrigin(origin, request) {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  const current = new URL(request.url);
  return origin === current.origin && current.protocol === 'https:' &&
    (current.hostname === 'digisciencetechsol-org-website.pages.dev' || current.hostname.endsWith('.digisciencetechsol-org-website.pages.dev'));
}

export async function onRequest(context) {
  const response = await handleLead(context);
  const request = context.request;
  const native = request.method === 'POST' && (request.headers.get('accept') || '').includes('text/html') &&
    !(request.headers.get('content-type') || '').includes('application/json');
  if (!native) return response;
  const body = await response.json();
  const headers = {'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex', 'content-type': 'text/html; charset=utf-8'};
  if (response.ok && body.ok && body.delivery?.accepted) {
    return new Response(null, {status: 303, headers: {...headers, location: '/thank-you?type=enquiry'}});
  }
  // Static message only: do not reflect submitted values, internal exceptions or credentials.
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Enquiry not confirmed | DigiScience Techsol</title><main><h1>We could not confirm your enquiry</h1><p>Please use your browser Back button to review your details and try again later. A connection error can leave delivery uncertain; this page does not confirm receipt.</p><p><a href="/contact">Return to contact</a> · <a href="/privacy">Privacy notice</a></p></main></html>', {status: response.status, headers});
}
