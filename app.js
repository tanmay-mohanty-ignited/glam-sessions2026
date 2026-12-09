/* GLAM 2026 · Parallel Sessions portal
 * Flow: load data (Apps Script or sample) → render sessions grouped by day →
 * clash-aware selection → validate → POST to Apps Script → confirmation.
 */
(function () {
  "use strict";

  const CFG = Object.assign({
    API_URL: "", GLAM_URL: "", EMAIL_DOMAIN: "",
    SELECTION_MODE: "no-clash", COUNTDOWN_TO: "", PHOTO_DIR: "images/speakers/", GROUPS: [],
  }, (typeof window !== "undefined" && window.PORTAL_CONFIG) || {});

  /* ================= pure logic (unit-tested in tools/test_logic.js) ================= */

  const toMin = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };

  /** Two sessions clash if they share a date and their time ranges overlap.
   *  Touching ranges (14:00–14:45 and 14:45–15:30) do NOT clash. */
  function overlaps(a, b, mode) {
    if (a.id === b.id) return false;
    if (mode === "single") return true;
    return a.date === b.date && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
  }

  /** Selecting `newId` drops every already-selected session it clashes with. */
  function applySelection(selectedIds, newId, byId, mode) {
    const next = byId[newId];
    const removed = selectedIds.filter((id) => id !== newId && overlaps(byId[id], next, mode));
    const selected = selectedIds.filter((id) => !removed.includes(id) && id !== newId).concat(newId);
    return { selected, removed };
  }

  function clashesWith(ev, selectedIds, byId, mode) {
    return selectedIds.filter((id) => id !== ev.id).map((id) => byId[id]).filter((s) => overlaps(ev, s, mode));
  }

  function fmtTime(t) {
    const m = toMin(t); let h = Math.floor(m / 60); const mm = m % 60;
    const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12;
    return { text: h + ":" + String(mm).padStart(2, "0"), ap };
  }
  function fmtRange(s, e) {
    const a = fmtTime(s), b = fmtTime(e);
    return a.ap === b.ap ? `${a.text} – ${b.text} ${b.ap}` : `${a.text} ${a.ap} – ${b.text} ${b.ap}`;
  }
  const parseDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
  const fmtDate = (iso, opts) => parseDate(iso).toLocaleDateString("en-IN",
    opts || { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  /** Any valid email. If `domain` is set (e.g. "iima.ac.in"), it must also end with @domain. */
  function validEmail(email, domain) {
    const s = String(email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return false;
    return !domain || new RegExp("@" + domain.replace(/\./g, "\\.") + "$", "i").test(s);
  }
  function validPhone(p) {
    const s = String(p).trim();
    if (!/^\+?[\d\s\-()]+$/.test(s)) return false;
    const digits = s.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15;
  }

  /** Joins speakers onto events, drops incomplete rows, sorts, groups by date. */
  function normalise(raw) {
    const speakersById = {};
    (raw.speakers || []).forEach((s) => { if (s && s.id) speakersById[String(s.id).trim()] = s; });
    const pick = (ids) => (ids || []).map((id) => speakersById[String(id).trim()]).filter(Boolean);
    const events = (raw.events || [])
      .filter((e) => e && e.id && e.title && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.start && e.end && toMin(e.end) > toMin(e.start))
      .map((e) => Object.assign({}, e, { speakers: pick(e.speakerIds), moderators: pick(e.moderatorIds) }))
      .sort((a, b) => a.date.localeCompare(b.date) || toMin(a.start) - toMin(b.start) || a.title.localeCompare(b.title));
    const byId = {}; events.forEach((e) => { byId[e.id] = e; });
    const days = [];
    events.forEach((e) => {
      let day = days.find((d) => d.date === e.date);
      if (!day) { day = { date: e.date, events: [] }; days.push(day); }
      day.events.push(e);
    });
    return { events, byId, days, speakersById };
  }

  const logic = { toMin, overlaps, applySelection, clashesWith, fmtTime, fmtRange, validEmail, validPhone, normalise };
  if (typeof module !== "undefined" && module.exports) module.exports = logic;
  if (typeof document === "undefined") return;

  /* ================= UI ================= */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const initials = (name) => String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  const store = {
    get() { try { return JSON.parse(localStorage.getItem("glam-portal-last") || "null"); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem("glam-portal-last", JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
  };

  const ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const ICON_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  const ICON_CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';

  const state = { model: null, selected: [], attempted: false };
  const listTitles = (evs) => {
    const q = evs.map((e) => `“${e.title}”`);
    return q.length > 1 ? q.slice(0, -1).join(", ") + " and " + q[q.length - 1] : q[0];
  };
  const MODE = CFG.SELECTION_MODE === "single" ? "single" : "no-clash";

  function photoUrl(p) {
    if (!p) return "";
    return /^https?:\/\//i.test(p) ? p : CFG.PHOTO_DIR + encodeURIComponent(p);
  }
  function avatar(sp) {
    const url = photoUrl(sp.photo);
    return `<span class="avatar" data-initials="${esc(initials(sp.name))}">${url
      ? `<img src="${esc(url)}" alt="" loading="lazy">` : esc(initials(sp.name))}</span>`;
  }

  /* ---------- rendering ---------- */

  function personRow(sp, isMod) {
    const info = [sp.batch, sp.designation].filter(Boolean).join(" · ");
    return `<button type="button" class="person" data-sid="${esc(sp.id)}" aria-label="Read bio of ${esc(sp.name)}">
      ${avatar(sp)}
      <span class="person-text">
        <span class="person-name">${esc(sp.name)}${isMod ? '<span class="tag-mod">Moderator</span>' : ""}</span>
        ${info ? `<span class="person-info">${esc(info)}</span>` : ""}
      </span>
      <span class="person-more">Bio ›</span>
    </button>`;
  }

  function sessionCard(ev) {
    const people = ev.speakers.map((s) => personRow(s, false)).concat(ev.moderators.map((s) => personRow(s, true))).join("");
    const inputId = "pick-" + ev.id;
    return `<article class="card session" id="session-${esc(ev.id)}" data-id="${esc(ev.id)}">
      <div class="session-top">
        <span class="theme">${esc(ev.theme || "Session")}</span>
        <label class="pick" for="${esc(inputId)}">
          <input type="checkbox" id="${esc(inputId)}" value="${esc(ev.id)}" aria-describedby="clash-${esc(ev.id)}">
          <span class="pick-box" aria-hidden="true"></span><span class="pick-text">Select</span>
        </label>
      </div>
      <h4>${esc(ev.title)}</h4>
      <ul class="meta">
        <li>${ICON_CAL}${esc(fmtDate(ev.date, { weekday: "short", day: "numeric", month: "short" }))}</li>
        <li>${ICON_CLOCK}${esc(fmtRange(ev.start, ev.end))}</li>
        ${ev.venue ? `<li>${ICON_PIN}${esc(ev.venue)}</li>` : ""}
      </ul>
      ${ev.description ? `<p class="desc">${esc(ev.description)}</p>` : ""}
      ${people ? `<div class="people">${people}</div>` : ""}
      <p class="clash-note" id="clash-${esc(ev.id)}"></p>
    </article>`;
  }

  function glance(day) {
    if (day.events.length < 2) return "";
    const lo = Math.floor(Math.min(...day.events.map((e) => toMin(e.start))) / 30) * 30;
    const hi = Math.ceil(Math.max(...day.events.map((e) => toMin(e.end))) / 30) * 30;
    const span = Math.max(hi - lo, 30);
    const step = span <= 240 ? 30 : 60;
    const ticks = [];
    for (let t = lo; t <= hi; t += step) {
      const hh = String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
      const f = fmtTime(hh);
      ticks.push(`<span style="left:${((t - lo) / span) * 100}%">${f.text}${t === lo || t === hi ? " " + f.ap : ""}</span>`);
    }
    const rows = day.events.map((e) => {
      const left = ((toMin(e.start) - lo) / span) * 100;
      const width = ((toMin(e.end) - toMin(e.start)) / span) * 100;
      return `<button type="button" class="glance-row" data-goto="${esc(e.id)}" title="${esc(e.title)} · ${esc(fmtRange(e.start, e.end))}">
        <span class="glance-label">${esc(e.title)}</span>
        <span class="glance-track" style="--tick:${(step / span) * 100}%">
          <span class="glance-bar" style="left:${left}%;width:${width}%">${esc(fmtRange(e.start, e.end))}</span>
        </span>
      </button>`;
    }).join("");
    return `<div class="card glance">
      <p class="glance-title">At a glance</p>
      <div class="glance-axis"><span></span><div class="glance-ticks">${ticks.join("")}</div></div>
      ${rows}
    </div>`;
  }

  function renderSessions() {
    const { days } = state.model;
    const box = $("#sessions");
    if (!days.length) {
      box.innerHTML = `<div class="card state-card"><p>Sessions will appear here soon. Please check back later.</p></div>`;
      return;
    }
    box.innerHTML = days.map((day) => {
      const lo = day.events.reduce((m, e) => (toMin(e.start) < toMin(m) ? e.start : m), day.events[0].start);
      const hi = day.events.reduce((m, e) => (toMin(e.end) > toMin(m) ? e.end : m), day.events[0].end);
      const n = day.events.length;
      return `<div class="day">
        <div class="day-head"><h3>${esc(fmtDate(day.date))}</h3><span>${n} session${n > 1 ? "s" : ""} · ${esc(fmtRange(lo, hi))}</span></div>
        ${glance(day)}
        <div class="session-grid">${day.events.map(sessionCard).join("")}</div>
      </div>`;
    }).join("");
  }

  function renderHero() {
    const { days, events } = state.model;
    if (!events.length) return;
    if (days.length === 1) {
      const d = days[0];
      const lo = d.events.reduce((m, e) => (toMin(e.start) < toMin(m) ? e.start : m), d.events[0].start);
      const hi = d.events.reduce((m, e) => (toMin(e.end) > toMin(m) ? e.end : m), d.events[0].end);
      $("#heroDates").textContent = `Global Alumni Meet 2026 · ${fmtDate(d.date)} · ${fmtRange(lo, hi)}`;
    } else {
      $("#heroDates").textContent = "Global Alumni Meet 2026 · " +
        days.map((d) => fmtDate(d.date, { day: "numeric", month: "short" })).join(", ");
    }
  }

  /* ---------- selection ---------- */

  function syncSelectionUI() {
    const { byId } = state.model;
    const sel = state.selected;
    $$(".session").forEach((card) => {
      const ev = byId[card.dataset.id];
      const on = sel.includes(ev.id);
      card.classList.toggle("is-selected", on);
      $("input", card).checked = on;
      $(".pick-text", card).textContent = on ? "Selected" : "Select";
      const clashes = on ? [] : clashesWith(ev, sel, byId, MODE);
      card.classList.toggle("is-clash", clashes.length > 0);
      $(".clash-note", card).textContent = clashes.length
        ? (MODE === "single"
          ? `You've picked “${clashes[0].title}”. Choosing this one will replace it.`
          : `Overlaps with your ${clashes.length > 1 ? "picks" : "pick"} ${listTitles(clashes)}. Choosing this one will swap ${clashes.length > 1 ? "them" : "it"} out.`)
        : "";
    });
    $$(".glance-row").forEach((row) => {
      const id = row.dataset.goto;
      row.classList.toggle("is-selected", sel.includes(id));
      row.classList.toggle("is-clash", !sel.includes(id) && clashesWith(byId[id], sel, byId, MODE).length > 0);
    });
    const n = sel.length;
    $("#selCount").textContent = n ? `${n} session${n > 1 ? "s" : ""} selected` : "No sessions selected";
    $("#selList").textContent = sel.map((id) => byId[id]).sort((a, b) => a.date.localeCompare(b.date) || toMin(a.start) - toMin(b.start))
      .map((e) => e.title).join(" · ");
    if (n && state.attempted) $("#formError").textContent = "";
  }

  function toggle(id, on) {
    const { byId } = state.model;
    if (on) {
      const { selected, removed } = applySelection(state.selected, id, byId, MODE);
      state.selected = selected;
      if (removed.length) {
        const msg = `Swapped out ${listTitles(removed.map((r) => byId[r]))} because ${removed.length > 1 ? "they overlap" : "it overlaps"} with your new pick.`;
        toast(msg); $("#liveMsg").textContent = msg;
      }
    } else {
      state.selected = state.selected.filter((x) => x !== id);
    }
    syncSelectionUI();
  }

  let toastTimer;
  function toast(msg) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 3800);
  }

  /* ---------- bio dialog ---------- */

  function openBio(sid) {
    const { speakersById, events } = state.model;
    const sp = speakersById[sid]; if (!sp) return;
    const sessions = events.filter((e) => e.speakers.includes(sp) || e.moderators.includes(sp));
    const isModOnly = sessions.length && sessions.every((e) => e.moderators.includes(sp));
    $("#bioPhoto").innerHTML = avatar(sp);
    $("#bioRole").textContent = isModOnly ? "Moderator" : "Speaker";
    $("#bioName").textContent = sp.name;
    $("#bioMeta").textContent = [sp.batch, sp.designation].filter(Boolean).join(" · ");
    $("#bioBody").innerHTML = String(sp.bio || "Bio coming soon.").split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("");
    $("#bioSessions").innerHTML = sessions.length
      ? "<strong>At GLAM:</strong> " + sessions.map((e) => `${esc(e.title)} (${esc(fmtRange(e.start, e.end))}, ${esc(e.venue)})`).join("; ")
      : "";
    const dlg = $("#bioDialog");
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
  }

  /* ---------- form ---------- */

  function setFieldError(id, msg) {
    const input = $("#" + id);
    $("#" + id + "Error").textContent = msg || "";
    input.setAttribute("aria-invalid", msg ? "true" : "false");
    return !msg;
  }
  /* ---------- "I am" selector + Programme / Role (options come from GROUPS in config.js) ---------- */

  // Filled from the Options tab of the sheet once data loads; config.js GROUPS is the fallback.
  let GROUPS = CFG.GROUPS;

  const selectedGroup = () => { const r = $("input[name=group]:checked"); return r ? r.value : ""; };

  function renderGroups() {
    $("#group").innerHTML = GROUPS.map((g) =>
      `<label class="seg"><input type="radio" name="group" value="${esc(g.id)}"><span>${esc(g.label || g.id)}</span></label>`).join("");
  }

  /** Ticks the group and fills the Programme dropdown with that group's options plus "Other".
   *  Keeps the current programme if it's still in the new list. */
  function setGroup(id) {
    const g = GROUPS.find((x) => x.id === id);
    $$("input[name=group]").forEach((r) => { r.checked = r.value === id; });
    const sel = $("#programme"), keep = sel.value;
    const opts = g ? (g.options || []).filter((o) => String(o).toLowerCase() !== "other").concat("Other") : [];
    sel.innerHTML = `<option value="" selected disabled>${g ? "Select your programme or role" : "Choose an option under “I am” first"}</option>` +
      opts.map((o) => `<option>${esc(o)}</option>`).join("");
    sel.disabled = !g;
    sel.value = opts.includes(keep) ? keep : "";
    syncOther();
    updateLinkVisibility();
  }

  /** Shows the "please specify" box only when "Other" is picked. */
  function syncOther() {
    const box = $("#programmeOther"), show = $("#programme").value === "Other";
    box.hidden = !show;
    if (!show) { box.value = ""; box.setAttribute("aria-invalid", "false"); }
  }

  /** What gets saved: the option itself, or "Other: <what they typed>". */
  function programmeValue() {
    const v = $("#programme").value;
    return v === "Other" ? "Other: " + $("#programmeOther").value.trim() : v;
  }

  function validateFields() {
    const name = $("#name").value.trim(), email = $("#email").value.trim();
    const group = selectedGroup();
    const prog = $("#programme").value, other = $("#programmeOther").value.trim();

    $("#groupError").textContent = group ? "" : "Please choose one.";
    $("#group").setAttribute("aria-invalid", group ? "false" : "true");

    const progMsg = !prog ? (group ? "Please choose your programme or role." : "Choose an option under “I am” first.")
      : prog === "Other" && !other ? "Please specify your programme or role." : "";
    $("#programmeError").textContent = progMsg;
    $("#programme").setAttribute("aria-invalid", !prog && group ? "true" : "false");
    $("#programmeOther").setAttribute("aria-invalid", prog === "Other" && !other ? "true" : "false");

    const ok = [
      !!group,
      setFieldError("name", name.length < 2 ? "Please enter your full name." : ""),
      setFieldError("email", !email ? "Please enter your registered email."
        : !validEmail(email, CFG.EMAIL_DOMAIN)
          ? (CFG.EMAIL_DOMAIN ? `Please use your @${CFG.EMAIL_DOMAIN} email address.` : "That doesn't look like a valid email address.")
          : ""),
      !progMsg,
    ];
    return ok.every(Boolean);
  }

  async function postSubmission(payload) {
    if (!CFG.API_URL) { await new Promise((r) => setTimeout(r, 600)); return { ok: true, demo: true, updated: false }; }
    // text/plain keeps this a "simple" CORS request, so the browser skips the
    // preflight that Apps Script can't answer. The script parses the JSON body.
    const res = await fetch(CFG.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
    return res.json();
  }

  async function onSubmit(e) {
    e.preventDefault();
    state.attempted = true;
    $("#formError").textContent = "";
    const fieldsOk = validateFields();
    if (!fieldsOk) {
      const bad = $("[aria-invalid='true']");
      if (bad) (bad.id === "group" ? $("input", bad) : bad).focus();
      return;
    }
    if (!state.selected.length) {
      $("#formError").textContent = "Please choose at least one session.";
      $("#sessionsTitle").scrollIntoView({ block: "start" });
      return;
    }
    const { byId } = state.model;
    const chosen = state.selected.map((id) => byId[id]).sort((a, b) => a.date.localeCompare(b.date) || toMin(a.start) - toMin(b.start));
    const payload = {
      name: $("#name").value.trim(),
      email: $("#email").value.trim().toLowerCase(),
      phone: $("#phone").value.trim(),   // optional
      group: selectedGroup(),
      programme: programmeValue(),
      eventIds: chosen.map((ev) => ev.id),
      website: $("#website").value, // honeypot
    };
    const btn = $("#submitBtn");
    btn.disabled = true; btn.textContent = "Submitting…";
    try {
      const res = payload.website ? { ok: true } : await postSubmission(payload);
      if (!res || !res.ok) throw new Error((res && res.error) || "Something went wrong. Please try again.");
      store.set({ name: payload.name, email: payload.email, phone: payload.phone, group: payload.group,
        programmeChoice: $("#programme").value, programmeOther: $("#programmeOther").value.trim(), eventIds: payload.eventIds });
      showDone(payload, chosen, res);
    } catch (err) {
      $("#formError").textContent = err instanceof TypeError
        ? "We couldn't reach the server. Check your connection and try again."
        : err.message;
    } finally {
      btn.disabled = false; btn.textContent = "Submit my choices";
    }
  }

  function showDone(payload, chosen, res) {
    const first = payload.name.split(/\s+/)[0];
    $("#doneTitle").textContent = `Thank you, ${first}!`;
    $("#doneLead").textContent = (res.demo ? "Preview mode, so nothing was saved. " : "") +
      (res.updated ? "Your choices have been updated. " : "") +
      `We've noted your interest in ${chosen.length} session${chosen.length > 1 ? "s" : ""}:`;
    $("#doneList").innerHTML = chosen.map((ev) =>
      `<li><strong>${esc(ev.title)}</strong><span>${esc(fmtDate(ev.date, { weekday: "short", day: "numeric", month: "short" }))} · ${esc(fmtRange(ev.start, ev.end))}${ev.venue ? " · " + esc(ev.venue) : ""}</span></li>`).join("");
    $("#form").hidden = true;
    const t = $(".toast"); if (t) t.classList.remove("show");
    const done = $("#done"); done.hidden = false;
    done.scrollIntoView({ block: "center" }); done.focus({ preventScroll: true });
  }

  /* ---------- link cards (LINKS in config.js) ---------- */

  const LINK_ICONS = {
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2.1.8 3.5 2.8 3.5 5.7"/>',
  };

  let shownLinks = [];

  function renderLinks() {
    const links = shownLinks = (CFG.LINKS || []).filter((l) => l && l.title && /^https?:\/\//i.test(l.url || ""));
    $("#linkCards").innerHTML = links.map((l, i) => `
      <section class="card link-card${l.featured ? " is-featured" : ""}" aria-labelledby="linkTitle${i}">
        <div class="link-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${LINK_ICONS[l.icon] || LINK_ICONS.calendar}</svg></div>
        <div class="link-text">
          ${l.eyebrow ? `<p class="eyebrow">${esc(l.eyebrow)}</p>` : ""}
          <h2 id="linkTitle${i}">${esc(l.title)}${l.badge ? ` <span class="link-badge">${esc(l.badge)}</span>` : ""}</h2>
          ${l.text ? `<p class="link-desc">${esc(l.text)}</p>` : ""}
          ${l.note ? `<p class="link-note">${esc(l.note)}</p>` : ""}
        </div>
        <a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.button || "Open")} <span aria-hidden="true">↗</span></a>
      </section>`).join("");
    $("#linkCards").hidden = !links.length;
    updateLinkVisibility();
  }

  /** Hides cards whose hideFor words match the current "I am" choice (e.g. alumni-only cards for students). */
  function updateLinkVisibility() {
    const g = selectedGroup().toLowerCase();
    $$(".link-card").forEach((card, i) => {
      const words = (shownLinks[i] && shownLinks[i].hideFor) || [];
      card.hidden = !!g && words.some((w) => g.includes(String(w).toLowerCase()));
    });
  }

  /* ---------- countdown ---------- */

  function startCountdown() {
    if (!CFG.COUNTDOWN_TO) return;
    const target = new Date(CFG.COUNTDOWN_TO).getTime();
    if (!(target > Date.now())) return;
    $("#countdownCard").hidden = false;
    const tick = () => {
      let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
      const parts = { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
      Object.keys(parts).forEach((k) => { $(`[data-cd="${k}"]`).textContent = k === "d" ? parts[k] : String(parts[k]).padStart(2, "0"); });
    };
    tick(); setInterval(tick, 1000);
  }

  /* ---------- data ---------- */

  async function loadData() {
    if (!CFG.API_URL) return window.SAMPLE_DATA || { events: [], speakers: [] };
    const res = await fetch(CFG.API_URL + (CFG.API_URL.includes("?") ? "&" : "?") + "action=data");
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "Could not load sessions");
    return json;
  }

  async function boot() {
    $$("[data-glam-link]").forEach((a) => { a.href = CFG.GLAM_URL; });
    $("#year").textContent = new Date().getFullYear();
    renderLinks();
    if (!CFG.API_URL) $("#previewBadge").hidden = false;
    if (MODE === "single") $("#sessionsLead").textContent = "Pick the one session you'd most like to attend.";
    startCountdown();
    if ($("#countdownCard").hidden) $(".intro-grid").classList.add("intro-grid--single");

    // Broken or missing photos fall back to initials.
    document.addEventListener("error", (e) => {
      const img = e.target;
      if (img.tagName === "IMG" && img.parentElement && img.parentElement.classList.contains("avatar")) {
        img.parentElement.textContent = img.parentElement.dataset.initials;
      }
    }, true);

    let raw;
    try {
      raw = await loadData();
      state.model = normalise(raw);
    } catch (err) {
      renderGroups(); setGroup("");
      $("#sessions").innerHTML = `<div class="card state-card"><p>We couldn't load the sessions right now.</p>
        <button type="button" class="btn btn-outline" onclick="location.reload()">Try again</button></div>`;
      return;
    }
    if (Array.isArray(raw.groups) && raw.groups.length) GROUPS = raw.groups;
    renderGroups();
    setGroup("");
    renderHero();
    renderSessions();

    const last = store.get();
    if (last) {
      $("#name").value = last.name || ""; $("#email").value = last.email || ""; $("#phone").value = last.phone || "";
      if (last.group) setGroup(last.group);
      if (last.programmeChoice) {
        $("#programme").value = last.programmeChoice; syncOther();
        $("#programmeOther").value = last.programmeOther || "";
      }
      state.selected = (last.eventIds || []).filter((id) => state.model.byId[id]);
    }
    // A link like ?as=alumni preselects "I am" (unless this browser already chose one).
    // Matches a category whose name contains the word: ?as=student → "Current student", ?as=staff → "Faculty / Staff".
    const asParam = (new URLSearchParams(location.search).get("as") || "").trim().toLowerCase();
    const fromLink = asParam && GROUPS.find((g) => (g.key && g.key.toLowerCase() === asParam) ||
      String(g.label || g.id).toLowerCase().includes(asParam));
    if (fromLink && !selectedGroup()) setGroup(fromLink.id);
    syncSelectionUI();

    // Event delegation for everything inside the session list.
    const box = $("#sessions");
    box.addEventListener("change", (e) => { if (e.target.matches("input[type=checkbox]")) toggle(e.target.value, e.target.checked); });
    box.addEventListener("click", (e) => {
      const person = e.target.closest(".person");
      if (person) { openBio(person.dataset.sid); return; }
      const row = e.target.closest(".glance-row");
      if (row) {
        const card = $("#session-" + CSS.escape(row.dataset.goto));
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
        return;
      }
      const card = e.target.closest(".session");
      if (card && !e.target.closest("label, input, button, a")) {
        const input = $("input", card);
        toggle(input.value, !input.checked);
      }
    });

    const dlg = $("#bioDialog");
    $("#bioClose").addEventListener("click", () => dlg.close ? dlg.close() : dlg.removeAttribute("open"));
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

    $("#group").addEventListener("change", (e) => {
      if (e.target.name === "group") { setGroup(e.target.value); if (state.attempted) validateFields(); }
    });
    $("#programme").addEventListener("change", () => { syncOther(); if ($("#programme").value === "Other") $("#programmeOther").focus(); });
    ["name", "email", "phone", "programme", "programmeOther"].forEach((id) => $("#" + id).addEventListener("input", () => { if (state.attempted) validateFields(); }));
    $("#form").addEventListener("submit", onSubmit);
    $("#editBtn").addEventListener("click", () => {
      $("#done").hidden = true; $("#form").hidden = false;
      $("#sessionsTitle").scrollIntoView({ block: "start" });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
