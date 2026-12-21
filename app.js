/* ============================================================
   Thorn Baker Group — PAYE Registration
   Multi-step wizard: validation, formatting, autosave, review
   ============================================================ */
(function () {
  "use strict";

  const form        = document.getElementById("payeForm");
  const panels      = [...form.querySelectorAll(".step-panel")];
  const stepperList = document.getElementById("stepperList");
  const stepperFill = document.getElementById("stepperFill");
  const prevBtn     = document.getElementById("prevBtn");
  const nextBtn     = document.getElementById("nextBtn");
  const clearBtn    = document.getElementById("clearBtn");
  const formNav     = document.getElementById("formNav");
  const draftBadge  = document.getElementById("draftBadge");
  const DRAFT_KEY   = "tbg_paye_draft_v1";
  const LAST_STEP   = panels.length - 2;          // last real step = Review
  const SUCCESS_STEP = panels.length - 1;

  let current = 0;

  /* ---------- Stepper ---------- */
  const formSteps = panels.slice(0, LAST_STEP + 1);
  formSteps.forEach((panel, i) => {
    const li = document.createElement("li");
    li.textContent = panel.dataset.title;
    li.dataset.num = i + 1;
    li.addEventListener("click", () => { if (i < current) goTo(i); });
    stepperList.appendChild(li);
  });
  const stepItems = [...stepperList.children];

  /* ---------- Input formatters ---------- */
  const ni = document.getElementById("niNumber");
  ni.addEventListener("input", () => {
    ni.value = ni.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
      .replace(/^([A-Z]{2})(\d{0,2})(\d{0,2})(\d{0,2})([A-D]?)$/, (_, a, b, c, d, e) =>
        [a, b, c, d, e].filter(Boolean).join(" "));
  });

  const sortCode = document.getElementById("sortCode");
  sortCode.addEventListener("input", () => {
    const d = sortCode.value.replace(/\D/g, "").slice(0, 6);
    sortCode.value = [d.slice(0, 2), d.slice(2, 4), d.slice(4, 6)]
      .filter(Boolean).join("-");
  });

  const accountNumber = document.getElementById("accountNumber");
  accountNumber.addEventListener("input", () => {
    accountNumber.value = accountNumber.value.replace(/\D/g, "").slice(0, 8);
  });

  const postcode = document.getElementById("postcode");
  postcode.addEventListener("input", () => {
    postcode.value = postcode.value.toUpperCase().replace(/\s{2,}/g, " ").trimStart().slice(0, 8);
  });

  /* ---------- File input names ---------- */
  form.querySelectorAll('input[type="file"]').forEach(input => {
    input.addEventListener("change", () => {
      const label = form.querySelector(`[data-name-for="${input.id}"]`);
      if (!label) return;
      if (input.files.length) {
        label.textContent = input.files[0].name;
        label.classList.add("has-file");
      } else {
        label.textContent = "Choose file…";
        label.classList.remove("has-file");
      }
      saveDraft();
    });
  });

  /* ---------- Student loan toggle ---------- */
  const loanPlans = document.getElementById("loanPlans");
  form.querySelectorAll('input[name="hasLoan"]').forEach(radio => {
    radio.addEventListener("change", () => {
      loanPlans.hidden = radio.value !== "yes" || !radio.checked;
    });
  });

  /* ---------- Validation ---------- */
  const validators = {
    required: v => v.trim() !== "",
    email:    v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),
    phone:    v => v.replace(/[\s()+-]/g, "").length >= 10 && /^[+()\d\s-]+$/.test(v),
    ni:       v => /^[A-CEGHJ-PR-TW-Z]{2}\d{6}[A-D]$/i.test(v.replace(/\s/g, "")),
    sortCode: v => /^\d{2}-\d{2}-\d{2}$/.test(v),
    account:  v => /^\d{8}$/.test(v),
    postcode: v => /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(v.trim()),
  };

  const messages = {
    required:  "This field is required.",
    email:     "Enter a valid email address.",
    phone:     "Enter a valid phone number.",
    ni:        "Enter a valid NI number, e.g. QQ 12 34 56 A.",
    sortCode:  "Sort code must be 6 digits (00-00-00).",
    account:   "Account number must be 8 digits.",
    postcode:  "Enter a valid UK postcode.",
  };

  // Per-field validator map (required first, then format)
  const fieldRules = {
    niNumber:        ["required", "ni"],
    sortCode:        ["required", "sortCode"],
    accountNumber:   ["required", "account"],
    postcode:        ["required", "postcode"],
    email:           ["required", "email"],
    phone:           ["required", "phone"],
    emergencyPhone:  ["required", "phone"],
    firstName:       ["required"],
    lastName:        ["required"],
    dob:             ["required"],
    address1:        ["required"],
    town:            ["required"],
    division:        ["required"],
    branch:          ["required"],
    jobTitle:        ["required"],
    startDate:       ["required"],
    accountName:     ["required"],
    bankName:        ["required"],
    emergencyName:   ["required"],
    emergencyRelation: ["required"],
  };

  function showError(name, msg) {
    const el = form.querySelector(`[data-error-for="${name}"]`);
    if (el) { el.textContent = msg; el.classList.add("show"); }
    const field = form.elements[name];
    if (field && field.classList) field.classList.add("invalid");
  }
  function clearError(name) {
    const el = form.querySelector(`[data-error-for="${name}"]`);
    if (el) el.classList.remove("show");
    const field = form.elements[name];
    if (field && field.classList) field.classList.remove("invalid");
  }

  function validateField(input) {
    const rules = fieldRules[input.id];
    if (!rules) return true;
    const value = input.value || "";
    for (const rule of rules) {
      if (!validators[rule](value)) {
        showError(input.name || input.id, messages[rule]);
        return false;
      }
    }
    clearError(input.name || input.id);
    return true;
  }

  function validateStep(stepIndex) {
    const panel = panels[stepIndex];
    let valid = true;

    // text/select/date fields
    panel.querySelectorAll("input[required], select[required]").forEach(input => {
      if (input.type === "radio" || input.type === "checkbox" || input.type === "file") return;
      if (!validateField(input)) valid = false;
    });

    // required radio groups
    const radioNames = new Set();
    panel.querySelectorAll('input[type="radio"][required]').forEach(r => radioNames.add(r.name));
    radioNames.forEach(name => {
      if (!form.querySelector(`input[name="${name}"]:checked`)) {
        showError(name, messages.required);
        valid = false;
      } else clearError(name);
    });

    // required checkboxes
    panel.querySelectorAll('input[type="checkbox"][required]').forEach(cb => {
      if (!cb.checked) { showError(cb.name, messages.required); valid = false; }
      else clearError(cb.name);
    });

    return valid;
  }

  // Live validation on blur + input (once touched)
  form.addEventListener("focusout", e => {
    if (e.target.matches("input, select")) validateField(e.target);
  });
  form.addEventListener("input", e => {
    const el = form.querySelector(`[data-error-for="${e.target.name}"]`);
    if (el && el.classList.contains("show")) validateField(e.target);
    if (e.target.type === "radio") clearError(e.target.name);
    if (e.target.type === "checkbox" && e.target.required) clearError(e.target.name);
    saveDraft();
  });
  form.addEventListener("change", e => {
    if (e.target.type === "radio") clearError(e.target.name);
    saveDraft();
  });

  /* ---------- Draft autosave ---------- */
  let saveTimer;
  function saveDraft() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const data = {};
      new FormData(form).forEach((v, k) => {
        if (v instanceof File) return;
        if (data[k] === undefined) data[k] = v;
        else if (Array.isArray(data[k])) data[k].push(v);
        else data[k] = [data[k], v];
      });
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ data, savedAt: Date.now() }));
        draftBadge.hidden = false;
      } catch (_) {}
    }, 350);
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const { data } = JSON.parse(raw);
      Object.entries(data || {}).forEach(([name, value]) => {
        const fields = form.querySelectorAll(`[name="${CSS.escape(name)}"]`);
        fields.forEach(f => {
          if (f.type === "radio")    f.checked = f.value === value;
          else if (f.type === "checkbox") {
            f.checked = Array.isArray(value) ? value.includes(f.value) : !!value;
          } else if (f.type !== "file") f.value = value;
        });
      });
      // restore dependent UI
      const loan = form.querySelector('input[name="hasLoan"]:checked');
      if (loan && loan.value === "yes") loanPlans.hidden = false;
      draftBadge.hidden = false;
    } catch (_) {}
  }

  clearBtn.addEventListener("click", () => {
    if (!confirm("Clear all entered details?")) return;
    localStorage.removeItem(DRAFT_KEY);
    form.reset();
    loanPlans.hidden = true;
    form.querySelectorAll(".field-error").forEach(e => e.classList.remove("show"));
    form.querySelectorAll(".invalid").forEach(e => e.classList.remove("invalid"));
    form.querySelectorAll(".upload-name").forEach(u => { u.textContent = "Choose file…"; u.classList.remove("has-file"); });
    draftBadge.hidden = true;
    goTo(0);
  });

  /* ---------- Navigation ---------- */
  function goTo(step) {
    panels.forEach((p, i) => (p.hidden = i !== step));
    stepItems.forEach((li, i) => {
      li.classList.toggle("active", i === step);
      li.classList.toggle("done", i < step);
      li.style.cursor = i < step ? "pointer" : "default";
    });
    stepperFill.style.width = `${(step / LAST_STEP) * 100}%`;

    prevBtn.hidden = step === 0 || step === SUCCESS_STEP;
    formNav.hidden = step === SUCCESS_STEP;
    nextBtn.textContent = step === LAST_STEP ? "Submit registration" : "Continue";
    clearBtn.hidden = step === LAST_STEP;

    if (step === LAST_STEP) buildReview();
    current = step;
    const panel = panels[step];
    const top = panel.getBoundingClientRect().top + window.scrollY - 140;
    window.scrollTo({ top, behavior: "smooth" });
    const first = panel.querySelector("input, select");
    if (first && step !== LAST_STEP) setTimeout(() => first.focus({ preventScroll: true }), 350);
  }

  nextBtn.addEventListener("click", () => {
    if (current === SUCCESS_STEP) return;
    if (!validateStep(current)) {
      const firstErr = panels[current].querySelector(".field-error.show, .invalid");
      if (firstErr) firstErr.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (current === LAST_STEP) return submit();
    goTo(current + 1);
  });

  prevBtn.addEventListener("click", () => goTo(Math.max(0, current - 1)));

  form.addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && e.target.type !== "checkbox") {
      e.preventDefault();
      nextBtn.click();
    }
  });
  form.addEventListener("submit", e => e.preventDefault());

  /* ---------- Review ---------- */
  const labelOf = id => {
    const el = document.getElementById(id);
    if (!el) return id;
    const label = form.querySelector(`label[for="${id}"]`);
    return label ? label.textContent.replace(/[*()]/g, "").replace(/optional/i, "").trim() : id;
  };

  const REVIEW_SECTIONS = [
    { title: "Personal details", step: 0, fields: ["title", "firstName", "middleName", "lastName", "dob", "niNumber", "gender"] },
    { title: "Contact & address", step: 1, fields: ["email", "phone", "address1", "address2", "town", "postcode"] },
    { title: "Employment", step: 2, fields: ["division", "branch", "jobTitle", "startDate", "consultant"] },
    { title: "Bank details", step: 3, fields: ["accountName", "bankName", "sortCode", "accountNumber", "rollNumber"] },
  ];

  function fmt(id, value) {
    if (!value) return "";
    if (id === "dob" || id === "startDate") {
      const d = new Date(value + "T00:00:00");
      return isNaN(d) ? value : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    }
    if (id === "accountNumber") return "••••" + value.slice(-4);
    return value;
  }

  function buildReview() {
    const host = document.getElementById("reviewSummary");
    host.innerHTML = "";

    REVIEW_SECTIONS.forEach(sec => {
      const box = document.createElement("div");
      box.className = "review-section";
      const dl = sec.fields.map(id => {
        const field = form.elements[id];
        const value = field ? fmt(id, field.value) : "";
        return `<div><dt>${labelOf(id)}</dt><dd class="${value ? "" : "empty"}">${value || "Not provided"}</dd></div>`;
      }).join("");
      box.innerHTML = `<header>${sec.title}<button type="button" data-goto="${sec.step}">Edit</button></header><dl>${dl}</dl>`;
      host.appendChild(box);
    });

    // Tax declaration
    const stmt = form.querySelector('input[name="starterStatement"]:checked');
    const stmtText = { A: "Statement A — first job since 6 April", B: "Statement B — only job, had work/benefits since 6 April", C: "Statement C — another job or pension" }[stmt?.value] || "";
    const loan = form.querySelector('input[name="hasLoan"]:checked');
    const plans = [...form.querySelectorAll('input[name="loanPlan"]:checked')].map(c => c.value).join(", ");
    const taxBox = document.createElement("div");
    taxBox.className = "review-section";
    taxBox.innerHTML = `<header>Tax &amp; loans<button type="button" data-goto="4">Edit</button></header>
      <dl>
        <div><dt>Starter declaration</dt><dd>${stmtText || "Not provided"}</dd></div>
        <div><dt>Student / postgraduate loan</dt><dd>${loan?.value === "yes" ? "Yes" + (plans ? ` — ${plans}` : "") : "No"}</dd></div>
      </dl>`;
    host.appendChild(taxBox);

    // Emergency + docs
    const docId = document.getElementById("docId").files[0];
    const docRtw = document.getElementById("docRtw").files[0];
    const ecBox = document.createElement("div");
    ecBox.className = "review-section";
    ecBox.innerHTML = `<header>Emergency &amp; documents<button type="button" data-goto="5">Edit</button></header>
      <dl>
        <div><dt>Emergency contact</dt><dd>${form.elements.emergencyName.value || "Not provided"}</dd></div>
        <div><dt>Relationship / phone</dt><dd>${[form.elements.emergencyRelation.value, form.elements.emergencyPhone.value].filter(Boolean).join(" — ") || "Not provided"}</dd></div>
        <div><dt>Photo ID</dt><dd>${docId ? docId.name : "Not provided"}</dd></div>
        <div><dt>Right to work</dt><dd>${docRtw ? docRtw.name : "Not provided"}</dd></div>
      </dl>`;
    host.appendChild(ecBox);

    host.querySelectorAll("[data-goto]").forEach(btn =>
      btn.addEventListener("click", () => goTo(+btn.dataset.goto)));
  }

  /* ---------- Submit ---------- */
  function submit() {
    nextBtn.disabled = true;
    nextBtn.textContent = "Submitting…";

    // Simulated submission — wire to a real endpoint when available
    const payload = {};
    new FormData(form).forEach((v, k) => {
      if (v instanceof File) { payload[k] = v.name || ""; return; }
      if (payload[k] === undefined) payload[k] = v;
      else if (Array.isArray(payload[k])) payload[k].push(v);
      else payload[k] = [payload[k], v];
    });
    console.log("PAYE registration payload:", payload);

    setTimeout(() => {
      const ref = "TBG-" + new Date().getFullYear() + "-" +
        Math.random().toString(36).slice(2, 8).toUpperCase();
      document.getElementById("referenceNumber").textContent = ref;
      localStorage.removeItem(DRAFT_KEY);
      draftBadge.hidden = true;
      nextBtn.disabled = false;
      goTo(SUCCESS_STEP);
    }, 900);
  }

  document.getElementById("startOver").addEventListener("click", () => {
    form.reset();
    loanPlans.hidden = true;
    form.querySelectorAll(".upload-name").forEach(u => { u.textContent = "Choose file…"; u.classList.remove("has-file"); });
    goTo(0);
  });

  /* ---------- Credit widget ---------- */
  const creditFab      = document.getElementById("creditFab");
  const creditPanel    = document.getElementById("creditPanel");
  const creditClose    = document.getElementById("creditClose");
  const creditBackdrop = document.getElementById("creditBackdrop");

  function setCreditOpen(open) {
    creditPanel.hidden = !open;
    creditBackdrop.hidden = !open;
    creditFab.setAttribute("aria-expanded", String(open));
    if (open) creditClose.focus({ preventScroll: true });
  }
  creditFab.addEventListener("click", () => setCreditOpen(creditPanel.hidden));
  creditClose.addEventListener("click", () => setCreditOpen(false));
  creditBackdrop.addEventListener("click", () => setCreditOpen(false));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !creditPanel.hidden) setCreditOpen(false);
  });

  /* ---------- Init ---------- */
  loadDraft();
  goTo(0);
})();
