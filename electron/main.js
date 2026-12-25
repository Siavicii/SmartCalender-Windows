const path = require("path");
const fs = require("fs");
const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  dialog,
  shell,
  nativeImage,
  nativeTheme,
  Notification,
  globalShortcut,
  screen,
  powerMonitor
} = require("electron");

const { getTodaySummary } = require("./jalali");
const { createDayTrayPngBuffer } = require("./trayIcon");
const { loadPrefs, savePrefs } = require("./store");

let mainWindow = null;
let widgetWindow = null;
let monthWidgetWindow = null;
let tray = null;
let prefs = null;
let holidaysCache = {};
let isQuitting = false;
let midnightTimer = null;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

app.setAppUserModelId("com.smartcal.windows");

function resolveAsset(...parts) {
  return path.join(__dirname, "..", ...parts);
}

function loadBundledHolidays() {
  try {
    const p = resolveAsset("www", "holidays.json");
    if (fs.existsSync(p)) {
      holidaysCache = JSON.parse(fs.readFileSync(p, "utf-8"));
    }
  } catch (e) {}
}

function getEffectiveDark() {
  const u = prefs.ui || "ios26";
  if (u === "cyber" || u === "amoled" || u === "yalda") return true;
  if (prefs.theme === "dark") return true;
  if (prefs.theme === "light") return false;
  return nativeTheme.shouldUseDarkColors;
}

function buildWidgetState() {
  const today = getTodaySummary(prefs.calType, prefs.lang);
  return {
    today,
    calType: prefs.calType,
    lang: prefs.lang,
    isDark: getEffectiveDark(),
    ui: prefs.ui || "ios26",
    font: prefs.font || "vazirmatn",
    fontScale: Number(prefs.fontScale) || 100,
    widgetOpacity: Number(prefs.widgetOpacity) || 88,
    color: prefs.color || 0,
    alwaysOnTop: !!prefs.widgetAlwaysOnTop,
    rates: (prefs.lastWidgetData && prefs.lastWidgetData.rates) || [],
    taskCount: (prefs.lastWidgetData && prefs.lastWidgetData.taskCount) || 0,
    firstTask: (prefs.lastWidgetData && prefs.lastWidgetData.firstTask) || ""
  };
}

function buildMonthWidgetState() {
  return {
    calType: prefs.calType || "jalali",
    lang: prefs.lang || "fa",
    isDark: getEffectiveDark(),
    ui: prefs.ui || "ios26",
    font: prefs.font || "vazirmatn",
    fontScale: Number(prefs.fontScale) || 100,
    widgetOpacity: Number(prefs.widgetOpacity) || 88,
    showG: prefs.showG !== false,
    color: prefs.color || 0,
    firstDay: Number(prefs.firstDay) || 0,
    weekends: Array.isArray(prefs.weekends) ? prefs.weekends : [6],
    alwaysOnTop: !!prefs.monthWidgetAlwaysOnTop,
    holidays: holidaysCache || {},
    notesByDate: prefs.notesByDate || {}
  };
}

function pushStateToWidgets() {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.webContents.send("sc:widget-state", buildWidgetState());
  }
  if (monthWidgetWindow && !monthWidgetWindow.isDestroyed()) {
    monthWidgetWindow.webContents.send("sc:mwidget-state", buildMonthWidgetState());
  }
}

function updateDynamicTray() {
  if (!tray) return;
  try {
    const today = getTodaySummary(prefs.calType, prefs.lang);
    const pngBuf = createDayTrayPngBuffer(today.dayNumber, today.usePersianDigits, prefs.color || 0, !getEffectiveDark());
    tray.setImage(nativeImage.createFromBuffer(pngBuf));
    tray.setToolTip(today.tooltip);
    rebuildTrayMenu();
  } catch (e) {
    console.warn("Tray update error:", e);
  }
}

function rebuildTrayMenu() {
  if (!tray) return;
  const today = getTodaySummary(prefs.calType, prefs.lang);
  const menu = Menu.buildFromTemplate([
    { label: `📅 ${today.primaryTitle}`, enabled: false },
    { type: "separator" },
    {
      label: "باز کردن Smart Cal  (Ctrl+Alt+S)",
      click: () => showMainWindow()
    },
    {
      label: "🎨 استودیو طراحی، تم و فونت",
      click: () => {
        showMainWindow();
        setTimeout(() => {
          if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("sc:open-design");
        }, 160);
      }
    },
    { type: "separator" },
    {
      label: "🗓️ ویجت تقویم ماهانه روی دسکتاپ",
      type: "checkbox",
      checked: !!prefs.monthWidgetVisible,
      click: (item) => setMonthWidgetVisible(item.checked)
    },
    {
      label: "📌 سنجاق ویجت تقویم روی همه پنجره‌ها",
      type: "checkbox",
      checked: !!prefs.monthWidgetAlwaysOnTop,
      click: (item) => setMonthWidgetAlwaysOnTop(item.checked)
    },
    {
      label: "💹 ویجت بازار و کارهای امروز روی دسکتاپ",
      type: "checkbox",
      checked: !!prefs.widgetVisible,
      click: (item) => setWidgetVisible(item.checked)
    },
    {
      label: "📌 سنجاق ویجت بازار روی همه پنجره‌ها",
      type: "checkbox",
      checked: !!prefs.widgetAlwaysOnTop,
      click: (item) => setWidgetAlwaysOnTop(item.checked)
    },
    { type: "separator" },
    {
      label: "🚀 اجرای خودکار با روشن شدن ویندوز",
      type: "checkbox",
      checked: !!prefs.autoStart,
      click: (item) => setAutoStart(item.checked)
    },
    {
      label: "🔄 به‌روزرسانی تاریخ و ویجت‌ها",
      click: () => {
        updateDynamicTray();
        pushStateToWidgets();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("sc:midnight-tick");
        }
      }
    },
    {
      label: "خروج کامل از Smart Cal",
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
}

function showMainWindow(jumpDate = null) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (jumpDate && mainWindow && !mainWindow.isDestroyed()) {
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("sc:jump-date", jumpDate);
      }
    }, 120);
  }
}

function toggleMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isVisible() && mainWindow.isFocused()) {
    mainWindow.hide();
  } else {
    showMainWindow();
  }
}

function toggleAllWidgets() {
  const anyVisible = !!prefs.widgetVisible || !!prefs.monthWidgetVisible;
  setWidgetVisible(!anyVisible);
  setMonthWidgetVisible(!anyVisible);
}

function createMainWindow() {
  const b = prefs.mainBounds || { width: 470, height: 780 };
  mainWindow = new BrowserWindow({
    width: Math.max(400, b.width || 470),
    height: Math.max(620, b.height || 780),
    x: typeof b.x === "number" ? b.x : undefined,
    y: typeof b.y === "number" ? b.y : undefined,
    minWidth: 390,
    minHeight: 580,
    title: "Smart Cal — تقویم هوشمند جامع",
    icon: resolveAsset("build", "icon.png"),
    backgroundColor: getEffectiveDark() ? "#0C0F14" : "#F4F6FA",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(resolveAsset("www", "index.html"));
  mainWindow.once("ready-to-show", () => mainWindow.show());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (ev, url) => {
    if (/^https?:\/\//i.test(url)) {
      ev.preventDefault();
      if (/^https:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  const persistBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
    prefs.mainBounds = mainWindow.getBounds();
    savePrefs(prefs);
  };
  mainWindow.on("resize", persistBounds);
  mainWindow.on("move", persistBounds);

  mainWindow.on("close", (ev) => {
    if (!isQuitting) {
      ev.preventDefault();
      mainWindow.hide();
    }
  });
}

function clampPos(savedPos, W, H, defX, defY) {
  const wa = screen.getPrimaryDisplay().workArea;
  if (savedPos && typeof savedPos.x === "number" && typeof savedPos.y === "number") {
    return {
      x: Math.min(Math.max(wa.x, savedPos.x), wa.x + wa.width - W),
      y: Math.min(Math.max(wa.y, savedPos.y), wa.y + wa.height - H)
    };
  }
  return { x: defX, y: defY };
}

function createWidgetWindow() {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.showInactive();
    pushStateToWidgets();
    return;
  }
  const wa = screen.getPrimaryDisplay().workArea;
  const W = 330, H = 278;
  const pos = clampPos(prefs.widgetPos, W, H, wa.x + wa.width - W - 20, wa.y + 20);
  widgetWindow = new BrowserWindow({
    width: W,
    height: H,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: true,
    alwaysOnTop: !!prefs.widgetAlwaysOnTop,
    icon: resolveAsset("build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "widget-preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  widgetWindow.loadFile(resolveAsset("widget", "widget.html"));
  widgetWindow.webContents.once("did-finish-load", () => pushStateToWidgets());
  widgetWindow.on("moved", () => {
    if (!widgetWindow || widgetWindow.isDestroyed()) return;
    const [x, y] = widgetWindow.getPosition();
    prefs.widgetPos = { x, y };
    savePrefs(prefs);
  });
  widgetWindow.on("closed", () => { widgetWindow = null; });
}

function createMonthWidgetWindow() {
  if (monthWidgetWindow && !monthWidgetWindow.isDestroyed()) {
    monthWidgetWindow.showInactive();
    pushStateToWidgets();
    return;
  }
  const wa = screen.getPrimaryDisplay().workArea;
  const W = 368, H = 416;
  // Place neatly underneath or beside the compact Market widget by default
  const defaultY = (wa.height >= 740) ? (wa.y + 310) : (wa.y + 20);
  const defaultX = (wa.height >= 740) ? (wa.x + wa.width - W - 20) : (wa.x + wa.width - W - 365);
  const pos = clampPos(prefs.monthWidgetPos, W, H, Math.max(wa.x + 12, defaultX), defaultY);

  monthWidgetWindow = new BrowserWindow({
    width: W,
    height: H,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: true,
    alwaysOnTop: !!prefs.monthWidgetAlwaysOnTop,
    icon: resolveAsset("build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "month-widget-preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  monthWidgetWindow.loadFile(resolveAsset("widget-month", "month.html"));
  monthWidgetWindow.webContents.once("did-finish-load", () => pushStateToWidgets());
  monthWidgetWindow.on("moved", () => {
    if (!monthWidgetWindow || monthWidgetWindow.isDestroyed()) return;
    const [x, y] = monthWidgetWindow.getPosition();
    prefs.monthWidgetPos = { x, y };
    savePrefs(prefs);
  });
  monthWidgetWindow.on("closed", () => { monthWidgetWindow = null; });
}

function setWidgetVisible(visible) {
  prefs.widgetVisible = !!visible;
  savePrefs(prefs);
  if (prefs.widgetVisible) createWidgetWindow();
  else if (widgetWindow && !widgetWindow.isDestroyed()) widgetWindow.close();
  rebuildTrayMenu();
}

function setWidgetAlwaysOnTop(val) {
  prefs.widgetAlwaysOnTop = !!val;
  savePrefs(prefs);
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.setAlwaysOnTop(prefs.widgetAlwaysOnTop, prefs.widgetAlwaysOnTop ? "floating" : "normal");
  }
  pushStateToWidgets();
  rebuildTrayMenu();
}

function setMonthWidgetVisible(visible) {
  prefs.monthWidgetVisible = !!visible;
  savePrefs(prefs);
  if (prefs.monthWidgetVisible) createMonthWidgetWindow();
  else if (monthWidgetWindow && !monthWidgetWindow.isDestroyed()) monthWidgetWindow.close();
  rebuildTrayMenu();
}

function setMonthWidgetAlwaysOnTop(val) {
  prefs.monthWidgetAlwaysOnTop = !!val;
  savePrefs(prefs);
  if (monthWidgetWindow && !monthWidgetWindow.isDestroyed()) {
    monthWidgetWindow.setAlwaysOnTop(prefs.monthWidgetAlwaysOnTop, prefs.monthWidgetAlwaysOnTop ? "floating" : "normal");
  }
  pushStateToWidgets();
  rebuildTrayMenu();
}

function setAutoStart(enabled) {
  prefs.autoStart = !!enabled;
  savePrefs(prefs);
  try {
    if (app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: prefs.autoStart, args: ["--hidden"] });
    }
  } catch (e) {}
  rebuildTrayMenu();
}

function scheduleExactMidnightUpdate() {
  clearTimeout(midnightTimer);
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5, 0);
  const delay = Math.max(5000, next.getTime() - now.getTime());
  midnightTimer = setTimeout(() => {
    updateDynamicTray();
    pushStateToWidgets();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("sc:midnight-tick");
    }
    scheduleExactMidnightUpdate();
  }, delay);
}


// [fetch-allowlist:start]
// The renderer may only ask the main process to fetch known data hosts
// (plus the user's own Cloudflare Worker). Anything else is refused, so a
// renderer compromise cannot turn this into a general SSRF proxy.
const ALLOWED_FETCH_HOSTS = new Set([
  "api.open-meteo.com", "geocoding-api.open-meteo.com", "air-quality-api.open-meteo.com",
  "api.waqi.info", "call4.tgju.org", "call5.tgju.org", "www.tgju.org",
  "cdn.jsdelivr.net", "raw.githubusercontent.com", "siavicii.github.io",
  "open.er-api.com", "api.gold-api.com", "api.nobitex.ir", "api.wallex.ir",
  "api.tetherland.com", "api.bigdatacloud.net", "date.nager.at", "ipwho.is",
  "ipapi.co", "nominatim.openstreetmap.org", "generativelanguage.googleapis.com",
  "www.googleapis.com", "www.isna.ir", "www.mehrnews.com", "www.irna.ir",
  "www.eghtesadnews.com", "www.zoomit.ir", "digiato.com", "www.varzesh3.com",
  "feeds.bbci.co.uk", "feeds.npr.org", "www.theverge.com", "api.airvisual.com",
  "airnow.tehran.ir", "data.sensor.community"
]);
function isAllowedFetchUrl(raw) {
  try {
    const u = new URL(String(raw || ""));
    if (u.protocol !== "https:") return false;
    return ALLOWED_FETCH_HOSTS.has(u.hostname) || u.hostname.endsWith(".workers.dev");
  } catch (e) { return false; }
}
// [fetch-allowlist:end]

// IPC HANDLERS
ipcMain.on("sc:is-dark-sync", (ev) => { ev.returnValue = nativeTheme.shouldUseDarkColors; });

ipcMain.handle("sc:fetch-url", async (_ev, { url, timeoutMs = 10000 }) => {
  if (!isAllowedFetchUrl(url)) return null;
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), Math.min(Number(timeoutMs) || 10000, 18000));
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) SmartCal/75.7", "Accept": "application/json, text/plain, */*" },
      signal: controller.signal
    });
    clearTimeout(tid);
    if (!res.ok) return null;
    return await res.text();
  } catch (e) {
    clearTimeout(tid);
    return null;
  }
});

ipcMain.handle("sc:save-file", async (_ev, { filename, content }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    defaultPath: filename || "SmartCal-Backup.json",
    filters: [{ name: "JSON / Calendar Files", extensions: ["json", "ics", "txt"] }, { name: "All Files", extensions: ["*"] }]
  });
  if (res.canceled || !res.filePath) return { saved: false };
  fs.writeFileSync(res.filePath, String(content || ""), "utf-8");
  return { saved: true, path: res.filePath };
});

ipcMain.handle("sc:open-file", async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    properties: ["openFile"],
    filters: [{ name: "Smart Cal Backup (.json)", extensions: ["json"] }, { name: "All Files", extensions: ["*"] }]
  });
  if (res.canceled || !res.filePaths || !res.filePaths[0]) return { canceled: true };
  return { canceled: false, text: fs.readFileSync(res.filePaths[0], "utf-8") };
});

ipcMain.handle("sc:notify", (_ev, { title, body }) => {
  try {
    const n = new Notification({ title: String(title || "Smart Cal"), body: String(body || ""), icon: resolveAsset("build", "icon.png") });
    n.on("click", () => showMainWindow());
    n.show();
    return true;
  } catch (e) { return false; }
});

ipcMain.handle("sc:open-external", (_ev, { url }) => {
  if (/^https:\/\//i.test(String(url || ""))) shell.openExternal(String(url));
});

ipcMain.handle("sc:sync-prefs", (_ev, incoming) => {
  if (incoming && typeof incoming === "object") {
    if (incoming.calType) prefs.calType = incoming.calType;
    if (incoming.lang) prefs.lang = incoming.lang;
    if (incoming.theme) prefs.theme = incoming.theme;
    if (incoming.ui) prefs.ui = incoming.ui;
    if (incoming.font) prefs.font = incoming.font;
    if (typeof incoming.fontScale === "number") prefs.fontScale = incoming.fontScale;
    if (typeof incoming.showG === "boolean") prefs.showG = incoming.showG;
    if (typeof incoming.color === "number") prefs.color = incoming.color;
    if (typeof incoming.firstDay === "number") prefs.firstDay = incoming.firstDay;
    if (Array.isArray(incoming.weekends)) prefs.weekends = incoming.weekends;
    savePrefs(prefs);
    updateDynamicTray();
    pushStateToWidgets();
  }
  return true;
});

ipcMain.handle("sc:sync-notes-map", (_ev, notesMap) => {
  if (notesMap && typeof notesMap === "object") {
    prefs.notesByDate = notesMap;
    savePrefs(prefs);
    pushStateToWidgets();
  }
  return true;
});

ipcMain.handle("sc:sync-widget-data", (_ev, data) => {
  if (data && typeof data === "object") {
    prefs.lastWidgetData = {
      rates: Array.isArray(data.rates) ? data.rates.slice(0, 4) : [],
      taskCount: Number(data.taskCount) || 0,
      firstTask: String(data.firstTask || "")
    };
    if (data.calType) prefs.calType = data.calType;
    if (data.lang) prefs.lang = data.lang;
    if (data.theme) prefs.theme = data.theme;
    if (typeof data.color === "number") prefs.color = data.color;
    savePrefs(prefs);
    pushStateToWidgets();
  }
  return true;
});

ipcMain.handle("sc:desktop-settings-get", () => ({
  widgetVisible: !!prefs.widgetVisible,
  widgetAlwaysOnTop: !!prefs.widgetAlwaysOnTop,
  monthWidgetVisible: !!prefs.monthWidgetVisible,
  monthWidgetAlwaysOnTop: !!prefs.monthWidgetAlwaysOnTop,
  widgetOpacity: Number(prefs.widgetOpacity) || 88,
  autoStart: !!prefs.autoStart
}));

ipcMain.handle("sc:desktop-settings-set", (_ev, patch) => {
  if (patch && typeof patch === "object") {
    if (typeof patch.widgetVisible === "boolean") setWidgetVisible(patch.widgetVisible);
    if (typeof patch.widgetAlwaysOnTop === "boolean") setWidgetAlwaysOnTop(patch.widgetAlwaysOnTop);
    if (typeof patch.monthWidgetVisible === "boolean") setMonthWidgetVisible(patch.monthWidgetVisible);
    if (typeof patch.monthWidgetAlwaysOnTop === "boolean") setMonthWidgetAlwaysOnTop(patch.monthWidgetAlwaysOnTop);
    if (typeof patch.widgetOpacity === "number") {
      prefs.widgetOpacity = Math.max(55, Math.min(100, Math.round(patch.widgetOpacity)));
      savePrefs(prefs);
      pushStateToWidgets();
    }
    if (typeof patch.autoStart === "boolean") setAutoStart(patch.autoStart);
  }
  return {
    widgetVisible: !!prefs.widgetVisible,
    widgetAlwaysOnTop: !!prefs.widgetAlwaysOnTop,
    monthWidgetVisible: !!prefs.monthWidgetVisible,
    monthWidgetAlwaysOnTop: !!prefs.monthWidgetAlwaysOnTop,
    widgetOpacity: Number(prefs.widgetOpacity) || 88,
    autoStart: !!prefs.autoStart
  };
});

// Market Widget IPC
ipcMain.handle("sc:widget-get-state", () => buildWidgetState());
ipcMain.handle("sc:widget-open-main", () => showMainWindow());
ipcMain.handle("sc:widget-toggle-top", () => { setWidgetAlwaysOnTop(!prefs.widgetAlwaysOnTop); return prefs.widgetAlwaysOnTop; });
ipcMain.handle("sc:widget-hide", () => setWidgetVisible(false));
ipcMain.handle("sc:widget-refresh", () => {
  updateDynamicTray();
  pushStateToWidgets();
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("sc:midnight-tick");
});

// Monthly Calendar Widget IPC
ipcMain.handle("sc:mwidget-get-state", () => buildMonthWidgetState());
ipcMain.handle("sc:mwidget-open-main", (_ev, jDate) => showMainWindow(jDate));
ipcMain.handle("sc:mwidget-toggle-top", () => { setMonthWidgetAlwaysOnTop(!prefs.monthWidgetAlwaysOnTop); return prefs.monthWidgetAlwaysOnTop; });
ipcMain.handle("sc:mwidget-hide", () => setMonthWidgetVisible(false));

// APP LIFECYCLE
app.on("second-instance", () => showMainWindow());

app.whenReady().then(() => {
  prefs = loadPrefs();
  loadBundledHolidays();
  const startHidden = process.argv.includes("--hidden");

  const today = getTodaySummary(prefs.calType, prefs.lang);
  const initPng = createDayTrayPngBuffer(today.dayNumber, today.usePersianDigits, prefs.color || 0, !getEffectiveDark());
  tray = new Tray(nativeImage.createFromBuffer(initPng));
  tray.setToolTip(today.tooltip);
  tray.on("click", () => toggleMainWindow());
  rebuildTrayMenu();

  createMainWindow();
  if (startHidden && mainWindow) {
    mainWindow.once("ready-to-show", () => mainWindow.hide());
  }

  if (prefs.widgetVisible) createWidgetWindow();
  if (prefs.monthWidgetVisible) createMonthWidgetWindow();

  try { globalShortcut.register("CommandOrControl+Alt+S", () => toggleMainWindow()); } catch (e) {}
  try { globalShortcut.register("CommandOrControl+Alt+W", () => toggleAllWidgets()); } catch (e) {}

  nativeTheme.on("updated", () => {
    const isDark = nativeTheme.shouldUseDarkColors;
    updateDynamicTray();
    pushStateToWidgets();
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("sc:system-theme", isDark);
  });

  powerMonitor.on("resume", () => {
    updateDynamicTray();
    pushStateToWidgets();
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("sc:midnight-tick");
    scheduleExactMidnightUpdate();
  });

  scheduleExactMidnightUpdate();
});

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  clearTimeout(midnightTimer);
});

app.on("window-all-closed", () => {
  if (isQuitting) app.quit();
});
