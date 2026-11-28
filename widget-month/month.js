const ACCENTS = ["#1B6EF3", "#0D9488", "#7C3AED", "#E11D48", "#D97706", "#16A34A"];
const W_FONTS = {
  vazirmatn: "'Vazirmatn','Segoe UI',Tahoma,sans-serif",
  iransans: "'IRANSans','Vazirmatn','Segoe UI',sans-serif",
  estedad: "'Estedad','Vazirmatn','Segoe UI',sans-serif",
  sahel: "'Sahel','Vazirmatn','Segoe UI',sans-serif",
  notosans: "'Noto Sans Arabic','Vazirmatn','Segoe UI',sans-serif",
  notonaskh: "'Noto Naskh Arabic','Vazirmatn',serif",
  dastkhat: "'Dastkhat','Vazirmatn','Segoe UI',sans-serif"
};
const FA_MONTHS = ["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
const KU_MONTHS = ["خاکەلێوە","گوڵان","جۆزەردان","پووشپەڕ","گەلاوێژ","خەرمانان","ڕەزبەر","گەڵاڕێزان","سەرماوەز","بەفرانبار","ڕێبەندان","ڕەشەمە"];
const EN_MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const WD_SHORT_FA = ["ش","ی","د","س","چ","پ","ج"];
const WD_SHORT_KU = ["ش","ی","د","س","چ","پ","هـ"];
const WD_SHORT_EN = ["Sa","Su","Mo","Tu","We","Th","Fr"];
const WD_FA = ["شنبه","یک‌شنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنج‌شنبه","جمعه"];
const WD_KU = ["شەممە","یەکشەممە","دووشەممە","سێشەممە","چوارشەممە","پێنجشەممە","هەینی"];
const WD_EN = ["Saturday","Sunday","Monday","Tuesday","Wednesday","Thursday","Friday"];

const FIXED_IR_EV = {
  "1-1": [["جشن نوروز (تعطیل رسمی)", 1]], "1-2": [["عید نوروز (تعطیل رسمی)", 1]],
  "1-3": [["عید نوروز (تعطیل رسمی)", 1]], "1-4": [["عید نوروز (تعطیل رسمی)", 1]],
  "1-12": [["روز جمهوری اسلامی ایران (تعطیل رسمی)", 1]],
  "1-13": [["روز طبیعت / سیزده‌بدر (تعطیل رسمی)", 1]],
  "3-14": [["رحلت امام خمینی (ره) (تعطیل رسمی)", 1]],
  "3-15": [["قیام ۱۵ خرداد (تعطیل رسمی)", 1]],
  "9-30": [["شب یلدا (چله)", 0]],
  "11-22": [["پیروزی انقلاب اسلامی (تعطیل رسمی)", 1]],
  "12-29": [["روز ملی شدن صنعت نفت (تعطیل رسمی)", 1]]
};

// Accurate Jalali <-> Gregorian math
const div = (a, b) => ~~(a / b);
const mod = (a, b) => a - ~~(a / b) * b;
function jalCal(jy) {
  const br = [-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
  let gy = jy + 621, leapJ = -14, jp = br[0], jm, jump, leap, n, i;
  for (i = 1; i < br.length; i++) {
    jm = br[i]; jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm;
  }
  n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ++;
  let leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150, march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
const isLeap = y => jalCal(y).leap === 0;
const mLen = (y, m) => m <= 6 ? 31 : (m <= 11 ? 30 : (isLeap(y) ? 30 : 29));
const g2d = (gy, gm, gd) => {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
};
function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j += div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  let i = div(mod(j, 1461), 4) * 5 + 308, gd = div(mod(i, 153), 5) + 1, gm = mod(div(i, 153), 12) + 1, gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}
function j2d(jy, jm, jd) { const r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1; }
function d2j(jdn) {
  let gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy), k = jdn - g2d(gy, 3, r.march);
  if (k >= 0) { if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 }; k -= 186; }
  else { jy--; k += 179; if (r.leap === 1) k++; }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}
const toG = (y, m, d) => d2g(j2d(y, m, d));
const toJ = (y, m, d) => d2j(g2d(y, m, d));
const satWDay = (jy, jm, jd) => { const g = toG(jy, jm, jd); return (new Date(g.gy, g.gm - 1, g.gd).getDay() + 1) % 7; };

let state = {
  calType: "jalali",
  lang: "fa",
  isDark: true,
  color: 0,
  firstDay: 0,
  weekends: [6],
  alwaysOnTop: false,
  holidays: {},
  notesByDate: {}
};

const now0 = new Date();
let tod = toJ(now0.getFullYear(), now0.getMonth() + 1, now0.getDate());
let sel = { ...tod };
let vy = tod.jy;
let vm = tod.jm;
let lastCalType = "";

function fa(v) { return state.lang === "en" ? String(v) : String(v).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]); }
function tr(faT, kuT, enT) { return state.lang === "en" ? enT : (state.lang === "ku" ? kuT : faT); }

function syncViewToCal() {
  const ct = state.calType || "jalali";
  const g = toG(sel.jy, sel.jm, sel.jd);
  if (ct === "gregorian") { vy = g.gy; vm = g.gm; }
  else if (ct === "kurdish") { vy = sel.jy + 1321; vm = sel.jm; }
  else { vy = sel.jy; vm = sel.jm; }
}

function getDayEvents(jy, jm, jd) {
  const k = `${jm}-${jd}`;
  const out = [];
  if (FIXED_IR_EV[k]) FIXED_IR_EV[k].forEach(e => out.push(e));
  const yrMap = state.holidays && state.holidays[String(jy)];
  if (yrMap && Array.isArray(yrMap[k])) {
    yrMap[k].forEach(e => { if (!out.some(x => x[0] === e[0])) out.push(e); });
  }
  return out;
}

function render() {
  const now = new Date();
  const jNow = toJ(now.getFullYear(), now.getMonth() + 1, now.getDate());
  if (jNow.jy !== tod.jy || jNow.jm !== tod.jm || jNow.jd !== tod.jd) {
    tod = jNow;
    sel = { ...tod };
    syncViewToCal();
  }

  const card = document.getElementById("mwCard");
  document.documentElement.dir = state.lang === "en" ? "ltr" : "rtl";
  card.classList.toggle("light", !state.isDark);
  document.documentElement.setAttribute("data-ui", state.ui || "ios26");
  document.documentElement.style.setProperty("--w-font", W_FONTS[state.font] || W_FONTS.vazirmatn);
  const op = Math.max(0.55, Math.min(1, (Number(state.widgetOpacity) || 88) / 100));
  card.style.setProperty("--w-op", String(op));
  const acc = ACCENTS[Number(state.color) || 0] || ACCENTS[0];
  card.style.setProperty("--pri", acc);
  card.style.setProperty("--pri-soft", acc + "33");
  document.getElementById("mwPin").classList.toggle("active", !!state.alwaysOnTop);
  document.getElementById("mwToday").textContent = tr("امروز", "ئەمڕۆ", "Today");

  const ct = state.calType || "jalali";
  const isGreg = ct === "gregorian";
  const isKu = ct === "kurdish";
  const fDay = Number(state.firstDay || 0);
  const weekends = Array.isArray(state.weekends) ? state.weekends : [6];
  const wdShorts = state.lang === "en" ? WD_SHORT_EN : ((isKu || state.lang === "ku") ? WD_SHORT_KU : WD_SHORT_FA);

  const wdEl = document.getElementById("mwWeekdays");
  wdEl.innerHTML = "";
  for (let i = 0; i < 7; i++) {
    const wi = (fDay + i) % 7;
    const d = document.createElement("div");
    d.className = "mw-wd" + (weekends.includes(wi) ? " hol" : "");
    d.textContent = wdShorts[wi];
    wdEl.appendChild(d);
  }

  const jyActive = isKu ? (vy - 1321) : vy;
  const len = isGreg ? new Date(vy, vm, 0).getDate() : mLen(jyActive, vm);
  const rawFw = isGreg ? ((new Date(vy, vm - 1, 1).getDay() + 1) % 7) : satWDay(jyActive, vm, 1);
  const offset = (rawFw - fDay + 7) % 7;

  document.getElementById("mwTitle").textContent = isGreg
    ? `${EN_MONTHS[vm - 1]} ${vy}`
    : `${(isKu || state.lang === "ku") ? KU_MONTHS[vm - 1] : FA_MONTHS[vm - 1]} ${fa(vy)}`;

  if (isGreg) {
    const j1 = toJ(vy, vm, 1), j2 = toJ(vy, vm, len);
    document.getElementById("mwSub").textContent = j1.jm === j2.jm ? `${FA_MONTHS[j1.jm - 1]} ${fa(j1.jy)}` : `${FA_MONTHS[j1.jm - 1]} - ${FA_MONTHS[j2.jm - 1]} ${fa(j2.jy)}`;
  } else {
    const g1 = toG(jyActive, vm, 1), g2 = toG(jyActive, vm, len);
    document.getElementById("mwSub").textContent = g1.gm === g2.gm ? `${EN_MONTHS[g1.gm - 1]} ${g1.gy}` : `${EN_MONTHS[g1.gm - 1].slice(0,3)} - ${EN_MONTHS[g2.gm - 1].slice(0,3)} ${g2.gy}`;
  }

  const gridEl = document.getElementById("mwGrid");
  gridEl.innerHTML = "";
  for (let i = 0; i < offset; i++) gridEl.appendChild(document.createElement("div"));

  const gSel = toG(sel.jy, sel.jm, sel.jd);
  for (let d = 1; d <= len; d++) {
    const wi = (rawFw + d - 1) % 7;
    const jObj = isGreg ? toJ(vy, vm, d) : { jy: jyActive, jm: vm, jd: d };
    const gObj = isGreg ? { gy: vy, gm: vm, gd: d } : toG(jyActive, vm, d);
    const evs = getDayEvents(jObj.jy, jObj.jm, jObj.jd);
    const isHol = weekends.includes(wi) || evs.some(e => e[1]);
    const isTod = isGreg
      ? (vy === now.getFullYear() && vm === (now.getMonth() + 1) && d === now.getDate())
      : (jObj.jy === tod.jy && jObj.jm === tod.jm && jObj.jd === tod.jd);
    const isSel = isGreg
      ? (vy === gSel.gy && vm === gSel.gm && d === gSel.gd)
      : (jObj.jy === sel.jy && jObj.jm === sel.jm && jObj.jd === sel.jd);

    const nKey = `${jObj.jy}-${jObj.jm}-${jObj.jd}`;
    const noteArr = (state.notesByDate && Array.isArray(state.notesByDate[nKey])) ? state.notesByDate[nKey] : [];

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mw-day" + (isHol ? " hol" : "") + (isTod ? " tod" : "") + (isSel ? " sel" : "");

    const mainSpan = document.createElement("span");
    mainSpan.className = "mw-d-main";
    mainSpan.textContent = isGreg ? String(d) : fa(d);
    btn.appendChild(mainSpan);

    if (state.showG !== false) {
      const subSpan = document.createElement("span");
      subSpan.className = "mw-d-sub";
      subSpan.textContent = isGreg ? fa(jObj.jd) : String(gObj.gd);
      btn.appendChild(subSpan);
    }

    if (evs.length || noteArr.length) {
      const dots = document.createElement("span");
      dots.className = "mw-dots";
      if (evs.length) {
        const dt = document.createElement("span");
        dt.className = "mw-dot" + (evs.some(e => e[1]) ? " hol" : "");
        dots.appendChild(dt);
      }
      if (noteArr.length) {
        const dt = document.createElement("span");
        dt.className = "mw-dot note";
        dots.appendChild(dt);
      }
      btn.appendChild(dots);
    }

    btn.addEventListener("click", () => {
      sel = { ...jObj };
      render();
    });
    btn.addEventListener("dblclick", () => {
      window.SmartCalMonthWidget.openMainApp(jObj);
    });
    gridEl.appendChild(btn);
  }

  // Update footer for selected day
  const sw = satWDay(sel.jy, sel.jm, sel.jd);
  const sg = toG(sel.jy, sel.jm, sel.jd);
  const wdNames = state.lang === "en" ? WD_EN : ((isKu || state.lang === "ku") ? WD_KU : WD_FA);
  const selPrimary = isGreg
    ? `${wdNames[sw]}, ${sg.gd} ${EN_MONTHS[sg.gm - 1]} ${sg.gy}`
    : `${wdNames[sw]} ${fa(sel.jd)} ${(isKu || state.lang === "ku") ? KU_MONTHS[sel.jm - 1] : FA_MONTHS[sel.jm - 1]} ${fa(isKu ? sel.jy + 1321 : sel.jy)}`;
  const selAlt = isGreg
    ? `${fa(sel.jd)} ${FA_MONTHS[sel.jm - 1]} ${fa(sel.jy)}`
    : `${sg.gd} ${EN_MONTHS[sg.gm - 1].slice(0,3)} ${sg.gy}`;

  document.getElementById("mwSelDate").textContent = selPrimary;
  document.getElementById("mwSelAlt").textContent = selAlt;

  const selEvs = getDayEvents(sel.jy, sel.jm, sel.jd);
  const selNotes = (state.notesByDate && Array.isArray(state.notesByDate[`${sel.jy}-${sel.jm}-${sel.jd}`])) ? state.notesByDate[`${sel.jy}-${sel.jm}-${sel.jd}`] : [];
  const evEl = document.getElementById("mwSelEvents");
  const summaryParts = [];
  if (selEvs.length) summaryParts.push(selEvs.map(e => e[0]).join(" • "));
  if (selNotes.length) summaryParts.push(`📝 ${selNotes[0]}` + (selNotes.length > 1 ? ` (+${fa(selNotes.length - 1)})` : ""));

  if (summaryParts.length) {
    evEl.textContent = summaryParts.join("  |  ");
    evEl.classList.toggle("hol", selEvs.some(e => e[1]));
  } else {
    evEl.textContent = tr("مناسبت یا یادداشتی برای این روز ثبت نشده است", "بۆنە یان تێبینی تۆمار نەکراوە", "No events or notes for this day");
    evEl.classList.remove("hol");
  }
}

function applyIncomingState(st) {
  if (!st) return;
  const ctChanged = lastCalType && lastCalType !== st.calType;
  state = { ...state, ...st };
  if (!lastCalType || ctChanged) {
    lastCalType = state.calType;
    syncViewToCal();
  }
  render();
}

document.getElementById("mwPrev").addEventListener("click", () => {
  vm--; if (vm < 1) { vm = 12; vy--; } render();
});
document.getElementById("mwNext").addEventListener("click", () => {
  vm++; if (vm > 12) { vm = 1; vy++; } render();
});
document.getElementById("mwToday").addEventListener("click", () => {
  const n = new Date();
  tod = toJ(n.getFullYear(), n.getMonth() + 1, n.getDate());
  sel = { ...tod };
  syncViewToCal();
  render();
});
document.getElementById("mwPin").addEventListener("click", async () => {
  const pinned = await window.SmartCalMonthWidget.toggleAlwaysOnTop();
  state.alwaysOnTop = !!pinned;
  document.getElementById("mwPin").classList.toggle("active", state.alwaysOnTop);
});
document.getElementById("mwOpen").addEventListener("click", () => window.SmartCalMonthWidget.openMainApp(sel));
document.getElementById("mwFooter").addEventListener("click", () => window.SmartCalMonthWidget.openMainApp(sel));
document.getElementById("mwHide").addEventListener("click", () => window.SmartCalMonthWidget.hideWidget());

window.SmartCalMonthWidget.onStateUpdate(applyIncomingState);
window.SmartCalMonthWidget.getInitialState().then(applyIncomingState);
