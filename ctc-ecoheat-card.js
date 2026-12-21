/* CTC EcoHeat Card – přehled tepelného čerpadla CTC EcoHeat 400 pro Home Assistant. Bez závislostí. v1.13.0 */
(() => {
const TAG = "ctc-ecoheat-card", OLD_TAG = "ctc-tepelko-card";
if (customElements.get(TAG)) return;
const T = "sensor.tepelne_cerpadlo_", B = "binary_sensor.tepelne_cerpadlo_";
const DEF = {
  status: T + "prehled", running: B + "kompresor_bezi", hp_mode: "select.tepelne_cerpadlo_rezim_topeni",
  thermal: T + "tepelny_vykon_tc", outside: T + "venkovni_teplota", power: "sensor.kotelna_prikon",
  aux: B + "topi_patronou", aux_power: T + "patrona_vykon", alarm: B + "alarm_aktivni", alarm_count: T + "pocet_alarmu", fault: T + "porucha", alarm_reset: "button.tepelne_cerpadlo_reset_alarmu",
  hp_out: T + "tc_vystup", hp_in: T + "tc_vstup",
  brine_in: T + "solanka_vstup", brine_out: T + "solanka_vystup", brine_pump: B + "cerpadlo_solanky_bezi",
  tank_top: T + "nadrz_nahore", tank_bottom: T + "nadrz_dole",
  dhw_mode: "select.tepelne_cerpadlo_rezim_teple_vody", dhw_target: T + "tv_stop_teplota", dhw_heating: B + "ohriva_teplou_vodu",
  circulation: B + "cirkulace_tv", extra: "number.tepelne_cerpadlo_extra_tv_casovac",
  rad_flow: T + "radiatory_vystup", rad_return: T + "radiatory_zpatecka", rad_target: T + "radiatory_zadana_teplota",
  rad_pump: B + "obehove_cerpadlo_radiatoru", circuit: T + "topny_okruh", vac_days: "number.tepelne_cerpadlo_dovolena_pocet_dni", room: "sensor.prumerna_teplota_doma",
  heads: "sensor.topeni_hlavice_potrebuji_teplo", water_ok: "binary_sensor.topeni_radiatory_maji_teplou_vodu",
  runtime: T + "kompresor_dnes", starts: T + "starty_dnes", heat_today: T + "teplo_dnes",
  elec_today: "sensor.kotelna_energie_dnes",
};
// Katalog CTC EcoHeat 400 (Regulus, EN 14511): COP při vrtu 0 °C a výstupu 35 / 45 / 55 °C
const COP_REF = [[35, 4.6], [45, 3.65], [55, 2.97]];
const STOPS = [[-10, [30, 136, 229]], [5, [79, 195, 247]], [20, [158, 158, 158]], [30, [255, 179, 0]], [40, [251, 140, 0]], [55, [229, 57, 53]]];
const COLD = "#64b5f6"; // hodnota „do radiátorů“, když je voda studená
const VAC = "#4db6ac"; // dovolená – stejná tyrkysová jako v dashboardu
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
function tcol(t) {
  if (t == null || isNaN(t)) return "#757575";
  if (t <= STOPS[0][0]) return rgb(STOPS[0][1]);
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    if (t <= t1) { const [t0, c0] = STOPS[i - 1], k = (t - t0) / (t1 - t0); return rgb(c0.map((v, j) => Math.round(v + (c1[j] - v) * k))); }
  }
  return rgb(STOPS[STOPS.length - 1][1]);
}
function expectedCop(tout) {
  if (tout == null) return null;
  if (tout <= 35) return COP_REF[0][1];
  for (let i = 1; i < COP_REF.length; i++) {
    const [t1, c1] = COP_REF[i], [t0, c0] = COP_REF[i - 1];
    if (tout <= t1) return c0 + (c1 - c0) * (tout - t0) / (t1 - t0);
  }
  return Math.max(2, 2.97 - (tout - 55) * 0.07);
}
const RATE = [["výborné", "#43a047"], ["dobré", "#9ccc65"], ["průměrné", "#ffa726"], ["slabé", "#e53935"]];
function rateNow(cop, tout, ref) {
  const exp = ref || expectedCop(tout); if (cop == null || !exp) return null;
  const r = cop / exp;
  return { exp, ...(r >= 0.95 ? { t: RATE[0][0], c: RATE[0][1] } : r >= 0.85 ? { t: RATE[1][0], c: RATE[1][1] } : r >= 0.7 ? { t: RATE[2][0], c: RATE[2][1] } : { t: RATE[3][0], c: RATE[3][1] }) };
}
// Denní COP včetně teplé vody a oběhových čerpadel: v praxi ~3,3 průměr země/voda
function rateDay(cop) {
  if (cop == null) return null;
  const i = cop >= 3.5 ? 0 : cop >= 3.0 ? 1 : cop >= 2.5 ? 2 : 3;
  return { t: RATE[i][0], c: RATE[i][1] };
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
// sladí živý prvek s nově vykresleným: shodné uzly nechá (běžící animace pokračují), rozdílné přepíše nebo vymění
function morph(a, b) {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  const ac = [...a.childNodes], bc = [...b.childNodes];
  for (let i = 0; i < Math.max(ac.length, bc.length); i++) {
    const x = ac[i], y = bc[i];
    if (!y) { x.remove(); continue; }
    if (!x) { a.appendChild(y); continue; }
    if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y, x); continue; }
    if (x.nodeType === 1) morph(x, y);
    else if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
  }
}
const num1 = (v, d = 1) => v.toFixed(d).replace(".", ",");
const exTxt = (h) => num1(Math.round(h * 10) / 10, 1).replace(",0", "") + " h";
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

class CtcEcoHeatCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this.style.display = "block";
    this._e = Object.assign({}, DEF, this._config.entities || {});
    for (const k of Object.keys(DEF)) if (this._config[k]) this._e[k] = this._config[k];
    this._climates = Array.isArray(this._config.climates) ? this._config.climates : null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => {
        const path = ev.composedPath();
        if (path.find((n) => n.classList && n.classList.contains("menu"))) return;
        this._closeMenu();
        if (path.find((n) => n.dataset && n.dataset.rst)) { ev.stopPropagation(); this._reset(); return; }
        const exd = path.find((n) => n.dataset && n.dataset.exd); if (exd) { this._extraDlg(exd); return; }
        const g = path.find((n) => n.dataset && n.dataset.e);
        if (!g) return;
        if (g.dataset.menu && this._openMenu(g.dataset.e, ev, g)) return;
        this._tap(g.dataset.e);
      });
    }
  }
  static getConfigElement() { return document.createElement("ctc-ecoheat-card-editor"); }
  static getStubConfig(hass) {
    const c = { type: "custom:" + TAG };
    if (!hass) return c;
    for (const [k, id] of Object.entries(DEF)) if (hass.states[id]) c[k] = id;
    c.climates = Object.keys(hass.states).filter((id) => id.startsWith("climate."));
    return c;
  }
  getCardSize() { return 9; }
  getGridOptions() { return { columns: "full", rows: "auto" }; }
  connectedCallback() {
    if (!this._ro) this._ro = new ResizeObserver(() => { if (this._hass && this._isP() !== this._P) this._render(); });
    this._ro.observe(this);
  }
  disconnectedCallback() { if (this._ro) this._ro.disconnect(); }
  _isP() { return (this.clientWidth || 1000) < 560; }
  set hass(hass) {
    this._hass = hass;
    const key = Object.values(this._e).map((id) => { const s = hass.states[id]; return s ? s.state : "-"; }).join("|")
      + (this._climates || []).map((i) => { const c = hass.states[i]; return c ? c.state + (c.attributes.hvac_action || "") + c.attributes.current_temperature + c.attributes.temperature : "-"; }).join("|");
    if (key === this._key) return;
    this._key = key;
    this._render();
  }
  _tap(id) {
    const key = Object.keys(this._e).find((k) => this._e[k] === id);
    const ta = this._config.tap_actions || {};
    const alias = { cop: "power", elec_today: "power", starts: "runtime" };
    const a = ta[key] || ta[alias[key]] || { action: "more-info" };
    const fire = (type, detail) => { const ev = new Event(type, { bubbles: true, composed: true }); ev.detail = detail; this.dispatchEvent(ev); };
    switch (a.action) {
      case "none": return;
      case "navigate":
        if (!a.navigation_path) return;
        history.pushState(null, "", a.navigation_path);
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
        return;
      case "url":
        if (a.url_path) window.open(a.url_path, a.url_path.startsWith("http") ? "_blank" : "_self");
        return;
      case "perform-action": case "call-service": {
        const svc = a.perform_action || a.service; if (!svc) return;
        const [dm, sv] = svc.split(".");
        this._hass.callService(dm, sv, a.data || a.service_data || {}, a.target);
        return;
      }
      case "more-info": default:
        fire("hass-more-info", { entityId: a.entity || id });
    }
  }
  // extra ohřev: rozbalí se z dlaždice stejně jako výběr režimu, uvnitř − / + po krocích jako na displeji čerpadla
  _extraDlg(g) {
    const id = this._e.extra, st0 = this._hass.states[id], card = this.shadowRoot.querySelector("ha-card");
    if (!st0 || !card) return;
    this._closeMenu();
    const mn = st0.attributes.min ?? 0, mx = st0.attributes.max ?? 24, step = this._config.extra_step ?? st0.attributes.step ?? 0.5;
    let v = parseFloat(st0.state) || 0;
    const r = card.getBoundingClientRect(), gr = (g.querySelector("rect") || g).getBoundingClientRect();
    const m = document.createElement("div");
    m.className = "menu m-e";
    m.innerHTML = `<div class="hd">Extra ohřev <span>▴</span></div><div class="ls"><div class="er"><button class="eb" data-d="-1" aria-label="Ubrat">−</button><div class="ev"></div><button class="eb" data-d="1" aria-label="Přidat">+</button></div><button data-off="1">Vypnout</button></div>`;
    card.appendChild(m);
    const w = Math.max(gr.width, 208), fs = Math.min(16, Math.max(12, gr.height * 0.4));
    const rc = g.querySelector("rect"), rr = rc ? parseFloat(rc.getAttribute("rx")) * gr.height / rc.height.baseVal.value : 14;
    Object.assign(m.style, { width: w + "px", borderRadius: rr + "px" });
    Object.assign(m.querySelector(".hd").style, { height: gr.height + "px", fontSize: fs + "px", whiteSpace: "nowrap" });
    const show = () => {
      const ev = m.querySelector(".ev");
      ev.textContent = v > 0 ? exTxt(v) : "vypnuto"; ev.classList.toggle("on", v > 0);
      m.querySelector('[data-d="-1"]').disabled = v <= mn; m.querySelector('[data-d="1"]').disabled = v >= mx;
      m.querySelector("[data-off]").style.display = v > 0 ? "" : "none";
    };
    show();
    const place = () => {
      const h = m.offsetHeight; let top = gr.top - r.top; m.classList.remove("up");
      if (top + h > r.height - 4) { m.classList.add("up"); top = gr.bottom - r.top - h; }
      m.style.left = Math.max(4, Math.min(gr.left - r.left, r.width - w - 4)) + "px"; m.style.top = Math.max(4, top) + "px";
    };
    place();
    const set = (nv) => { v = Math.min(mx, Math.max(mn, nv)); if (v < 0.01) v = 0; this._hass.callService(id.split(".")[0], "set_value", { entity_id: id, value: v }); show(); place(); };
    m.addEventListener("click", (e2) => {
      if (e2.target.closest(".hd")) { this._closeMenu(); return; }
      const b = e2.target.closest("button"); if (!b) return;
      // „−“ skočí dolů na celý krok, „+“ nahoru – rozběhnutý odpočet tak vždy skončí na hezkém čísle
      if (b.dataset.d) set(+b.dataset.d < 0 ? Math.ceil(v / step - 1e-6) * step - step : Math.floor(v / step + 1e-6) * step + step);
      else if (b.dataset.off) { set(0); this._closeMenu(); }
    });
    if (!this._outside) { this._outside = (e3) => { if (!e3.composedPath().includes(this)) this._closeMenu(); }; document.addEventListener("click", this._outside, true); }
  }
  // reset alarmu: potvrzovací okno přes kartu, reset až po „Resetovat“
  _reset() {
    const card = this.shadowRoot.querySelector("ha-card"); if (!card) return;
    this._closeMenu();
    const m = document.createElement("div");
    m.className = "menu m-c";
    m.innerHTML = `<div class="dlg"><div class="dh">Resetovat alarm?</div><div class="dd">Čerpadlo se pokusí znovu rozběhnout. Když porucha trvá, alarm se znovu objeví.</div><button class="ok" data-ok="1">Resetovat</button><button class="x" data-x="1">Zrušit</button></div>`;
    m.addEventListener("click", (e2) => {
      const b = e2.target.closest("button");
      if (!b) { if (e2.target === m) this._closeMenu(); return; }
      if (b.dataset.ok) this._hass.callService("button", "press", {}, { entity_id: this._e.alarm_reset });
      this._closeMenu();
    });
    card.appendChild(m);
    if (!this._outside) { this._outside = (e3) => { if (!e3.composedPath().includes(this)) this._closeMenu(); }; document.addEventListener("click", this._outside, true); }
  }
  alarmBox(d) {
    const ft = (this.st("fault") || "").trim();
    const known = ft !== "" && !["bez poruchy", "unknown", "unavailable"].includes(ft);
    if (!d.alarm && !known) return "";
    const list = known ? ft.split(", ") : [];
    const n = list.length;
    const title = n === 0 ? `Čerpadlo hlásí alarm (${this.num("alarm_count") ?? "?"})`
      : list.join(", ").replace(/^./, (c) => c.toUpperCase());
    const src = this._hass.states[known ? this._e.fault : this._e.alarm];
    const since = src && src.last_changed ? new Date(src.last_changed) : null;
    let when = "";
    if (since) {
      const t = since.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" });
      const m = Math.max(0, Math.round((Date.now() - since) / 60000));
      when = "od " + (since.toDateString() === new Date().toDateString() ? t : `${since.getDate()}. ${since.getMonth() + 1}. ${t}`)
        + " · trvá " + (m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h`);
    }
    const sub = [when, n === 0 ? "podívej se na displej v kotelně" : ""].filter(Boolean).join(" · ");
    const warn = n > 0 && list.every((x) => x.startsWith("čidlo") || x.startsWith("venkovní čidlo") || x.startsWith("pokojové čidlo"));
    const lbl = warn ? "Upozornění" : n > 1 ? "Poruchy" : n === 1 ? "Porucha" : "Alarm";
    const rst = this._hass.states[this._e.alarm_reset]
      ? `<button class="rst" data-rst="1">Resetovat alarm</button>` : "";
    return `<div class="alarm${warn ? " warn" : ""}" data-e="${known ? this._e.fault : this._e.alarm_count}"><div class="ic">!</div><div class="tx"><div class="at"><span class="lb">${lbl}</span>${esc(title)}</div>${sub ? `<div class="as">${esc(sub)}</div>` : ""}</div>${rst}</div>`;
  }
  _closeMenu() { const m = this.shadowRoot.querySelector(".menu"); if (m) { m.remove(); if (this._pending) this._render(); } }
  _openMenu(id, ev, g) {
    const st = this._hass.states[id]; if (!st) return false;
    const dom = id.split(".")[0];
    let opts;
    if (dom === "select" || dom === "input_select") opts = (st.attributes.options || []).map((o) => ({ v: o, t: o, cur: o === st.state }));
    else if (dom === "number" || dom === "input_number") {
      const mn = st.attributes.min ?? 0, mx = st.attributes.max ?? 12, cur = parseFloat(st.state);
      opts = [0, 1, 2, 3, 4, 6, 8, 12].filter((v) => v >= mn && v <= mx).map((v) => ({ v, t: v === 0 ? "Vypnuto" : v + " h", cur: v === cur }));
    } else return false;
    if (!opts.length) return false;
    const key = Object.keys(this._e).find((k) => this._e[k] === id);
    const title = { hp_mode: "Režim čerpadla", dhw_mode: "Režim teplé vody", extra: "Extra ohřev teplé vody" }[key] || "";
    const style = this._config.menu_style || "e";
    const card = this.shadowRoot.querySelector("ha-card"), r = card.getBoundingClientRect();
    const gr = (g.querySelector("rect") || g).getBoundingClientRect();
    const m = document.createElement("div");
    m.className = "menu m-" + style;
    const btns = opts.map((o, i) => `<button data-i="${i}" class="${o.cur ? "cur" : ""}"><span class="mk"></span>${esc(o.t)}</button>`).join("");
    if (style === "c") m.innerHTML = `<div class="dlg"><div class="dt">${esc(title)}</div>${btns}<button class="x" data-x="1">Zrušit</button></div>`;
    else if (style === "d") m.innerHTML = `<div class="dt">${esc(title)}</div>${btns}`;
    else if (style === "e") {
      const tx = [...g.querySelectorAll("text")].map((t) => t.textContent.replace(" ▾", ""));
      const lbl = g.dataset.tile ? tx[0].charAt(0) + tx[0].slice(1).toLowerCase() : tx[0] || "";
      m.innerHTML = `<div class="hd">${esc(lbl)} <span>▴</span></div><div class="ls">${btns}</div>`;
    }
    else m.innerHTML = btns;
    card.appendChild(m);
    if (style === "e") {
      const fs = parseFloat(getComputedStyle(g.querySelector("text")).fontSize) * (gr.height / (this._P ? 44 : 36)) / ((this._P ? 19 : 15) / (this._P ? 19 : 15));
      const mw0 = g.dataset.tile ? Math.max(gr.width, 150) : gr.width;
      m.style.width = mw0 + "px";
      m.querySelector(".hd").style.height = gr.height + "px";
      const rc = g.querySelector("rect"), rr = rc ? parseFloat(rc.getAttribute("rx")) * gr.height / rc.height.baseVal.value : gr.height / 2;
      m.querySelector(".hd").style.fontSize = Math.min(g.dataset.tile ? 16 : 18, Math.max(12, gr.height * 0.4)) + "px";
      m.querySelector(".hd").style.whiteSpace = "nowrap";
      m.style.borderRadius = rr + "px";
      m.querySelectorAll(".ls button").forEach((b) => (b.style.fontSize = Math.min(g.dataset.tile ? 16 : 18, Math.max(13, gr.height * 0.42)) + "px"));
      const h = m.offsetHeight;
      let top = gr.top - r.top, up = false;
      if (top + h > r.height - 4) { up = true; m.classList.add("up"); top = gr.bottom - r.top - h; }
      m.style.left = Math.max(4, Math.min(gr.left - r.left, r.width - mw0 - 4)) + "px";
      m.style.top = Math.max(4, top) + "px";
    } else if (style !== "c") {
      const mw = m.offsetWidth, mh = m.offsetHeight;
      let left, top;
      if (style === "b") { left = gr.left - r.left + gr.width / 2 - mw / 2; top = gr.top - r.top + gr.height / 2 - mh / 2; }
      else { if (style === "a") m.style.width = Math.max(gr.width, 160) + "px"; left = gr.left - r.left; top = gr.bottom - r.top + 6; }
      const w2 = m.offsetWidth, h2 = m.offsetHeight;
      if (top + h2 > r.height - 6) top = gr.top - r.top - h2 - 6;
      m.style.left = Math.max(6, Math.min(left, r.width - w2 - 6)) + "px";
      m.style.top = Math.max(6, top) + "px";
    }
    m.addEventListener("click", (e2) => {
      const b = e2.target.closest("button");
      if (e2.target.closest(".hd")) { this._closeMenu(); return; }
      if (!b) { if (style === "c" && e2.target === m) this._closeMenu(); return; }
      if (b.dataset.x) { this._closeMenu(); return; }
      const o = opts[+b.dataset.i];
      if (dom === "select" || dom === "input_select") this._hass.callService(dom, "select_option", { entity_id: id, option: o.v });
      else this._hass.callService(dom, "set_value", { entity_id: id, value: o.v });
      this._closeMenu();
    });
    if (!this._outside) { this._outside = (e3) => { if (!e3.composedPath().includes(this)) this._closeMenu(); }; document.addEventListener("click", this._outside, true); }
    return true;
  }
  st(k) { const s = this._hass.states[this._e[k]]; return s ? s.state : undefined; }
  has(k) { const v = this.st(k); return v !== undefined && v !== "unavailable" && v !== "unknown"; }
  num(k) { const v = parseFloat(this.st(k)); return isNaN(v) ? null : v; }
  on(k) { return this.st(k) === "on"; }
  f(k, d = 1, unit = " °C") { const v = this.num(k); return v == null ? "–" : num1(v, d) + unit; }

  _data() {
    const d = {};
    d.run = this.on("running"); d.alarm = this.on("alarm"); d.aux = this.on("aux");
    d.brineRun = this.on("brine_pump") || d.run; d.radRun = this.on("rad_pump");
    d.circ = this.on("circulation"); d.dhwHeat = this.on("dhw_heating");
    d.tTop = this.num("tank_top"); d.tBot = this.num("tank_bottom");
    d.heads = null; d.headsTotal = null;
    if (this._climates) {
      const act = this._climates.map((id) => this._hass.states[id]).filter((c) => c && !["off", "unavailable", "unknown"].includes(c.state));
      d.headsTotal = act.length;
      d.heads = act.filter((c) => c.attributes.hvac_action === "heating"
        && (c.attributes.current_temperature == null || c.attributes.temperature == null || c.attributes.current_temperature < c.attributes.temperature)).length;
    } else if (this.has("heads")) d.heads = this.num("heads");
    d.waterLow = this.st("water_ok") === "off" && d.heads > 0;
    d.extra = this.num("extra") || 0;
    const rt = this.num("runtime") || 0;
    d.rtTxt = `${Math.floor(rt)} h ${Math.round((rt * 60) % 60)} min`;
    // měření spotřeby
    d.meter = this.has("power");
    // PŘÍKON = celý měřený příkon (kompresor + patrona + oběhová čerpadla), TEPLO = teplo z kompresoru (CTC) + patrona (spirála ≈ 100 %)
    const pm = this.num("power");
    d.powerTxt = !d.meter || pm == null ? "–" : pm >= 1000 ? num1(pm / 1000, 2) + " kW" : num1(pm, 0) + " W";
    const th = d.run ? (this.num("thermal") || 0) : 0, pa = d.aux ? (this.num("aux_power") || 0) : 0;
    d.heat = this.has("thermal") || d.aux ? th + pa : null;
    // po startu kompresoru CTC do ~1 min hlásí přestřelené teplo → prvních 60 s se COP neukazuje (teplo ano)
    const rs = this._hass.states[this._e.running];
    d.settling = d.run && rs && rs.last_changed ? Date.now() - Date.parse(rs.last_changed) < 60000 : false;
    d.heatTxt = d.heat > 0.05 ? num1(d.heat, 1) + " kW" : "–"; // nic se nevyrábí → pomlčka
    let ratio = null;
    if (d.meter && pm > 300 && d.heat > 0 && !d.settling) { const r = d.heat * 1000 / pm; if (r > 0.5 && r < 7) ratio = r; }
    d.copNow = ratio;
    const et = expectedCop(this.num("hp_out"));
    d.copRef = ratio == null || !et ? null : d.aux ? (th + pa) / (th / et + pa) : et;
    d.rNow = d.copRef ? rateNow(ratio, null, d.copRef) : null;
    d.effTxt = null; // pod COP žádný text – hodnocení říká barva
    d.border = d.alarm ? "#e53935" : "var(--divider-color,#444)";
    return d;
  }

  // trubka: path kreslená ve směru toku; aktivní = barva teploty + běžící proužky, neaktivní = šedá
  // trubka: aktivní = barva teploty + světelné pulzy ve směru toku (path je kreslená ve směru toku); neaktivní = šedá
  pipe(d, color, active, alwaysColor) {
    const base = `<path d="${d}" class="pipe" stroke="${active || alwaysColor ? color : "#4a4a4a"}"/>`;
    if (!active) return base;
    const pts = d.match(/-?\d+(\.\d+)?/g).map(Number);
    let len = 0;
    for (let i = 2; i + 1 < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    const k = this._P ? 1.25 : 1, n = Math.max(1, Math.round(len / 130)), P = len / n, dash = 22 * k, dur = (P / 45).toFixed(2);
    const anim = REDUCED ? "" : `<animate attributeName="stroke-dashoffset" from="${dash}" to="${(dash - P).toFixed(1)}" dur="${dur}s" repeatCount="indefinite"/>`;
    return base
      + `<path d="${d}" class="pulse-glow" stroke-dasharray="${dash} ${(P - dash).toFixed(1)}">${anim}</path>`
      + `<path d="${d}" class="pulse" stroke-dasharray="${dash} ${(P - dash).toFixed(1)}">${anim}</path>`;
  }
  pill(x, y, txt, color, ent, pw) {
    const w = pw || (this._P ? 106 : 100), h = this._P ? 40 : 34;
    return `<g data-e="${ent}" class="tap"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${color}"/><text x="${x}" y="${y + (this._P ? 7 : 6)}" class="pt">${esc(txt)}</text></g>`;
  }
  circInfo() {
    const s = (this.st("circuit") || "").toLowerCase(), dn = Math.round(this.num("vac_days") || 0);
    if (!s || s === "unknown" || s === "unavailable") return { t: "–", c: null };
    if (s.startsWith("dovol")) return { t: "Dovolená" + (dn > 0 ? " · " + dn + (dn == 1 ? " den" : dn < 5 ? " dny" : " dní") : ""), c: VAC };
    if (s.startsWith("noč")) return { t: "Noční útlum", c: "#64b5f6" };
    if (s.includes("vypn")) return { t: "Vypnuto", c: "#90a4ae" };
    return { t: "Normální", c: null };
  }
  circChip(x, y, w, e) {
    // stav topného okruhu tepelka – ťuknutím se otevře počet dní dovolené
    const s = (this.st("circuit") || "").toLowerCase(), dn = Math.round(this.num("vac_days") || 0);
    let t = "Normálně", c = null;
    if (!s || s === "unknown" || s === "unavailable") t = "–";
    else if (s.startsWith("dovol")) { t = "Dovolená" + (dn > 0 ? " · " + dn + (dn == 1 ? " den" : dn < 5 ? " dny" : " dní") : ""); c = VAC; }
    else if (s.startsWith("noč")) { t = "Noční útlum"; c = "#64b5f6"; }
    else if (s.includes("vypn")) { t = "Vypnuto"; c = "#90a4ae"; }
    return this.chip(x, y, w, "Topení: " + t, e.vac_days, false, false, c);
  }
  setRow(x, y, w, label, value, ent, accent) {
    const h = this._P ? 44 : 36, fs = this._P ? 17 : 13;
    return `<g data-e="${ent}" data-menu="1" class="tap"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" class="chip${accent ? " acc" : ""}"/><text x="${x + (this._P ? 18 : 14)}" y="${y + h / 2 + 6}" class="lb" style="font-size:${fs + 2}px;letter-spacing:0;fill:var(--primary-text-color);font-weight:500">${esc(label)}</text><text x="${x + w - (this._P ? 18 : 14)}" y="${y + h / 2 + 6}" class="ct" text-anchor="end" style="text-anchor:end">${esc(value)} ▾</text></g>`;
  }
  infoRow(x, y, w, label, value, ent, color) {
    const h = this._P ? 44 : 36, fs = this._P ? 17 : 13;
    return `<g data-e="${ent}" class="tap"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" class="chip"${color ? ` style="stroke:${color}"` : ""}/><text x="${x + (this._P ? 18 : 14)}" y="${y + h / 2 + 6}" class="lb" style="font-size:${fs + 2}px;letter-spacing:0;fill:var(--primary-text-color);font-weight:500">${esc(label)}</text><text x="${x + w - (this._P ? 18 : 14)}" y="${y + h / 2 + 6}" class="ct" text-anchor="end" style="text-anchor:end${color ? `;fill:${color}` : ""}" data-mw="${w - (this._P ? 110 : 84)}">${esc(value)}</text></g>`;
  }
  tile(x, y, w, h, label, value, ent, menu, color, accent) {
    const P = this._P, px = P ? 14 : 12, ly = P ? 25 : 20, vy = P ? 55 : 43, lf = P ? 13.5 : 11.5, vf = P ? 22 : 17, rx = P ? 18 : 14, cx = x + w / 2;
    return `<g data-e="${ent}"${menu ? ' data-menu="1"' : ""} data-tile="1" class="tap"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="chip${accent ? " acc" : ""}"${color ? ` style="stroke:${color}"` : ""}/><text x="${cx}" y="${y + ly}" class="lb" text-anchor="middle" style="text-anchor:middle;font-size:${lf}px;letter-spacing:.04em">${esc(label)}</text><text x="${cx}" y="${y + vy}" class="ct" style="text-anchor:middle;font-size:${vf}px${color ? `;fill:${color}` : ""}" data-mw="${w - 2 * px}">${esc(value)}${menu ? `<tspan style="font-size:${vf - 4}px;fill:var(--secondary-text-color)"> ▾</tspan>` : ""}</text></g>`;
  }
  // extra ohřev: dlaždice jen ukazuje stav, klepnutí otevře okno s velkými − / +
  extraTile(d, x, y, w, h) {
    const on = d.extra > 0, val = on ? exTxt(d.extra) : "vypnuto";
    return this.tile(x, y, w, h, "EXTRA OHŘEV", val, "", false, on ? "#ffb74d" : null, on).replace('data-e=""', 'data-exd="1"');
  }
  dhwState(d) {
    return d.dhwHeat && d.circ ? { t: "ohřev + cirkulace", on: true } : d.dhwHeat ? { t: "ohřev", on: true } : d.circ ? { t: "cirkulace", on: true } : { t: "v klidu", on: false };
  }
  chip(x, y, w, txt, ent, accent, arrow = true, color) {
    const h = this._P ? 44 : 36;
    return `<g data-e="${ent}"${arrow ? ' data-menu="1"' : ""} class="tap"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" class="chip${accent ? " acc" : ""}"${color ? ` style="stroke:${color}"` : ""}/><text x="${x + w / 2}" y="${y + h / 2 + 6}" class="ct" data-mw="${w - 22}"${color ? ` fill="${color}"` : ""}>${esc(txt)}${arrow ? " ▾" : ""}</text></g>`;
  }
  val(x, y, label, txt, color, ent, big, dim, mw) {
    return `<g data-e="${ent}" class="tap"${dim ? ' opacity=".45"' : ""}><text x="${x}" y="${y}" class="lb">${label}</text><text x="${x}" y="${y + (big ? 36 : 30) + (this._P ? 4 : 0)}" class="${big ? "vb" : "v"}"${mw ? ` data-mw="${mw}"` : ""} fill="${color || "var(--primary-text-color)"}">${esc(txt)}</text></g>`;
  }
  valc(x, y, label, txt, color, ent, big, dim) {
    return `<g data-e="${ent}" class="tap"${dim ? ' opacity=".45"' : ""}><text x="${x}" y="${y}" class="lb" text-anchor="middle" style="text-anchor:middle">${label}</text><text x="${x}" y="${y + (big ? 36 : 30) + (this._P ? 4 : 0)}" class="${big ? "vb" : "v"}" text-anchor="middle" style="text-anchor:middle" fill="${color || "var(--primary-text-color)"}">${esc(txt)}</text></g>`;
  }
  // komentář pod COP: hodnocení + běžná hodnota; když čerpadlo stojí, není a hodnoty sjedou zpátky
  // COP: skutečnost barevně / katalog šedě (s patronou katalog celého systému, patrona = 1)
  copVal(d, x, y) {
    const v = d.copNow, ref = d.copRef, P = this._P;
    const fill = d.rNow ? d.rNow.c : "var(--primary-text-color)";
    return `<g data-e="${this._e.power}" class="tap"${!d.meter ? ' opacity=".45"' : ""}><text x="${x}" y="${y}" class="lb" text-anchor="middle" style="text-anchor:middle">COP</text>`
      + `<text x="${x}" y="${y + 30 + (P ? 4 : 0)}" class="v" text-anchor="middle" style="text-anchor:middle" fill="${fill}">${v != null ? esc(num1(v)) : "–"}${v != null && ref ? `<tspan style="fill:var(--secondary-text-color);font-weight:400;font-size:${P ? 21 : 17}px"> / ${num1(ref)}</tspan>` : ""}</text></g>`;
  }
  copCap(d) { return d.effTxt; }
  fan(x, y, s, run) {
    let b = "";
    for (const a of [0, 120, 240]) b += `<path d="M0 0 C -3 -24, 16 -36, 26 -24 C 22 -12, 10 -4, 0 0 Z" transform="rotate(${a})" fill="${run ? "#ffa726" : "#78909c"}"/>`;
    return `<g transform="translate(${x} ${y}) scale(${s})"><circle r="50" class="fan"/><g class="${run && !REDUCED ? "spin" : ""}">${b}</g><circle r="6" fill="#eceff1"/></g>`;
  }
  defs(d) {
    return `<defs><linearGradient id="tank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tcol(d.tTop)}"/><stop offset="1" stop-color="${tcol(d.tBot)}"/></linearGradient>
    <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d4c41" stop-opacity=".45"/><stop offset="1" stop-color="#3e2723" stop-opacity=".15"/></linearGradient></defs>`;
  }
  // topná spirála patrony podél stěny nádrže: tlumená, když netopí, žlutě svítí, když topí
  // patrona v nádrži: dvě topné spirály u stěn; netopí = tmavé, topí = svítí žlutě
  coils(d, x, y, w, h, top, bot, n) {
    const on = d.aux, amp = this._P ? 4 : 5, y0 = y + top, y1 = y + h - bot, st = (y1 - y0) / n;
    const one = (cx) => {
      let p = `M${cx} ${y0 - 8} L${cx} ${y0}`;
      for (let i = 0; i < n; i++) { const ys = y0 + i * st; p += ` Q${cx - amp * 2} ${ys + st / 4} ${cx} ${ys + st / 2} Q${cx + amp * 2} ${ys + 3 * st / 4} ${cx} ${ys + st}`; }
      const path = (stroke, sw, op = "") => `<path d="${p}" fill="none" stroke="${stroke}" stroke-width="${sw}"${op} stroke-linecap="round"/>`;
      return (on ? path("#ffeb3b", 10, ' stroke-opacity=".45"') + path("rgba(0,0,0,.35)", 6) : "") + path(on ? "#fff176" : "rgba(0,0,0,.28)", on ? 3.5 : 3);
    };
    return `<g data-e="${this._e.aux_power}" class="tap">${one(x + 14)}${one(x + w - 14)}</g>`;
  }
  auxTxt(d) { return d.aux ? "Patrona " + this.f("aux_power", 1, " kW") : "Patrona vypnutá"; }
  dhwPill(d, x, y, w, h) {
    const on = d.dhwHeat || d.circ;
    const t = d.dhwHeat && d.circ ? "Ohřev + cirkulace" : d.dhwHeat ? "Ohřev" : d.circ ? "Cirkulace" : "V klidu";
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" class="${on ? "dp on" : "dp"}"/><text x="${x + w / 2}" y="${y + h / 2 + 6}" class="ct dpt${on ? " on" : ""}" data-mw="${w - 22}">${t}</text>`;
  }
  dhwTxt(d) { return [d.dhwHeat ? "právě se ohřívá" : "", d.circ ? "cirkulace běží" : ""].filter(Boolean).join(" · "); }
  // varování „voda je studená“ – žlutě ohraničený pruh dole v panelu Radiátory
  coldBox(d, x, y, w, h) {
    const sub = d.dhwHeat ? "Ohřívá se teplá voda" : "";
    const P = this._P, ix = x + (P ? 18 : 14), tx = x + (P ? 50 : 42), cy = y + h / 2;
    const t1 = sub ? y + (P ? 27 : 21) : cy + (P ? 7 : 5);
    return `<g data-e="${this._e.water_ok}" class="tap"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" class="cold"/>
    <text x="${ix}" y="${cy + (P ? 8 : 6)}" class="ci">⚠</text>
    <text x="${tx}" y="${t1}" class="wt">Voda je studená</text>${sub ? `<text x="${tx}" y="${y + (P ? 51 : 40)}" class="ws">${sub}</text>` : ""}</g>`;
  }

  // ---- stavy (barevný oválek u nadpisu) ----
  hpInfo(d) {
    const st = (this.st("status") || "").toLowerCase(), vac = (this.st("circuit") || "").toLowerCase().startsWith("dovol");
    const OR = "#ffa726", EL = "#ff7043", RED = "#ef5350";
    if (d.alarm || st.startsWith("porucha")) return { t: "porucha", c: RED, on: 1 };
    if (!st || st.startsWith("nedostup") || st === "unavailable" || st === "unknown") return { t: "bez spojení", c: RED, on: 1 };
    if (d.run && d.aux) return { t: "přitápění", c: EL, on: 1 };
    if (d.run && d.dhwHeat) return { t: "ohřev vody", c: OR, on: 1 };
    if (d.run) return vac ? { t: "temperování", c: VAC, on: 1 } : { t: "vytápění", c: OR, on: 1 };
    if (d.aux) return { t: "patrona", c: EL, on: 1 };
    if (st.startsWith("startuje")) return { t: "start", c: "#ffb74d", on: 1 };
    if (vac) return { t: "dovolená", c: VAC };
    if (st.startsWith("vypnuto")) return { t: "vypnuto", c: null };
    return { t: "", c: null };
  }
  blkInfo(d, k) {
    const circ = (this.st("circuit") || "").toLowerCase(), vac = circ.startsWith("dovol"), OR = "#ffa726";
    if (k === "dhw") {
      if (d.dhwHeat) return { t: "ohřev", c: OR, on: 1 };
      if (vac) return { t: "dovolená", c: VAC };
      if (d.extra > 0) return { t: "extra ohřev", c: OR, on: 1 };
      if (d.circ) return { t: "cirkulace", c: "#ffb74d", on: 1 };
      return { t: "", c: null };
    }
    if (circ.includes("vypn")) return { t: "vypnuto", c: null };
    if (d.waterLow) return { t: "náběh", c: "#ffd54f", on: 1, warn: 1 };
    if (vac) return { t: "dovolená", c: VAC, on: d.radRun && d.heads > 0 ? 1 : 0 };
    if (circ.startsWith("noč")) return { t: "útlum", c: "#64b5f6", on: d.radRun && d.heads > 0 ? 1 : 0 };
    if (d.radRun && d.heads > 0) return { t: "vytápění", c: OR, on: 1 };
    return { t: "", c: null };
  }
  // nadpis bloku + stav v barevném oválku; oválek stojí nad pravým sloupcem hodnot (pcx),
  // nadpis vlevo nebo nad levým sloupcem (tcx); přesné umístění dopočítá _fit podle skutečné šířky textů
  hd4(d, k, x, y, title, pcx, xr, tcx) {
    const P = this._P, i = k === "hp" ? this.hpInfo(d) : this.blkInfo(d, k);
    const tt = `<text x="${x}" y="${y}" class="tt${k === "hp" ? " tap" : ""}"${k === "hp" ? ` data-e="${this._e.status}"` : ""}${tcx ? ` data-tcx="${tcx}"` : ""}>${title}</text>`;
    if (!i.t) return tt;
    const c = i.c || "var(--secondary-text-color)", fs = P ? 16 : 13, h = fs + 12, cy = y - (P ? 9 : 7), w = i.t.length * fs * 0.56 + fs * 1.5;
    return tt + `<g class="pl" data-cx="${pcx}" data-xr="${xr}"><rect x="${pcx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${c}" fill-opacity=".18"/><text x="${pcx}" y="${cy + fs * 0.36}" text-anchor="middle" style="text-anchor:middle;font-size:${fs}px;font-weight:600;fill:${c}">${esc(i.t)}</text></g>`;
  }

  bord2(d, k) { const i = k === "hp" ? {} : this.blkInfo(d, k); return i.warn ? 'stroke="rgba(255,202,40,.8)" stroke-width="2.5"' : 'stroke="var(--divider-color,#444)" stroke-width="1.5"'; }

  _landscape(d) {
    const e = this._e;
    const wl = 66;
    const a = 0, t1 = 0; // rezerva pro výšku bloků vpravo
    const r0 = 225; // začátek bloku Radiátory
    const H = 530 + wl + 2 * a;
    const heads = d.heads == null ? "–" : (d.headsTotal != null ? `${d.heads} z ${d.headsTotal}` : `${d.heads}`);
    const hd = (k, bx, by, bw, bh, ty, title) => this.hd4(d, k, bx + 20, ty, title, bx + 252, bx + bw - 20, bx + 92);
    return `<svg viewBox="0 0 1000 ${H}" xmlns="http://www.w3.org/2000/svg">${this.defs(d)}
  <rect x="16" y="372" width="314" height="${148 + wl}" rx="14" fill="url(#ground)"/>
  ${this.pipe("M148 340 L148 495 L198 495 L198 340", "#26c6da", d.brineRun)}
  ${this.pipe("M320 110 L460 110", tcol(this.num("hp_out")), d.run)}
  ${this.pipe("M460 290 L320 290", tcol(this.num("hp_in")), d.run)}
  ${this.pipe("M560 110 L640 110", tcol(d.tTop), d.circ, true)}
  ${this.pipe(`M560 ${290 + a * 0.6} L640 ${290 + a * 0.6}`, tcol(this.num("rad_flow")), d.radRun)}
  ${this.pipe(`M640 ${390 + a * 0.9} L560 ${390 + a * 0.9}`, tcol(this.num("rad_return")), d.radRun)}
  <text x="36" y="402" class="tkt">VRT</text>
  ${this.pill(78, 455, this.f("brine_out"), tcol(this.num("brine_out")), e.brine_out)}
  ${this.pill(268, 455, this.f("brine_in"), tcol(this.num("brine_in")), e.brine_in)}
  <rect x="16" y="20" width="314" height="330" rx="18" class="box" stroke="${d.border}" stroke-width="${d.alarm ? 3 : 1.5}"/>
  ${this.hd4(d, "hp", 36, 56, "Tepelné čerpadlo", 278, 312)}
  ${this.fan(78, 150, 0.8, d.run)}
  ${this.valc(180, 102, "TEPLO", d.heatTxt, null, e.thermal, true)}
  ${this.valc(278, 102, "VENKU", this.f("outside"), tcol(this.num("outside")), e.outside)}
  ${(() => { const cap = this.copCap(d), y = cap ? 166 : 172; return this.valc(180, y, "PŘÍKON", d.powerTxt, null, e.power, false, !d.meter)
    + this.copVal(d, 278, y)
    + (cap ? `<text x="312" y="226" class="xs" style="text-anchor:end">${esc(cap.join(" · "))}</text>` : ""); })()}
  <g data-e="${e.aux_power}" class="tap"><rect x="36" y="246" width="274" height="36" rx="12" fill="${d.aux ? "rgba(229,57,53,.35)" : "rgba(127,127,127,.12)"}"/><text x="173" y="270" class="ct" data-mw="256"${d.aux ? "" : ' style="fill:var(--secondary-text-color)"'}>${esc(this.auxTxt(d))}</text></g>
  ${this.chip(36, 294, 274, "Režim čerpadla: " + (this.st("hp_mode") || "–"), e.hp_mode, true)}
  ${this.pill(395, 76, this.f("hp_out"), tcol(this.num("hp_out")), e.hp_out)}
  ${this.pill(395, 326, this.f("hp_in"), tcol(this.num("hp_in")), e.hp_in)}
  <rect x="460" y="20" width="100" height="${436 + a}" rx="16" fill="url(#tank)"/>
  ${this.coils(d, 460, 20, 100, 436 + a, 148, 98, 9)}
  <text x="510" y="54" class="tkt" text-anchor="middle">NÁDRŽ</text>
  <g data-e="${e.tank_top}" class="tap"><text x="510" y="102" class="tk" text-anchor="middle">nahoře</text><text x="510" y="130" class="v tv" text-anchor="middle" fill="#fff">${this.f("tank_top")}</text></g>
  <g data-e="${e.tank_bottom}" class="tap"><text x="510" y="${396 + a}" class="tk" text-anchor="middle">dole</text><text x="510" y="${424 + a}" class="v tv" text-anchor="middle" fill="#fff">${this.f("tank_bottom")}</text></g>
  <rect x="640" y="20" width="344" height="${190 + a}" rx="18" class="box" ${this.bord2(d, "dhw")}/>
  ${hd("dhw", 640, 20, 344, 190 + a, 56, "Teplá voda")}
  ${this.valc(732, 90 + t1, "TEĎ", this.f("tank_top"), tcol(d.tTop), e.tank_top, true)}
  ${this.valc(892, 90 + t1, "CÍL", this.f("dhw_target", 0), null, e.dhw_target, true)}
  ${this.tile(656, 142 + t1, 152, 54, "REŽIM", this.st("dhw_mode") || "–", e.dhw_mode, true)}
  ${this.extraTile(d, 816, 142 + t1, 152, 54)}
  <rect x="640" y="${r0}" width="344" height="${231 + a}" rx="18" class="box" ${this.bord2(d, "rad")}/>
  ${hd("rad", 640, r0, 344, 231 + a, r0 + 36, "Radiátory")}
  ${this.valc(732, r0 + 65 + t1, "DO RADIÁTORŮ", this.f("rad_flow"), d.waterLow ? COLD : tcol(this.num("rad_flow")), e.rad_flow)}
  ${this.valc(892, r0 + 65 + t1, "ZPÁTEČKA", this.f("rad_return"), tcol(this.num("rad_return")), e.rad_return)}
  ${this.valc(732, r0 + 125 + t1, "DOMA", this.f("room"), null, e.room)}
  ${this.valc(892, r0 + 125 + t1, "HLAVICE CHTĚJÍ TEPLO", heads, d.heads > 0 ? "#ff7043" : null, e.heads)}
  ${(() => { const i = this.circInfo(); return this.tile(656, r0 + 167 + t1, 312, 52, "REŽIM TOPENÍ", i.t, e.vac_days, false, i.c); })()}
  <rect x="460" y="${410 + wl + 2 * a}" width="524" height="110" rx="18" class="box" stroke="var(--divider-color,#444)" stroke-width="1.5"/>
  ${this.valc(591, 456 + wl + 2 * a, "KOMPRESOR BĚŽEL", d.rtTxt, null, e.runtime, true)}
  ${this.valc(853, 456 + wl + 2 * a, "POČET STARTŮ", String(this.num("starts") ?? "–"), null, e.starts, true)}
</svg>`;
  }

  _portrait(d) {
    const e = this._e;
    const wl = 32, dy = 0, sb = 0;
    const yC = 868 + dy + wl + sb, H = yC + 102, bh = 236 + dy + wl + sb;
    const heads = d.heads == null ? "–" : (d.headsTotal != null ? `${d.heads} z ${d.headsTotal}` : `${d.heads}`);
    const hd = (k, bx, ty, title) => this.hd4(d, k, bx + 18, ty, title, bx + 209, bx + 285 - 14);
    return `<svg class="p" viewBox="0 0 600 ${H}" xmlns="http://www.w3.org/2000/svg">${this.defs(d)}
  <rect x="10" y="350" width="285" height="200" rx="16" fill="url(#ground)"/>
  ${this.pipe("M127.5 280 L127.5 525 L177.5 525 L177.5 280", "#26c6da", d.brineRun)}
  ${this.pipe("M407.5 280 L407.5 350", tcol(this.num("hp_out")), d.run)}
  ${this.pipe("M487.5 350 L487.5 280", tcol(this.num("hp_in")), d.run)}
  ${this.pipe("M407.5 550 L407.5 586 L152.5 586 L152.5 620", tcol(d.tTop), d.circ, true)}
  ${this.pipe("M447.5 550 L447.5 620", tcol(this.num("rad_flow")), d.radRun)}
  ${this.pipe("M487.5 620 L487.5 550", tcol(this.num("rad_return")), d.radRun)}
  <rect x="10" y="10" width="580" height="282" rx="20" class="box" stroke="${d.border}" stroke-width="${d.alarm ? 3 : 1.5}"/>
  ${this.hd4(d, "hp", 30, 52, "Tepelné čerpadlo", 475, 572)}
  ${this.fan(92, 148, 0.95, d.run)}
  ${this.valc(265, 90, "TEPLO", d.heatTxt, null, e.thermal)}
  ${this.valc(475, 90, "VENKU", this.f("outside"), tcol(this.num("outside")), e.outside)}
  ${(() => { const cap = this.copCap(d), y = cap ? 160 : 168; return this.valc(265, y, "PŘÍKON", d.powerTxt, null, e.power, false, !d.meter)
    + this.copVal(d, 475, y)
    + (cap ? `<text x="475" y="222" class="xs" style="text-anchor:middle" data-mw="200">${esc(cap.join(" · "))}</text>` : ""); })()}
  <g data-e="${e.aux_power}" class="tap"><rect x="30" y="236" width="250" height="44" rx="14" fill="${d.aux ? "rgba(229,57,53,.35)" : "rgba(127,127,127,.12)"}"/><text x="155" y="264" class="ct" data-mw="236"${d.aux ? "" : ' style="fill:var(--secondary-text-color)"'}>${esc(this.auxTxt(d))}</text></g>
  ${this.chip(292, 236, 284, "Režim čerpadla: " + (this.st("hp_mode") || "–"), e.hp_mode, true)}
  <text x="26" y="384" class="tkt">VRT</text>
  ${this.pill(76, 455, this.f("brine_out"), tcol(this.num("brine_out")), e.brine_out, 80)}
  ${this.pill(229, 455, this.f("brine_in"), tcol(this.num("brine_in")), e.brine_in, 80)}
  <rect x="367.5" y="350" width="160" height="200" rx="16" fill="url(#tank)"/>
  ${this.coils(d, 367.5, 350, 160, 200, 40, 24, 6)}
  <text x="447.5" y="382" class="tkt" text-anchor="middle">NÁDRŽ</text>
  <g data-e="${e.tank_top}" class="tap"><text x="447.5" y="410" class="tk" text-anchor="middle">nahoře</text><text x="447.5" y="440" class="v tv" text-anchor="middle" fill="#fff">${this.f("tank_top")}</text></g>
  <g data-e="${e.tank_bottom}" class="tap"><text x="447.5" y="480" class="tk" text-anchor="middle">dole</text><text x="447.5" y="510" class="v tv" text-anchor="middle" fill="#fff">${this.f("tank_bottom")}</text></g>
  ${this.pill(355.5, 321, this.f("hp_out"), tcol(this.num("hp_out")), e.hp_out, 90)}
  ${this.pill(539.5, 321, this.f("hp_in"), tcol(this.num("hp_in")), e.hp_in, 90)}
  <rect x="10" y="620" width="285" height="${bh}" rx="20" class="box" ${this.bord2(d, "dhw")}/>
  ${hd("dhw", 10, 660, "Teplá voda")}
  ${this.valc(86, 708 + dy, "TEĎ", this.f("tank_top"), tcol(d.tTop), e.tank_top, true)}
  ${this.valc(219, 708 + dy, "CÍL", this.f("dhw_target", 0), null, e.dhw_target, true)}
  ${this.tile(24, 806 + dy, 124, 70, "REŽIM", this.st("dhw_mode") || "–", e.dhw_mode, true)}
  ${this.extraTile(d, 157, 806 + dy, 124, 70)}
  <rect x="305" y="620" width="285" height="${bh}" rx="20" class="box" ${this.bord2(d, "rad")}/>
  ${hd("rad", 305, 662, "Radiátory")}
  ${this.valc(381, 696 + dy, "DO RADIÁT.", this.f("rad_flow"), d.waterLow ? COLD : tcol(this.num("rad_flow")), e.rad_flow)}
  ${this.valc(514, 696 + dy, "ZPÁTEČKA", this.f("rad_return"), tcol(this.num("rad_return")), e.rad_return)}
  ${this.valc(381, 754 + dy, "DOMA", this.f("room"), null, e.room)}
  ${this.valc(514, 754 + dy, "HLAVICE", heads, d.heads > 0 ? "#ff7043" : null, e.heads)}
  ${(() => { const i = this.circInfo(); return this.tile(319, 806 + dy, 257, 70, "REŽIM TOPENÍ", i.t, e.vac_days, false, i.c); })()}
  <rect x="10" y="${yC}" width="580" height="92" rx="20" class="box" stroke="var(--divider-color,#444)" stroke-width="1.5"/>
  ${this.valc(155, yC + 32, "KOMPRESOR BĚŽEL", d.rtTxt, null, e.runtime, true)}
  ${this.valc(445, yC + 32, "POČET STARTŮ", String(this.num("starts") ?? "–"), null, e.starts, true)}
</svg>`;
  }

  _fit(n = 0) {
    // zmenší písmo hodnoty, která by přetekla do vedlejšího sloupce;
    // když karta ještě není vidět (délka 0), zkusí to znovu při dalším snímku
    let wait = false;
    for (const t of this.shadowRoot.querySelectorAll("text[data-mw]")) {
      const mw = +t.dataset.mw, w = t.getComputedTextLength ? t.getComputedTextLength() : 0;
      if (!w && t.textContent.trim()) { wait = true; continue; }
      if (w > mw) t.style.fontSize = (parseFloat(getComputedStyle(t).fontSize) * mw / w).toFixed(1) + "px";
    }
    for (const t of this.shadowRoot.querySelectorAll("text[data-tcx]")) {
      const w = t.getComputedTextLength();
      if (!w) { wait = true; continue; }
      if (!t.dataset.x0) t.dataset.x0 = t.getAttribute("x");
      t.setAttribute("x", Math.max(+t.dataset.x0, +t.dataset.tcx - w / 2));
    }
    for (const g of this.shadowRoot.querySelectorAll("g.pl")) {
      const t = g.querySelector("text"), r = g.querySelector("rect"), tl = t.getComputedTextLength(), tt = g.previousElementSibling;
      const ttw = tt.getComputedTextLength();
      if (!tl || !ttw) { wait = true; continue; }
      const pad = parseFloat(t.style.fontSize) * 0.75, w = tl + 2 * pad;
      const min = +tt.getAttribute("x") + ttw + 12, max = +g.dataset.xr - w;
      const X = Math.max(min, Math.min(max, +g.dataset.cx - w / 2));
      r.setAttribute("x", X); r.setAttribute("width", w); t.setAttribute("x", X + w / 2);
    }
    if (wait && n < 120) requestAnimationFrame(() => this._fit(n + 1));
  }
  _render() {
    if (!this._hass || !this.shadowRoot) return;
    if (this.shadowRoot.querySelector(".menu")) { this._pending = true; return; }
    this._pending = false;
    this._P = this._isP();
    const d = this._data();
    const svg = this._P ? this._portrait(d) : this._landscape(d);
    const css = `
      :host{display:block}
      ha-card{display:block;padding:8px 10px 10px;overflow:hidden;position:relative}
      svg{width:100%;height:auto;max-height:calc(100vh - 170px);display:block;font-family:var(--ha-font-family-body,Roboto,sans-serif)}
      .box{fill:var(--secondary-background-color,#262626)}
      .tt{font-size:22px;font-weight:600;fill:var(--primary-text-color)}
      .lb{font-size:13px;letter-spacing:.06em;fill:var(--secondary-text-color)}
      .sm{font-size:14px;fill:var(--secondary-text-color)}
      .xs{font-size:12.5px;fill:var(--secondary-text-color)}
      .v{font-size:22px;font-weight:600}
      .vb{font-size:30px;font-weight:700}
      .pt{font-size:16px;font-weight:700;fill:#fff;text-anchor:middle}
      .ct{font-size:15px;font-weight:600;fill:var(--primary-text-color);text-anchor:middle}
      svg.p .tt{font-size:28px}svg.p .lb{font-size:17px}svg.p .sm{font-size:19px}svg.p .xs{font-size:17px}
      svg.p .v{font-size:27px}svg.p .vb{font-size:34px}svg.p .pt{font-size:19px}svg.p .ct{font-size:19px}
      .chip{fill:rgba(127,127,127,.18);stroke:rgba(127,127,127,.35)}
      .dp{fill:rgba(127,127,127,.12);stroke:rgba(127,127,127,.3)}.dp.on{fill:rgba(255,167,38,.22);stroke:rgba(255,167,38,.7)}
      .dpt{fill:var(--secondary-text-color);font-size:14px}.dpt.on{fill:#ffa726}svg.p .dpt{font-size:18px}
      .cold{fill:rgba(255,202,40,.14);stroke:rgba(255,202,40,.6);stroke-width:1.5}
      .ci{font-size:18px;fill:#ffca28}.wt{font-size:15px;font-weight:600;fill:#ffd54f}.ws{font-size:13px;fill:#d9c78c}
      svg.p .ci{font-size:23px}svg.p .wt{font-size:19px}svg.p .ws{font-size:16px}
      .chip.acc{fill:rgba(255,152,0,.22);stroke:rgba(255,152,0,.6)}
      .pipe{fill:none;stroke-width:10;stroke-linecap:round;stroke-linejoin:round}
      .tkt{font-size:17px;font-weight:700;letter-spacing:.12em;fill:#fff}
      .tk{font-size:15px;font-weight:600;fill:#fff;fill-opacity:.92}
      .tv{fill:#fff}
      .tkt,.tk,.tv{paint-order:stroke;stroke:rgba(0,0,0,.28);stroke-width:3px;stroke-linejoin:round}
      svg.p .tkt{font-size:21px}svg.p .tk{font-size:19px}
      .pulse{fill:none;stroke:#fff;stroke-width:5;stroke-linecap:round;opacity:.9}
      .pulse-glow{fill:none;stroke:#fff;stroke-width:12;stroke-linecap:round;opacity:.22}
      @media (prefers-reduced-motion:reduce){.spin{animation:none}}
      .fan{fill:#37474f;stroke:rgba(255,255,255,.3);stroke-width:2}
      .spin{animation:sp 1.4s linear infinite}
      @keyframes sp{to{transform:rotate(360deg)}}
      .tap{cursor:pointer}
      .menu{position:absolute;z-index:5;font-family:var(--ha-font-family-body,Roboto,sans-serif)}
      .menu button{all:unset;box-sizing:border-box;cursor:pointer;color:var(--primary-text-color);font-size:15px;display:flex;align-items:center;gap:10px}
      .m-a,.m-d{background:var(--card-background-color,#1c1c1c);border:1px solid var(--divider-color,#444);border-radius:14px;box-shadow:0 10px 28px rgba(0,0,0,.55);padding:6px;display:flex;flex-direction:column;min-width:160px}
      .m-a button,.m-d button{padding:12px 14px;border-radius:10px}
      .m-a button:hover,.m-d button:hover{background:rgba(127,127,127,.16)}
      .m-a button.cur{background:rgba(255,152,0,.18);color:#ffb74d;font-weight:600}
      .m-a .mk{display:none}
      .m-d .dt,.m-c .dt{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--secondary-text-color);padding:8px 14px 6px}
      .m-d .mk{width:16px;height:16px;border-radius:50%;border:2px solid var(--secondary-text-color);box-sizing:border-box}
      .m-d button.cur .mk{border:5px solid #ffa726}.m-d button.cur{font-weight:600}
      .m-b{display:flex;gap:4px;padding:4px;background:var(--card-background-color,#1c1c1c);border:1px solid var(--divider-color,#444);border-radius:999px;box-shadow:0 10px 28px rgba(0,0,0,.55)}
      .m-b button{padding:9px 16px;border-radius:999px;white-space:nowrap}
      .m-b button:hover{background:rgba(127,127,127,.16)}.m-b button.cur{background:#ffa726;color:#1c1c1c;font-weight:700}.m-b .mk{display:none}
      .m-e{display:flex;flex-direction:column;background:var(--card-background-color,#1c1c1c);border:1.5px solid rgba(255,167,38,.75);box-shadow:0 12px 30px rgba(0,0,0,.6);overflow:hidden}
      .m-e.up{flex-direction:column-reverse}
      .m-e .hd{display:flex;align-items:center;justify-content:center;gap:6px;font-weight:600;color:var(--primary-text-color);background:rgba(255,167,38,.16);flex:none;cursor:pointer}
      .m-e .hd span{font-size:.8em;opacity:.8}
      .m-e .ls{display:flex;flex-direction:column;padding:4px}
      .m-e.up .ls{flex-direction:column}
      .m-e button{justify-content:center;padding:10px 12px;border-radius:999px}
      .m-e button:hover{background:rgba(127,127,127,.16)}
      .m-e button.cur{color:#ffb74d;font-weight:700}
      .m-e button.cur .mk{display:inline-block;width:7px;height:7px;border-radius:50%;background:#ffa726}
      .m-e .mk{display:none}
      .m-c{inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;border-radius:inherit}
      .m-c .dlg{width:min(360px,88%);background:var(--card-background-color,#1c1c1c);border:1px solid var(--divider-color,#444);border-radius:18px;padding:10px;display:flex;flex-direction:column;gap:6px;box-shadow:0 16px 40px rgba(0,0,0,.6)}
      .m-c .dt{font-size:14px;text-align:center;padding:6px 0 8px}
      .m-c button{justify-content:center;min-height:50px;border-radius:12px;background:rgba(127,127,127,.14);font-size:16px}
      .m-c button.cur{background:#ffa726;color:#1c1c1c;font-weight:700}.m-c .mk{display:none}
      .m-c button.x{background:none;color:var(--secondary-text-color);min-height:40px}
      .m-c .dh{font-size:18px;font-weight:600;text-align:center;padding:8px 6px 2px;color:var(--primary-text-color)}
      .m-e .er{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px}
      .m-e button.eb{width:46px;height:46px;padding:0;flex:none;border-radius:50%;font-size:26px;font-weight:600;background:rgba(255,167,38,.16);border:1.5px solid rgba(255,167,38,.6);color:#ffb74d}
      .m-e button.eb:hover{background:rgba(255,167,38,.28)}.m-e button.eb:disabled{opacity:.3;cursor:default}
      .m-e .ev{flex:1;text-align:center;font-size:18px;font-weight:700;color:var(--primary-text-color);white-space:nowrap}.m-e .ev.on{color:#ffb74d}
      .m-c .dd{font-size:14px;line-height:1.4;text-align:center;color:var(--secondary-text-color);padding:0 10px 10px}
      .m-c button.ok{background:#c62828;color:#fff;font-weight:600}
      ha-card{container-type:inline-size}
      .alarm{--a:#e53935;--ab:rgba(229,57,53,.14);display:flex;align-items:center;gap:.8em;margin:2px 1.1cqw 10px;padding:.7em .8em .7em .9em;border-radius:18px;background:var(--ab);border:2px solid var(--a);color:var(--primary-text-color);cursor:pointer;font-family:var(--ha-font-family-body,Roboto,sans-serif);font-size:clamp(14px,1.9cqw,19px)}
      .alarm.warn{--a:#fb8c00;--ab:rgba(251,140,0,.14)}
      .alarm .ic{flex:none;width:2.1em;height:2.1em;border-radius:50%;background:var(--a);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:1.05em}
      .alarm .tx{flex:1;min-width:0}
      .alarm .at{font-weight:600;font-size:1.12em;line-height:1.25}
      .alarm .lb{color:var(--a);filter:brightness(1.35);margin-right:.45em;text-transform:uppercase;font-size:.78em;letter-spacing:.06em;font-weight:700}
      .alarm .as{color:var(--secondary-text-color);margin-top:.2em;font-size:.9em}
      .alarm .rst{all:unset;box-sizing:border-box;flex:none;cursor:pointer;background:var(--a);color:#fff;font-weight:600;border-radius:999px;padding:.6em 1.15em;font-size:.95em;white-space:nowrap}
      @container (max-width:560px){.alarm{flex-wrap:wrap;row-gap:.7em}.alarm .tx{flex:1 1 0}.alarm .rst{flex:1 1 100%;display:block;text-align:center;padding:.65em .9em}.alarm .at{font-size:1.05em}}
    `;
    const body = `<ha-card>${this.alarmBox(d)}${svg}</ha-card>`;
    const root = this.shadowRoot, card = root.querySelector("ha-card");
    if (!card) root.innerHTML = `<style>${css}</style>${body}`;
    else {
      // při aktualizaci hodnot nepřekreslovat celou kartu: změní se jen to, co se opravdu změnilo,
      // takže animace vody a vrtule běží plynule dál a stránka neposkočí nahoru
      const st = root.querySelector("style");
      if (st.textContent !== css) st.textContent = css;
      const t = document.createElement("template");
      t.innerHTML = body;
      morph(card, t.content.firstElementChild);
    }
    this._fit();
  }
}

const E = (name, domain, extra = {}) => ({ name, selector: { entity: Object.assign(domain ? { domain } : {}, extra) } });
const SCHEMA = [
  { type: "expandable", name: "tap_actions", title: "Akce při klepnutí (volitelné)", schema: [
    { name: "room", lbl: "Teplota doma", selector: { ui_action: {} } },
    { name: "heads", lbl: "Hlavice chtějí teplo", selector: { ui_action: {} } },
    { name: "status", lbl: "Tepelné čerpadlo (nadpis a stav)", selector: { ui_action: {} } },
    { name: "outside", lbl: "Venkovní teplota", selector: { ui_action: {} } },
    { name: "power", lbl: "Spotřeba (příkon, COP, účinnost dnes)", selector: { ui_action: {} } },
    { name: "runtime", lbl: "Kompresor běžel", selector: { ui_action: {} } },
    { name: "vac_days", lbl: "Režim topení (Radiátory)", selector: { ui_action: {} } } ] },
  { type: "expandable", title: "Měření spotřeby a účinnost", flatten: true, expanded: true, schema: [
    E("power", "sensor"), E("elec_today", "sensor") ] },
  { type: "expandable", title: "Hlavice a dům", flatten: true, expanded: true, schema: [
    E("climates", "climate", { multiple: true }), E("heads", "sensor"), E("water_ok", "binary_sensor"), E("room", "sensor"), E("circuit", "sensor"), E("vac_days", ["number", "input_number"]) ] },
  { type: "expandable", title: "Tepelné čerpadlo", flatten: true, schema: [
    E("status", "sensor"), E("running", "binary_sensor"), E("hp_mode", ["select", "input_select"]), E("thermal", "sensor"), E("outside", "sensor"),
    E("aux", "binary_sensor"), E("aux_power", "sensor"), E("alarm", "binary_sensor"), E("alarm_count", "sensor"), E("fault", "sensor"), E("alarm_reset", "button"),
    E("hp_out", "sensor"), E("hp_in", "sensor"), E("runtime", "sensor"), E("starts", "sensor"), E("heat_today", "sensor") ] },
  { type: "expandable", title: "Vrt a nádrž", flatten: true, schema: [
    E("brine_in", "sensor"), E("brine_out", "sensor"), E("brine_pump", "binary_sensor"), E("tank_top", "sensor"), E("tank_bottom", "sensor") ] },
  { type: "expandable", title: "Teplá voda", flatten: true, schema: [
    E("dhw_mode", ["select", "input_select"]), E("dhw_target", "sensor"), E("dhw_heating", "binary_sensor"), E("circulation", "binary_sensor"), E("extra", ["number", "input_number"]) ] },
  { type: "expandable", title: "Radiátory", flatten: true, schema: [
    E("rad_flow", "sensor"), E("rad_return", "sensor"), E("rad_pump", "binary_sensor") ] },
];
const LABELS = {
  tap_actions: "Akce při klepnutí",
power: "Elektrický příkon (W)", elec_today: "Elektřina dnes (kWh)",
  climates: "Termostaty (hlavice) pro počítání", heads: "Počet hlavic, které chtějí teplo (jen když nejsou vybrané termostaty)",
  water_ok: "Radiátory mají teplou vodu", room: "Teplota doma", circuit: "Stav topného okruhu (normál / dovolená / noční útlum / vypnuto)", vac_days: "Počet dní dovolené",
  status: "Text stavu", running: "Kompresor běží", hp_mode: "Režim čerpadla", thermal: "Tepelný výkon (kW)", outside: "Venkovní teplota",
  aux: "Patrona topí", aux_power: "Výkon patrony", alarm: "Alarm", alarm_count: "Počet alarmů", fault: "Text poruchy (např. „vysoký tlak“)", alarm_reset: "Tlačítko reset alarmu",
  hp_out: "Z čerpadla do nádrže", hp_in: "Z nádrže do čerpadla", runtime: "Doba běhu dnes (h)", starts: "Starty dnes", heat_today: "Teplo dnes (kWh)",
  brine_in: "Z vrtu", brine_out: "Do vrtu", brine_pump: "Čerpadlo vrtu běží", tank_top: "Nádrž nahoře", tank_bottom: "Nádrž dole",
  dhw_mode: "Režim teplé vody", dhw_target: "Cílová teplota vody", dhw_heating: "Ohřívá se teplá voda", circulation: "Cirkulace", extra: "Extra ohřev (h)",
  rad_flow: "Do radiátorů", rad_return: "Zpátečka", rad_target: "Požadovaná teplota vody", rad_pump: "Oběhové čerpadlo radiátorů",
};
class CtcEcoHeatCardEditor extends HTMLElement {
  setConfig(config) { this._config = Object.assign({}, config); this._update(); }
  set hass(hass) { this._hass = hass; this._update(); }
  _update() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => s.lbl || LABELS[s.name] || s.name;
      
      this._form.addEventListener("value-changed", (ev) => {
        ev.stopPropagation();
        const c = Object.assign({}, ev.detail.value);
        for (const k of Object.keys(c)) if (c[k] === "" || c[k] == null || (Array.isArray(c[k]) && !c[k].length)) delete c[k];
        this._config = c;
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: c }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    const eff = {};
    for (const [k, id] of Object.entries(DEF)) if (this._hass.states[id]) eff[k] = id;
    this._form.data = Object.assign(eff, this._config.entities || {}, this._config);
    this._form.schema = SCHEMA;
  }
}
customElements.define("ctc-ecoheat-card-editor", CtcEcoHeatCardEditor);
customElements.define(TAG, CtcEcoHeatCard);
// zpětná kompatibilita se starým názvem
if (!customElements.get(OLD_TAG)) customElements.define(OLD_TAG, class extends CtcEcoHeatCard {});
window.customCards = window.customCards || [];
window.customCards.push({ type: TAG, name: "CTC EcoHeat Card", preview: false, description: "Přehled tepelného čerpadla CTC EcoHeat 400 česky." });
console.info("%c CTC-ECOHEAT-CARD %c v1.13.0 ", "color:#fff;background:#ea580c;font-weight:700;padding:2px 4px", "color:#ea580c;background:#ffedd5;font-weight:700;padding:2px 4px");
})();
