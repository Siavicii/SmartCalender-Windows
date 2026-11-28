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

const card = document.getElementById("wCard");
const dot = document.getElementById("wAccentDot");
const clockEl = document.getElementById("wClock");
const primaryEl = document.getElementById("wPrimaryDate");
const secondaryEl = document.getElementById("wSecondaryDate");
const ratesEl = document.getElementById("wRates");
const taskCountEl = document.getElementById("wTaskCount");
const taskTextEl = document.getElementById("wTaskText");
const btnPin = document.getElementById("btnPin");
const btnOpen = document.getElementById("btnOpen");
const btnHide = document.getElementById("btnHide");
const taskStrip = document.getElementById("wTaskStrip");

let currentLang = "fa";

function toFa(v) {
  return currentLang === "en" ? String(v) : String(v).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
}

function escHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
}

function updateClock() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  clockEl.textContent = toFa(`${hh}:${mm}`);
}

function renderState(st) {
  if (!st) return;
  currentLang = st.lang || "fa";
  document.documentElement.dir = currentLang === "en" ? "ltr" : "rtl";
  card.classList.toggle("light", !st.isDark);
  document.documentElement.setAttribute("data-ui", st.ui || "ios26");
  document.documentElement.style.setProperty("--w-font", W_FONTS[st.font] || W_FONTS.vazirmatn);
  const op = Math.max(0.55, Math.min(1, (Number(st.widgetOpacity) || 88) / 100));
  card.style.setProperty("--w-op", String(op));

  const acc = ACCENTS[Number(st.color) || 0] || ACCENTS[0];
  dot.style.background = acc;
  taskCountEl.style.background = acc;
  btnPin.classList.toggle("active", !!st.alwaysOnTop);

  if (st.today) {
    primaryEl.textContent = st.today.primaryTitle || "";
    secondaryEl.textContent = st.today.secondaryLine || "";
  }

  const rates = Array.isArray(st.rates) ? st.rates : [];
  if (rates.length) {
    ratesEl.innerHTML = rates.slice(0, 4).map(r => {
      const chg = String(r.c || "0%");
      const cls = chg.startsWith("-") ? "dn" : (chg !== "0%" && chg !== "0" ? "up" : "");
      return `<div class="w-rate-item">
        <div class="w-rate-name">${escHtml(r.n)}</div>
        <div class="w-rate-val"><span>${escHtml(r.p)}</span><span class="w-rate-chg ${cls}">${escHtml(chg)}</span></div>
      </div>`;
    }).join("");
  } else {
    ratesEl.innerHTML = `<div class="w-rate-empty">${currentLang === "en" ? "Open Smart Cal to sync live rates" : "برای نمایش نرخ لحظه‌ای، Smart Cal را باز کنید"}</div>`;
  }

  const cnt = Number(st.taskCount) || 0;
  taskCountEl.textContent = toFa(cnt);
  if (st.firstTask) {
    taskTextEl.textContent = st.firstTask;
  } else if (cnt > 0) {
    taskTextEl.textContent = currentLang === "en" ? `${cnt} open tasks today` : `${toFa(cnt)} کار باز برای امروز`;
  } else {
    taskTextEl.textContent = currentLang === "en" ? "No open tasks for today" : "بدون یادداشت باز برای امروز";
  }

  updateClock();
}

btnOpen.addEventListener("click", () => window.SmartCalWidget.openMainApp());
taskStrip.addEventListener("click", () => window.SmartCalWidget.openMainApp());
btnHide.addEventListener("click", () => window.SmartCalWidget.hideWidget());
btnPin.addEventListener("click", async () => {
  const pinned = await window.SmartCalWidget.toggleAlwaysOnTop();
  btnPin.classList.toggle("active", !!pinned);
});

window.SmartCalWidget.onStateUpdate(renderState);
window.SmartCalWidget.getInitialState().then(renderState);

updateClock();
setInterval(updateClock, 15000);
