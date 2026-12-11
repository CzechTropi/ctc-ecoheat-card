/* CTC Tepelko – vlastní karta pro CTC EcoHeat 400. Bez závislostí. v1.1.1 */
(() => {
const TAG = "ctc-tepelko-card";
if (customElements.get(TAG)) return;
const T = "sensor.tepelne_cerpadlo_", B = "binary_sensor.tepelne_cerpadlo_";
const DEF = {
  status: T + "prehled", running: B + "kompresor_bezi", hp_mode: "select.tepelne_cerpadlo_rezim_topeni",
  thermal: T + "tepelny_vykon_tc", outside: T + "venkovni_teplota", power: "sensor.kotelna_prikon", cop: T + "cop",
  aux: B + "topi_patronou", aux_power: T + "patrona_vykon", alarm: B + "alarm_aktivni", alarm_count: T + "pocet_alarmu",
  hp_out: T + "tc_vystup", hp_in: T + "tc_vstup",
  brine_in: T + "solanka_vstup", brine_out: T + "solanka_vystup", brine_pump: B + "cerpadlo_solanky_bezi",
  tank_top: T + "nadrz_nahore", tank_bottom: T + "nadrz_dole",
  dhw_mode: "select.tepelne_cerpadlo_rezim_teple_vody", dhw_target: T + "tv_stop_teplota", dhw_heating: B + "ohriva_teplou_vodu",
  circulation: B + "cirkulace_tv", extra: "number.tepelne_cerpadlo_extra_tv_casovac",
  rad_flow: T + "radiatory_vystup", rad_return: T + "radiatory_zpatecka", rad_target: T + "radiatory_zadana_teplota",
  rad_pump: B + "obehove_cerpadlo_radiatoru", house_mode: "input_select.rezim_topeni", room: "sensor.prumerna_teplota_doma",
  heads: "sensor.topeni_hlavice_potrebuji_teplo", water_ok: "binary_sensor.topeni_radiatory_maji_teplou_vodu",
  runtime: T + "kompresor_dnes", starts: T + "starty_dnes", heat_today: T + "teplo_dnes",
  elec_today: "sensor.kotelna_energie_dnes",
};
// Katalog CTC EcoHeat 400 (Regulus, EN 14511): COP při vrtu 0 °C a výstupu 35 / 45 / 55 °C
const COP_REF = [[35, 4.6], [45, 3.65], [55, 2.97]];
const STOPS = [[-10, [30, 136, 229]], [5, [79, 195, 247]], [20, [158, 158, 158]], [30, [255, 179, 0]], [40, [251, 140, 0]], [55, [229, 57, 53]]];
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
const RATE = [["výborná", "#43a047"], ["dobrá", "#9ccc65"], ["průměrná", "#ffa726"], ["slabá", "#e53935"]];
function rateNow(cop, tout) {
  const exp = expectedCop(tout); if (cop == null || !exp) return null;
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
const num1 = (v, d = 1) => v.toFixed(d).replace(".", ",");
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

class CtcTepelkoCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this.style.display = "block";
    this._e = Object.assign({}, DEF, this._config.entities || {});
    for (const k of Object.keys(DEF)) if (this._config[k]) this._e[k] = this._config[k];
    this._climates = Array.isArray(this._config.climates) ? this._config.climates : null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (ev) => {
        const g = ev.composedPath().find((n) => n.dataset && n.dataset.e);
        if (!g) return;
        const e = new Event("hass-more-info", { bubbles: true, composed: true });
        e.detail = { entityId: g.dataset.e };
        this.dispatchEvent(e);
      });
    }
  }
  static getConfigElement() { return document.createElement("ctc-tepelko-card-editor"); }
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
    const p = this.num("power");
    d.powerTxt = !d.meter ? "–" : p >= 1000 ? num1(p / 1000, 2) + " kW" : num1(p, 0) + " W";
    const th = this.num("thermal");
    const cop = this.has("cop") ? this.num("cop") : (d.meter && p > 50 && th != null ? th * 1000 / p : null);
    d.copNow = d.run && cop != null && cop > 0.5 && cop < 9 ? cop : null;
    d.rNow = rateNow(d.copNow, this.num("hp_out"));
    const ht = this.num("heat_today"), et = this.has("elec_today") ? this.num("elec_today") : null;
    d.copDay = et != null && et > 0.2 && ht != null ? ht / et : null;
    d.rDay = rateDay(d.copDay);
    d.effTxt = !d.meter ? ""
      : !d.run ? "Čerpadlo stojí – COP se počítá jen za chodu"
      : d.rNow ? `Účinnost ${d.rNow.t} – při ${this.f("hp_out", 0)} se čeká ~${num1(d.rNow.exp)}` : "";
    d.effCol = d.rNow && d.run ? d.rNow.c : "var(--secondary-text-color)";
    d.border = d.alarm ? "#e53935" : d.run ? "#ffa726" : "var(--divider-color,#444)";
    return d;
  }

  // trubka: path kreslená ve směru toku; aktivní = barva teploty + běžící proužky, neaktivní = šedá
  pipe(d, color, active, alwaysColor) {
    let s = `<path d="${d}" class="pipe" stroke="${active || alwaysColor ? color : "#4a4a4a"}"/>`;
    if (active) s += `<path d="${d}" class="flow"/>`;
    return s;
  }
  pill(x, y, txt, color, ent) {
    const w = this._P ? 104 : 92, h = this._P ? 40 : 34;
    return `<g data-e="${ent}" class="tap"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${color}"/><text x="${x}" y="${y + (this._P ? 7 : 6)}" class="pt">${esc(txt)}</text></g>`;
  }
  chip(x, y, w, txt, ent, accent, arrow = true, color) {
    const h = this._P ? 44 : 36;
    return `<g data-e="${ent}" class="tap"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" class="chip${accent ? " acc" : ""}"${color ? ` style="stroke:${color}"` : ""}/><text x="${x + w / 2}" y="${y + h / 2 + 6}" class="ct"${color ? ` fill="${color}"` : ""}>${esc(txt)}${arrow ? " ▾" : ""}</text></g>`;
  }
  val(x, y, label, txt, color, ent, big, dim) {
    return `<g data-e="${ent}" class="tap"${dim ? ' opacity=".45"' : ""}><text x="${x}" y="${y}" class="lb">${label}</text><text x="${x}" y="${y + (big ? 36 : 30) + (this._P ? 4 : 0)}" class="${big ? "vb" : "v"}" fill="${color || "var(--primary-text-color)"}">${esc(txt)}</text></g>`;
  }
  fan(x, y, s, run) {
    let b = "";
    for (const a of [0, 120, 240]) b += `<path d="M0 0 C -3 -24, 16 -36, 26 -24 C 22 -12, 10 -4, 0 0 Z" transform="rotate(${a})" fill="${run ? "#ffa726" : "#78909c"}"/>`;
    return `<g transform="translate(${x} ${y}) scale(${s})"><circle r="50" class="fan"/><g class="${run && !REDUCED ? "spin" : ""}">${b}</g><circle r="6" fill="#eceff1"/></g>`;
  }
  defs(d) {
    return `<defs><linearGradient id="tank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tcol(d.tTop)}"/><stop offset="1" stop-color="${tcol(d.tBot)}"/></linearGradient>
    <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d4c41" stop-opacity=".45"/><stop offset="1" stop-color="#3e2723" stop-opacity=".15"/></linearGradient></defs>`;
  }
  auxTxt(d) { return "Patrona: " + (d.aux ? "TOPÍ " + this.f("aux_power", 1, " kW") : "vypnutá"); }
  dhwTxt(d) { return (d.dhwHeat ? "🔥 právě se ohřívá" : "teď se neohřívá") + (d.circ ? " · cirkulace běží" : ""); }

  _landscape(d) {
    const e = this._e;
    const H = 530;
    return `<svg viewBox="0 0 1000 ${H}" xmlns="http://www.w3.org/2000/svg">${this.defs(d)}
  <!-- trubky (pod boxy, konce se schovají) -->
  <rect x="16" y="372" width="314" height="148" rx="14" fill="url(#ground)"/>
  ${this.pipe("M120 340 L120 500 L230 500 L230 340", "#26c6da", d.brineRun)}
  ${this.pipe("M320 110 L440 110", tcol(this.num("hp_out")), d.run)}
  ${this.pipe("M440 300 L320 300", tcol(this.num("hp_in")), d.run)}
  ${this.pipe("M560 70 L620 70", tcol(d.tTop), d.circ, true)}
  ${this.pipe("M620 160 L560 160", "#4fc3f7", d.circ, true)}
  ${this.pipe("M560 265 L620 265", tcol(this.num("rad_flow")), d.radRun)}
  ${this.pipe("M620 370 L560 370", tcol(this.num("rad_return")), d.radRun)}
  <!-- vrt -->
  <text x="36" y="398" class="lb">VRT</text>
  ${this.pill(120, 420, this.f("brine_out"), tcol(this.num("brine_out")), e.brine_out)}
  ${this.pill(230, 420, this.f("brine_in"), tcol(this.num("brine_in")), e.brine_in)}
  <text x="108" y="470" class="sm" text-anchor="end">do vrtu</text>
  <text x="242" y="470" class="sm">z vrtu</text>
  <!-- tepelné čerpadlo -->
  <rect x="16" y="20" width="314" height="330" rx="18" class="box" stroke="${d.border}" stroke-width="${d.run || d.alarm ? 3 : 1.5}"/>
  <text x="36" y="54" class="tt">Tepelné čerpadlo</text>
  <text x="36" y="78" class="sm" data-e="${e.status}">${esc(this.st("status") || "–")}</text>
  <circle cx="306" cy="46" r="7" fill="${d.alarm ? "#e53935" : d.run ? "#43a047" : "#757575"}"/>
  ${this.fan(78, 150, 0.8, d.run)}
  ${this.val(140, 102, "TEPLO", this.f("thermal", 1, " kW"), null, e.thermal, true)}
  ${this.val(250, 102, "VENKU", this.f("outside"), tcol(this.num("outside")), e.outside)}
  ${this.val(140, 172, "PŘÍKON", d.powerTxt, null, e.power, false, !d.meter)}
  ${this.val(250, 172, "COP", d.copNow != null ? num1(d.copNow) : "–", d.rNow ? d.rNow.c : null, e.cop, false, !d.meter)}
  <text x="36" y="232" class="xs" fill="${d.effCol}">${esc(d.effTxt)}</text>
  <g data-e="${e.aux_power}" class="tap"><rect x="36" y="246" width="274" height="36" rx="12" fill="${d.aux ? "rgba(229,57,53,.35)" : "rgba(127,127,127,.12)"}"/><text x="52" y="270" class="ct" text-anchor="start" style="text-anchor:start">${esc(this.auxTxt(d))}</text></g>
  ${this.chip(36, 294, 274, "Režim čerpadla: " + (this.st("hp_mode") || "–"), e.hp_mode, true)}
  ${this.pill(385, 110, this.f("hp_out"), tcol(this.num("hp_out")), e.hp_out)}
  ${this.pill(385, 300, this.f("hp_in"), tcol(this.num("hp_in")), e.hp_in)}
  <!-- nádrž -->
  <text x="500" y="28" class="tt" text-anchor="middle">Nádrž</text>
  <rect x="440" y="40" width="120" height="350" rx="16" fill="url(#tank)"/>
  <g data-e="${e.tank_top}" class="tap"><text x="500" y="98" class="sm" text-anchor="middle" fill="#fff">nahoře</text><text x="500" y="126" class="v" text-anchor="middle" fill="#fff">${this.f("tank_top")}</text></g>
  <g data-e="${e.tank_bottom}" class="tap"><text x="500" y="305" class="sm" text-anchor="middle" fill="#fff">dole</text><text x="500" y="333" class="v" text-anchor="middle" fill="#fff">${this.f("tank_bottom")}</text></g>
  <!-- teplá voda -->
  <rect x="610" y="20" width="374" height="180" rx="18" class="box" stroke="${d.dhwHeat ? "#ffa726" : "var(--divider-color,#444)"}"/>
  <text x="630" y="56" class="tt">Teplá voda</text>
  ${this.chip(790, 32, 180, "Režim: " + (this.st("dhw_mode") || "–"), e.dhw_mode)}
  ${this.val(630, 90, "TEĎ", this.f("tank_top"), tcol(d.tTop), e.tank_top, true)}
  ${this.val(770, 90, "CÍL", this.f("dhw_target", 0), null, e.dhw_target, true)}
  <text x="630" y="182" class="sm">${this.dhwTxt(d)}</text>
  ${this.chip(790, 148, 180, d.extra > 0 ? "Extra: " + num1(d.extra, 1).replace(",0", "") + " h" : "Extra ohřev", e.extra, d.extra > 0)}
  <!-- radiátory -->
  <rect x="610" y="215" width="374" height="185" rx="18" class="box" stroke="${d.radRun ? "#ff7043" : "var(--divider-color,#444)"}"/>
  <text x="630" y="251" class="tt">Radiátory</text>
  ${this.chip(790, 227, 180, "Dům: " + (this.st("house_mode") || "–"), e.house_mode)}
  ${this.val(630, 288, "DO RADIÁTORŮ", this.f("rad_flow"), tcol(this.num("rad_flow")), e.rad_flow)}
  ${this.val(770, 288, "ZPÁTEČKA", this.f("rad_return"), tcol(this.num("rad_return")), e.rad_return)}
  ${this.val(885, 288, "MÁ BÝT", this.f("rad_target"), null, e.rad_target)}
  ${this.val(630, 346, "DOMA", this.f("room"), null, e.room)}
  ${this.val(770, 346, "HLAVICE CHTĚJÍ TEPLO", d.heads == null ? "–" : (d.headsTotal != null ? `${d.heads} z ${d.headsTotal}` : `${d.heads}`), d.heads > 0 ? "#ff7043" : null, e.heads)}
  ${d.waterLow ? `<text x="630" y="394" class="xs" fill="#ffca28">⚠ voda do radiátorů je studená</text>` : ""}
  <!-- dnes -->
  ${this.chip(370, 416, 300, "Dnes běželo " + d.rtTxt + " · " + (this.num("starts") ?? "–") + "× start", e.runtime, false, false)}
  ${d.copDay != null ? this.chip(684, 416, 300, "Účinnost dnes: COP " + num1(d.copDay) + " · " + d.rDay.t, e.elec_today, false, false, d.rDay.c) : ""}
</svg>`;
  }

  _portrait(d) {
    const e = this._e;
    const yC = 990, H = yC + (d.copDay != null ? 104 : 50);
    return `<svg class="p" viewBox="0 0 600 ${H}" xmlns="http://www.w3.org/2000/svg">${this.defs(d)}
  <!-- trubky -->
  <rect x="10" y="380" width="210" height="240" rx="16" fill="url(#ground)"/>
  ${this.pipe("M60 330 L60 590 L170 590 L170 330", "#26c6da", d.brineRun)}
  ${this.pipe("M385 340 L385 396", tcol(this.num("hp_out")), d.run)}
  ${this.pipe("M470 560 L545 560 L545 340", tcol(this.num("hp_in")), d.run)}
  ${this.pipe("M300 450 L245 450 L245 680", tcol(d.tTop), d.circ, true)}
  ${this.pipe("M275 680 L275 585 L300 585", "#4fc3f7", d.circ, true)}
  ${this.pipe("M370 622 L370 680", tcol(this.num("rad_flow")), d.radRun)}
  ${this.pipe("M430 680 L430 622", tcol(this.num("rad_return")), d.radRun)}
  <!-- TČ -->
  <rect x="10" y="10" width="580" height="330" rx="20" class="box" stroke="${d.border}" stroke-width="${d.run || d.alarm ? 3 : 1.5}"/>
  <text x="30" y="50" class="tt">Tepelné čerpadlo</text>
  <text x="30" y="80" class="sm" data-e="${e.status}">${esc(this.st("status") || "–")}</text>
  <circle cx="564" cy="40" r="9" fill="${d.alarm ? "#e53935" : d.run ? "#43a047" : "#757575"}"/>
  ${this.fan(90, 172, 1.1, d.run)}
  ${this.val(190, 108, "TEPLO", this.f("thermal", 1, " kW"), null, e.thermal, true)}
  ${this.val(400, 108, "VENKU", this.f("outside"), tcol(this.num("outside")), e.outside, true)}
  ${this.val(190, 180, "PŘÍKON", d.powerTxt, null, e.power, true, !d.meter)}
  ${this.val(400, 180, "COP", d.copNow != null ? num1(d.copNow) : "–", d.rNow ? d.rNow.c : null, e.cop, true, !d.meter)}
  <text x="30" y="264" class="xs" fill="${d.effCol}">${esc(d.effTxt)}</text>
  <g data-e="${e.aux_power}" class="tap"><rect x="30" y="280" width="250" height="44" rx="14" fill="${d.aux ? "rgba(229,57,53,.35)" : "rgba(127,127,127,.12)"}"/><text x="155" y="308" class="ct">${esc(this.auxTxt(d))}</text></g>
  ${this.chip(292, 280, 284, "Režim čerpadla: " + (this.st("hp_mode") || "–"), e.hp_mode, true)}
  <!-- vrt -->
  <text x="115" y="410" class="lb" text-anchor="middle">VRT</text>
  ${this.pill(60, 460, this.f("brine_out"), tcol(this.num("brine_out")), e.brine_out)}
  ${this.pill(170, 460, this.f("brine_in"), tcol(this.num("brine_in")), e.brine_in)}
  <text x="115" y="530" class="xs" text-anchor="middle">← do vrtu</text>
  <text x="115" y="556" class="xs" text-anchor="middle">z vrtu →</text>
  <!-- nádrž -->
  <rect x="300" y="396" width="170" height="226" rx="16" fill="url(#tank)"/>
  <text x="385" y="428" class="lb" text-anchor="middle" fill="#fff">NÁDRŽ</text>
  <g data-e="${e.tank_top}" class="tap"><text x="385" y="464" class="xs" text-anchor="middle" fill="#fff">nahoře</text><text x="385" y="494" class="v" text-anchor="middle" fill="#fff">${this.f("tank_top")}</text></g>
  <g data-e="${e.tank_bottom}" class="tap"><text x="385" y="540" class="xs" text-anchor="middle" fill="#fff">dole</text><text x="385" y="572" class="v" text-anchor="middle" fill="#fff">${this.f("tank_bottom")}</text></g>
  ${this.pill(385, 368, this.f("hp_out"), tcol(this.num("hp_out")), e.hp_out)}
  ${this.pill(545, 460, this.f("hp_in"), tcol(this.num("hp_in")), e.hp_in)}
  <!-- teplá voda -->
  <rect x="10" y="680" width="285" height="290" rx="20" class="box" stroke="${d.dhwHeat ? "#ffa726" : "var(--divider-color,#444)"}"/>
  <text x="28" y="720" class="tt">Teplá voda</text>
  ${this.chip(24, 736, 257, "Režim: " + (this.st("dhw_mode") || "–"), e.dhw_mode)}
  ${this.val(28, 812, "TEĎ", this.f("tank_top"), tcol(d.tTop), e.tank_top)}
  ${this.val(160, 812, "CÍL", this.f("dhw_target", 0), null, e.dhw_target)}
  <text x="28" y="882" class="xs">${this.dhwTxt(d)}</text>
  ${this.chip(24, 904, 257, d.extra > 0 ? "Extra: " + num1(d.extra, 1).replace(",0", "") + " h" : "Extra ohřev", e.extra, d.extra > 0)}
  <!-- radiátory -->
  <rect x="305" y="680" width="285" height="290" rx="20" class="box" stroke="${d.radRun ? "#ff7043" : "var(--divider-color,#444)"}"/>
  <text x="323" y="720" class="tt">Radiátory</text>
  ${this.chip(319, 736, 257, "Dům: " + (this.st("house_mode") || "–"), e.house_mode)}
  ${this.val(323, 812, "DO RADIÁT.", this.f("rad_flow"), tcol(this.num("rad_flow")), e.rad_flow)}
  ${this.val(462, 812, "ZPÁTEČKA", this.f("rad_return"), tcol(this.num("rad_return")), e.rad_return)}
  ${this.val(323, 872, "MÁ BÝT", this.f("rad_target"), null, e.rad_target)}
  ${this.val(462, 872, "DOMA", this.f("room"), null, e.room)}
  <g data-e="${e.heads}" class="tap"><text x="323" y="950" class="sm">Hlavice chtějí teplo:</text><text x="572" y="950" class="v" text-anchor="end" fill="${d.heads > 0 ? "#ff7043" : "var(--primary-text-color)"}">${d.heads == null ? "–" : (d.headsTotal != null ? `${d.heads} z ${d.headsTotal}` : `${d.heads}`)}</text></g>
  ${d.waterLow ? `<text x="323" y="925" class="xs" fill="#ffca28">⚠ voda je studená</text>` : ""}
  <!-- dnes -->
  ${this.chip(10, yC, 580, "Dnes běželo " + d.rtTxt + " · " + (this.num("starts") ?? "–") + "× start", e.runtime, false, false)}
  ${d.copDay != null ? this.chip(10, yC + 54, 580, "Účinnost dnes: COP " + num1(d.copDay) + " · " + d.rDay.t, e.elec_today, false, false, d.rDay.c) : ""}
</svg>`;
  }

  _render() {
    if (!this._hass || !this.shadowRoot) return;
    this._P = this._isP();
    const d = this._data();
    const svg = this._P ? this._portrait(d) : this._landscape(d);
    this.shadowRoot.innerHTML = `<style>
      :host{display:block}
      ha-card{padding:8px 10px 10px;overflow:hidden}
      svg{width:100%;height:auto;display:block;font-family:var(--ha-font-family-body,Roboto,sans-serif)}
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
      .chip.acc{fill:rgba(255,152,0,.22);stroke:rgba(255,152,0,.6)}
      .pipe{fill:none;stroke-width:10;stroke-linecap:round;stroke-linejoin:round}
      .flow{fill:none;stroke:#fff;stroke-opacity:.5;stroke-width:4;stroke-linecap:round;stroke-dasharray:12 20;animation:fl 1.2s linear infinite}
      @keyframes fl{to{stroke-dashoffset:-32}}
      @media (prefers-reduced-motion:reduce){.flow,.spin{animation:none}}
      .fan{fill:#37474f;stroke:rgba(255,255,255,.3);stroke-width:2}
      .spin{animation:sp 1.4s linear infinite}
      @keyframes sp{to{transform:rotate(360deg)}}
      .tap{cursor:pointer}
      .alarm{background:#c62828;color:#fff;border-radius:10px;padding:8px 12px;margin-bottom:6px;font-weight:600;cursor:pointer}
    </style><ha-card>${d.alarm ? `<div class="alarm" data-e="${this._e.alarm_count}">⚠ Čerpadlo hlásí alarm (${this.num("alarm_count") ?? "?"}) – podívej se na displej v kotelně</div>` : ""}${svg}</ha-card>`;
  }
}

const E = (name, domain, extra = {}) => ({ name, selector: { entity: Object.assign(domain ? { domain } : {}, extra) } });
const SCHEMA = [
  { type: "expandable", title: "Měření spotřeby a účinnost", flatten: true, expanded: true, schema: [
    E("power", "sensor"), E("elec_today", "sensor"), E("cop", "sensor") ] },
  { type: "expandable", title: "Hlavice a dům", flatten: true, expanded: true, schema: [
    E("climates", "climate", { multiple: true }), E("heads", "sensor"), E("water_ok", "binary_sensor"), E("room", "sensor"), E("house_mode", ["input_select", "select"]) ] },
  { type: "expandable", title: "Tepelné čerpadlo", flatten: true, schema: [
    E("status", "sensor"), E("running", "binary_sensor"), E("hp_mode", ["select", "input_select"]), E("thermal", "sensor"), E("outside", "sensor"),
    E("aux", "binary_sensor"), E("aux_power", "sensor"), E("alarm", "binary_sensor"), E("alarm_count", "sensor"),
    E("hp_out", "sensor"), E("hp_in", "sensor"), E("runtime", "sensor"), E("starts", "sensor"), E("heat_today", "sensor") ] },
  { type: "expandable", title: "Vrt a nádrž", flatten: true, schema: [
    E("brine_in", "sensor"), E("brine_out", "sensor"), E("brine_pump", "binary_sensor"), E("tank_top", "sensor"), E("tank_bottom", "sensor") ] },
  { type: "expandable", title: "Teplá voda", flatten: true, schema: [
    E("dhw_mode", ["select", "input_select"]), E("dhw_target", "sensor"), E("dhw_heating", "binary_sensor"), E("circulation", "binary_sensor"), E("extra", ["number", "input_number"]) ] },
  { type: "expandable", title: "Radiátory", flatten: true, schema: [
    E("rad_flow", "sensor"), E("rad_return", "sensor"), E("rad_target", "sensor"), E("rad_pump", "binary_sensor") ] },
];
const LABELS = {
  power: "Elektrický příkon (W)", elec_today: "Elektřina dnes (kWh)", cop: "COP (nepovinné – jinak se dopočítá z tepla a příkonu)",
  climates: "Termostaty (hlavice) pro počítání", heads: "Počet hlavic, které chtějí teplo (jen když nejsou vybrané termostaty)",
  water_ok: "Radiátory mají teplou vodu", room: "Teplota doma", house_mode: "Režim domu",
  status: "Text stavu", running: "Kompresor běží", hp_mode: "Režim čerpadla", thermal: "Tepelný výkon (kW)", outside: "Venkovní teplota",
  aux: "Patrona topí", aux_power: "Výkon patrony", alarm: "Alarm", alarm_count: "Počet alarmů",
  hp_out: "Z čerpadla do nádrže", hp_in: "Z nádrže do čerpadla", runtime: "Doba běhu dnes (h)", starts: "Starty dnes", heat_today: "Teplo dnes (kWh)",
  brine_in: "Z vrtu", brine_out: "Do vrtu", brine_pump: "Čerpadlo vrtu běží", tank_top: "Nádrž nahoře", tank_bottom: "Nádrž dole",
  dhw_mode: "Režim teplé vody", dhw_target: "Cílová teplota vody", dhw_heating: "Ohřívá se teplá voda", circulation: "Cirkulace", extra: "Extra ohřev (h)",
  rad_flow: "Do radiátorů", rad_return: "Zpátečka", rad_target: "Požadovaná teplota vody", rad_pump: "Oběhové čerpadlo radiátorů",
};
class CtcTepelkoCardEditor extends HTMLElement {
  setConfig(config) { this._config = Object.assign({}, config); this._update(); }
  set hass(hass) { this._hass = hass; this._update(); }
  _update() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => LABELS[s.name] || s.name;
      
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
customElements.define("ctc-tepelko-card-editor", CtcTepelkoCardEditor);
customElements.define(TAG, CtcTepelkoCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: TAG, name: "CTC Tepelko Card", preview: false, description: "Přehled tepelného čerpadla CTC EcoHeat 400 česky." });
console.info("%c CTC-TEPELKO-CARD %c v1.1.1 ", "color:#fff;background:#ea580c;font-weight:700;padding:2px 4px", "color:#ea580c;background:#ffedd5;font-weight:700;padding:2px 4px");
})();
