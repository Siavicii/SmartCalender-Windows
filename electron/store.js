const fs = require("fs");
const path = require("path");
const { app } = require("electron");

const DEFAULTS = {
  mainBounds: { width: 470, height: 780 },
  widgetVisible: true,
  widgetAlwaysOnTop: false,
  widgetPos: null,
  monthWidgetVisible: true,
  monthWidgetAlwaysOnTop: false,
  monthWidgetPos: null,
  autoStart: false,
  calType: "jalali",
  lang: "fa",
  theme: "auto",
  ui: "ios26",
  font: "vazirmatn",
  fontScale: 100,
  widgetOpacity: 88,
  showG: true,
  color: 0,
  firstDay: 0,
  weekends: [6],
  notesByDate: {},
  lastWidgetData: {
    rates: [],
    taskCount: 0,
    firstTask: ""
  }
};

function getStorePath() {
  return path.join(app.getPath("userData"), "smartcal-desktop-prefs.json");
}

function loadPrefs() {
  try {
    const p = getStorePath();
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, "utf-8"));
      return { ...DEFAULTS, ...parsed };
    }
  } catch (e) {}
  return { ...DEFAULTS };
}

function savePrefs(prefs) {
  try {
    const p = getStorePath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(prefs, null, 2), "utf-8");
  } catch (e) {}
}

module.exports = { loadPrefs, savePrefs };
