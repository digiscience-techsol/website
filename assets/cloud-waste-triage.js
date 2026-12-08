/**
 * Cloud cost-waste estimator + triage — value first, optional contact gate.
 * Pure client-side; no spend data leaves the browser unless the visitor opts in.
 */
(() => {
  if (window.__CLOUD_WASTE_TRIAGE__) return;
  window.__CLOUD_WASTE_TRIAGE__ = true;

  const mount = document.querySelector("[data-cloud-waste-triage]");
  if (!mount) return;

  const cfg = Object.assign(
    {
      brand: "DigiScience",
      wa: "918448160510",
      waText: "Hi DigiScience, I completed the cloud waste estimator and want the action checklist",
      identify: "ds",
      privacy: "/privacy",
      book: "https://cal.com/digiscience/30-min-free-cloud-assessment",
      costReview: "/cloud-ai-cost-review",
    },
    (() => {
      try {
        return JSON.parse(mount.getAttribute("data-config") || "{}");
      } catch (_) {
        return {};
      }
    })()
  );

  const USD_INR_DISPLAY = 83;

  const questions = [
    {
      id: "cloud",
      q: "Where is most of the spend you care about?",
      options: [
        { v: "aws", l: "AWS" },
        { v: "azure", l: "Azure" },
        { v: "gcp", l: "GCP / Google Cloud" },
        { v: "k8s", l: "Kubernetes (any cloud)" },
        { v: "multi", l: "Multi-cloud / unclear" },
      ],
    },
    {
      id: "pain",
      q: "What hurts most right now?",
      options: [
        { v: "idle", l: "Idle / oversized compute or GPU" },
        { v: "owners", l: "Nobody owns shared platform cost" },
        { v: "bill", l: "Bill shock / unexplained spikes" },
        { v: "alloc", l: "Can't allocate cost to products/teams" },
        { v: "commit", l: "Commitments / Savings Plans unclear" },
      ],
    },
    {
      id: "maturity",
      q: "How clear is ownership today?",
      options: [
        { v: "none", l: "Mostly unclear" },
        { v: "partial", l: "Some tags / some owners" },
        { v: "good", l: "Most spend has an owner" },
      ],
    },
    {
      id: "spend",
      q: "Rough monthly cloud/AI spend in scope?",
      options: [
        { v: "lt25", l: "Under $25k / ₹20L" },
        { v: "25_100", l: "$25k–$100k / ₹20L–₹80L" },
        { v: "gt100", l: "Over $100k / ₹80L" },
        { v: "unknown", l: "Not sure yet" },
      ],
    },
  ];

  const answers = {};
  let step = 0;
  let spendOverrideUsd = null;
  let startedTracked = false;

  const spendMidUsd = (spendKey) => {
    const map = { lt25: 17500, "25_100": 62500, gt100: 175000, unknown: null };
    return map[spendKey] ?? null;
  };

  const track = (name, params) => {
    try {
      if (typeof window.dsTrackEvent === "function") window.dsTrackEvent(name, params || {});
      else if (typeof window.gtag === "function") window.gtag("event", name, params || {});
    } catch (_) {}
  };

  const fmtUsd = (n) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
  const fmtInr = (n) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

  /**
   * Illustrative bands only — planning model tied to pain category (see standards brief).
   * Not a savings guarantee or substitute for billing export analysis.
   */
  const estimateWaste = (ans, monthlyUsd) => {
    if (!monthlyUsd || monthlyUsd <= 0) return null;
    const painBands = {
      idle: { low: 0.1, high: 0.28 },
      owners: { low: 0.08, high: 0.22 },
      bill: { low: 0.05, high: 0.15 },
      alloc: { low: 0.09, high: 0.24 },
      commit: { low: 0.06, high: 0.18 },
    };
    const band = painBands[ans.pain] || painBands.owners;
    let lowPct = band.low;
    let highPct = band.high;
    if (ans.maturity === "none") {
      lowPct += 0.03;
      highPct += 0.05;
    } else if (ans.maturity === "partial") {
      lowPct += 0.015;
      highPct += 0.025;
    }
    const wasteLow = monthlyUsd * lowPct;
    const wasteHigh = monthlyUsd * highPct;
    const leversByPain = {
      idle: [
        { label: "Rightsize or stop idle compute / GPU", share: 0.42 },
        { label: "Clean orphaned volumes & snapshots", share: 0.22 },
        { label: "Tighten autoscale / scheduled shutdown", share: 0.18 },
      ],
      owners: [
        { label: "Map owned vs shared vs unallocated spend", share: 0.38 },
        { label: "Tag enforcement on shared platforms", share: 0.28 },
        { label: "Chargeback/showback for K8s & data platforms", share: 0.2 },
      ],
      bill: [
        { label: "Baseline normal run-rate; isolate spike drivers", share: 0.4 },
        { label: "Alert on anomaly thresholds (not monthly surprise)", share: 0.3 },
        { label: "Verify new services & data egress after releases", share: 0.18 },
      ],
      alloc: [
        { label: "Allocation rules for shared services", share: 0.4 },
        { label: "Namespace / project ownership on Kubernetes", share: 0.28 },
        { label: "Finance-ready cost dimensions in exports", share: 0.2 },
      ],
      commit: [
        { label: "Match commitments to durable demand curves", share: 0.38 },
        { label: "Review Savings Plans / RIs vs on-demand mix", share: 0.32 },
        { label: "Spot / flex where blast radius is bounded", share: 0.15 },
      ],
    };
    const cloudExtra = {
      aws: "Check EC2/EKS/RDS and member accounts first.",
      azure: "Check subscriptions, AKS, and reservation coverage.",
      gcp: "Check projects, GKE, BigQuery/Vertex SKUs.",
      k8s: "Attribute namespace/node pools before cluster-wide cuts.",
      multi: "Stabilise one estate boundary before tooling sprawl.",
    };
    const levers = (leversByPain[ans.pain] || leversByPain.owners).map((l) => ({
      ...l,
      lowUsd: wasteLow * l.share,
      highUsd: wasteHigh * l.share,
    }));
    return {
      monthlyUsd,
      wasteLow,
      wasteHigh,
      lowPct,
      highPct,
      levers,
      cloudNote: cloudExtra[ans.cloud] || cloudExtra.multi,
    };
  };

  const scoreResult = () => {
    let urgency = 1;
    if (answers.pain === "bill" || answers.pain === "idle") urgency += 2;
    if (answers.pain === "owners" || answers.pain === "alloc") urgency += 2;
    if (answers.maturity === "none") urgency += 2;
    if (answers.maturity === "partial") urgency += 1;
    if (answers.spend === "gt100") urgency += 2;
    if (answers.spend === "25_100") urgency += 1;
    const band = urgency >= 6 ? "high" : urgency >= 4 ? "medium" : "low";
    const titles = {
      high: "High priority: ownership gaps are blocking safe cuts",
      medium: "Medium priority: clarify owners before rightsizing",
      low: "Lower urgency: tighten measurement, then optimize",
    };
    const actions = {
      idle: "Inventory idle/oversized estates; hold cuts until an owner confirms blast radius.",
      owners: "Build an owned vs shared vs unallocated map before any savings campaign.",
      bill: "Isolate spike drivers with a dated baseline; don't average anomalies into 'savings'.",
      alloc: "Fix allocation rules for shared platforms and Kubernetes namespaces first.",
      commit: "Review commitment coverage against durable demand — not last month's peak alone.",
    };
    const cloudHint = {
      aws: "Focus first on EC2/EKS/RDS and untagged accounts.",
      azure: "Focus first on subscriptions, AKS, and Cost Management exports.",
      gcp: "Focus first on projects, GKE, and BigQuery/Vertex where material.",
      k8s: "Focus first on namespace/node-pool ownership and idle capacity.",
      multi: "Pick one estate boundary before multi-cloud tooling.",
    };
    const monthlyDefault = spendOverrideUsd ?? spendMidUsd(answers.spend);
    const waste = estimateWaste(answers, monthlyDefault);
    return {
      band,
      title: titles[band],
      action: actions[answers.pain] || actions.owners,
      cloud: cloudHint[answers.cloud] || cloudHint.multi,
      urgency,
      waste,
    };
  };

  const el = (html) => {
    const d = document.createElement("div");
    d.innerHTML = html.trim();
    return d.firstElementChild;
  };

  const renderWasteBlock = (result, container) => {
    const block = container.querySelector("#cwt-waste-block");
    if (!block) return;
    const est = result.waste;
    const spendField = container.querySelector("#cwt-spend-usd");
    const monthlyInput = spendField ? Number(spendField.value) : null;
    const monthlyUsd =
      monthlyInput > 0 ? monthlyInput : spendOverrideUsd ?? spendMidUsd(answers.spend);
    const refreshed = estimateWaste(answers, monthlyUsd);
    const body = block.querySelector(".cwt-waste-body");
    if (!refreshed || !body) {
      body.innerHTML = `<p>Enter a rough monthly cloud/AI spend (USD) below to size an illustrative waste range. This is a model band for planning — not your invoice.</p>`;
      return;
    }
    const leverRows = refreshed.levers
      .map(
        (l) =>
          `<li><strong>${l.label}</strong> — about ${fmtUsd(l.lowUsd)}–${fmtUsd(l.highUsd)}/mo <span class="cwt-muted">(illustrative)</span></li>`
      )
      .join("");
    body.innerHTML = `
      <p class="cwt-waste-headline">Illustrative addressable waste: <strong>${fmtUsd(refreshed.wasteLow)}–${fmtUsd(
      refreshed.wasteHigh
    )}</strong> / month <span class="cwt-muted">(~${fmtInr(refreshed.wasteLow * USD_INR_DISPLAY)}–${fmtInr(
      refreshed.wasteHigh * USD_INR_DISPLAY
    )} at ₹${USD_INR_DISPLAY}/USD display only)</span></p>
      <p class="cwt-muted">Based on ${fmtUsd(refreshed.monthlyUsd)}/mo in scope and typical FinOps waste patterns for your pain type (${Math.round(
      refreshed.lowPct * 100
    )}–${Math.round(refreshed.highPct * 100)}% planning band). Not a savings guarantee.</p>
      <p>${refreshed.cloudNote}</p>
      <h4>Top levers to validate first</h4>
      <ol class="cwt-levers">${leverRows}</ol>
    `;
    result.waste = refreshed;
  };

  const render = () => {
    mount.innerHTML = "";
    if (step < questions.length) {
      const item = questions[step];
      const card = el(`<div class="cwt-card" role="group" aria-labelledby="cwt-q">
        <p class="cwt-progress">Step ${step + 1} of ${questions.length}</p>
        <h3 id="cwt-q">${item.q}</h3>
        <div class="cwt-options"></div>
      </div>`);
      const opts = card.querySelector(".cwt-options");
      item.options.forEach((o) => {
        const b = el(`<button type="button" class="cwt-option">${o.l}</button>`);
        b.addEventListener("click", () => {
          if (!startedTracked) {
            startedTracked = true;
            track("cloud_waste_triage_start", { form_name: "cloud_waste_triage" });
          }
          answers[item.id] = o.v;
          step += 1;
          render();
        });
        opts.appendChild(b);
      });
      mount.appendChild(card);
      return;
    }

    const result = scoreResult();
    const summary = el(`<div class="cwt-card cwt-result" id="cwt-result">
      <p class="cwt-eyebrow">Your result · shown before any contact ask</p>
      <h3>${result.title}</h3>
      <p><strong>Priority:</strong> ${result.band.toUpperCase()} (score ${result.urgency}/8)</p>
      <ul>
        <li>${result.action}</li>
        <li>${result.cloud}</li>
        <li>Next: act / investigate / hold — only where evidence allows.</li>
      </ul>
      <div class="cwt-waste" id="cwt-waste-block" aria-live="polite">
        <h4>Cost-waste estimate (browser-only)</h4>
        <label class="cwt-spend-label" for="cwt-spend-usd">Monthly cloud/AI spend in scope (USD, estimate is fine)</label>
        <input type="number" id="cwt-spend-usd" class="cwt-spend-input" min="1000" step="500" placeholder="e.g. 50000" value="${
          result.waste ? result.waste.monthlyUsd : ""
        }" inputmode="decimal" />
        <div class="cwt-waste-body"></div>
      </div>
      <div class="cwt-next-service" id="cwt-export-enquiry">
        <h4>Validate on your billing export (optional next step)</h4>
        <p>Billing export only — no production credentials. <strong>Cloud &amp; AI Cost Review</strong> (INR 24,999 / USD 499, five working days) ranks waste patterns on your data; AI-assisted, accountable owner Rajiv DG. Refund terms on eligible reviews. You can keep using this estimator without enquiring.</p>
        <a class="button button-primary cwt-enquiry-contact" href="/contact?service=cost-review#lead-form">Start Cost Review enquiry</a>
        <p class="cwt-note"><a href="${cfg.costReview}" class="cwt-cost-review-link">Full service scope</a> · <a href="/proof-assets/sample-cloud-ai-cost-review">Sample report (synthetic)</a></p>
      </div>
      <p class="cwt-note">This tool is a decision aid, not a savings guarantee. No cloud credentials required for the estimate.</p>
      <div class="cwt-gate" id="cwt-gate">
        <h4>Get the 1-page action checklist (optional)</h4>
        <p>WhatsApp is fastest in India. Or leave WhatsApp / work email and we'll send the checklist for your answers (opt-in under our Privacy Policy).</p>
        <form class="cwt-form" novalidate>
          <input type="text" name="website" class="cwt-honeypot" tabindex="-1" autocomplete="off" aria-hidden="true">
          <input name="name" type="text" maxlength="80" placeholder="First name (optional)" autocomplete="given-name">
          <input name="phone" type="tel" maxlength="40" placeholder="WhatsApp number (preferred)" autocomplete="tel" inputmode="tel">
          <input name="email" type="email" maxlength="180" placeholder="Work email" autocomplete="email" inputmode="email">
          <label class="cwt-consent"><input type="checkbox" name="consent" value="yes" required> I agree to the <a href="${cfg.privacy}">Privacy Policy</a> for this follow-up.</label>
          <div class="cwt-actions">
            <a class="button button-secondary cwt-wa" href="https://wa.me/${cfg.wa}?text=${encodeURIComponent(
      cfg.waText +
        " | cloud:" +
        (answers.cloud || "") +
        " | pain:" +
        (answers.pain || "") +
        " | band:" +
        result.band
    )}">WhatsApp the checklist</a>
            <button type="submit" class="button button-secondary">Email / send details</button>
          </div>
          <p class="cwt-status" role="status" aria-live="polite"></p>
        </form>
      </div>
    </div>`);
    mount.appendChild(summary);

    renderWasteBlock(result, summary);
    track("cloud_waste_triage_complete", {
      form_name: "cloud_waste_triage",
      band: result.band,
      pain: answers.pain || "",
      spend_band: answers.spend || "",
    });

    const spendInput = summary.querySelector("#cwt-spend-usd");
    spendInput.addEventListener("input", () => {
      const v = Number(spendInput.value);
      spendOverrideUsd = v > 0 ? v : null;
      renderWasteBlock(result, summary);
    });

    const enquiryContact = summary.querySelector(".cwt-enquiry-contact");
    enquiryContact.addEventListener("click", () => {
      track("click_waste_estimator_enquiry", {
        form_name: "cloud_waste_triage",
        source: "estimator_result",
        service: "cost-review",
      });
    });
    const costReviewLink = summary.querySelector(".cwt-cost-review-link");
    costReviewLink.addEventListener("click", () => {
      track("click_service_cost-review", { form_name: "cloud_waste_triage", source: "estimator_inline_link" });
    });

    const form = summary.querySelector(".cwt-form");
    const status = summary.querySelector(".cwt-status");
    const wa = summary.querySelector(".cwt-wa");
    wa.addEventListener("click", () => {
      beacon({ name: "", email: "", phone: "", contact_source: "cloud_waste_triage_whatsapp" });
    });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (form.website.value) return;
      if (!form.consent.checked) {
        status.textContent = "Please confirm privacy consent.";
        return;
      }
      const name = form.name.value.trim();
      const email = form.email.value.trim();
      const phone = form.phone.value.trim();
      if (!email && !phone) {
        status.textContent = "Enter WhatsApp or work email.";
        return;
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.textContent = "Enter a valid work email, or use WhatsApp only.";
        return;
      }
      status.textContent = "Sending…";
      const wasteNote = result.waste
        ? `waste_est=${Math.round(result.waste.wasteLow)}-${Math.round(result.waste.wasteHigh)}_usd`
        : "";
      await beacon({
        name,
        email,
        phone,
        contact_source: "cloud_waste_triage",
        company: "",
        chatTurns: 1,
      });
      try {
        if (cfg.identify === "aics") {
          await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({
              name: name || "Triage visitor",
              email,
              phone,
              contact: email || phone,
              privacy_consent: "yes",
              service: "Cloud waste estimator checklist",
              stage: "Estimator post-result gate",
              need: `cloud=${answers.cloud};pain=${answers.pain};maturity=${answers.maturity};spend=${answers.spend};band=${result.band};${wasteNote}`,
              message: "Requested 1-page action checklist after cloud waste estimator.",
              landing_page: location.href,
              visitor_id: window.aicsVisitorId || "",
            }),
          });
        } else if (typeof window.submitLeadPayload === "function") {
          await window.submitLeadPayload({
            formType: "cloud_waste_triage",
            name: name || "Triage visitor",
            email,
            phone,
            need: `cloud=${answers.cloud};pain=${answers.pain};band=${result.band};${wasteNote}`,
            privacy_consent: "yes",
          });
        } else {
          await fetch("/api/lead", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({
              formType: "cloud_waste_triage",
              name: name || "Triage visitor",
              email,
              phone,
              need: `cloud=${answers.cloud};pain=${answers.pain};band=${result.band};${wasteNote}`,
              privacyConsent: "yes",
              page: location.pathname,
            }),
          });
        }
      } catch (_) {}
      status.textContent = "Thanks — checklist follow-up is queued. You can also WhatsApp us anytime.";
      form.querySelector("button[type=submit]").disabled = true;
    });
  };

  function beacon(extra) {
    try {
      if (cfg.identify === "aics" && typeof window.aicsIdentifyBeacon === "function") {
        return window.aicsIdentifyBeacon(extra);
      }
      if (typeof window.dsIdentifyBeacon === "function") {
        return window.dsIdentifyBeacon(extra);
      }
    } catch (_) {}
    return Promise.resolve();
  }

  if (!document.getElementById("cwt-styles")) {
    const s = document.createElement("style");
    s.id = "cwt-styles";
    s.textContent = `
      [data-cloud-waste-triage]{margin:1.5rem 0}
      .cwt-card{border:1px solid rgba(0,0,0,.12);padding:1.25rem 1.35rem;border-radius:12px;background:rgba(255,255,255,.72);max-width:40rem}
      .cwt-progress,.cwt-eyebrow{font-size:.8rem;letter-spacing:.04em;text-transform:uppercase;opacity:.7;margin:0 0 .5rem}
      .cwt-options{display:grid;gap:.55rem;margin-top:1rem}
      .cwt-option,.cwt-actions .button, .cwt-actions a.button{display:inline-flex;align-items:center;justify-content:center;padding:.7rem 1rem;border-radius:8px;border:1px solid rgba(0,0,0,.18);background:#fff;cursor:pointer;text-decoration:none;color:inherit;font:inherit}
      .cwt-option:hover{border-color:#0b6e4f}
      .cwt-form{display:grid;gap:.55rem;margin-top:.75rem}
      .cwt-form input[type=text],.cwt-form input[type=email],.cwt-form input[type=tel],.cwt-spend-input{padding:.65rem .75rem;border:1px solid rgba(0,0,0,.2);border-radius:8px;font:inherit;max-width:14rem}
      .cwt-honeypot{position:absolute;left:-9999px;opacity:0;height:0;width:0}
      .cwt-consent{font-size:.9rem;display:flex;gap:.45rem;align-items:flex-start}
      .cwt-actions{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.35rem}
      .cwt-actions .button-primary, a.button-primary,.cwt-next-service a.button-primary{background:#0b6e4f;color:#fff;border-color:#0b6e4f}
      .cwt-note,.cwt-status,.cwt-muted{font-size:.92rem;opacity:.85}
      .cwt-waste{margin:1.1rem 0;padding:1rem;border-radius:10px;background:rgba(11,110,79,.06);border:1px solid rgba(11,110,79,.15)}
      .cwt-waste-headline{font-size:1.05rem}
      .cwt-levers{margin:.5rem 0 0 1.1rem;padding:0}
      .cwt-next-service{margin:1.1rem 0;padding:1rem 0;border-top:1px solid rgba(0,0,0,.1)}
      .cwt-spend-label{display:block;font-size:.9rem;margin:.35rem 0 .25rem}
      .cwt-gate{margin-top:1.25rem;padding-top:1rem;border-top:1px dashed rgba(0,0,0,.15)}
    `;
    document.head.appendChild(s);
  }

  render();
})();