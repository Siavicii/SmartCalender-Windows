const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("SmartCalDesktop", {
  platform: "windows",
  version: "75.7",
  fetchUrlAsync: (url, timeoutMs) => ipcRenderer.invoke("sc:fetch-url", { url, timeoutMs }),
  saveTextFile: (filename, mime, content) => ipcRenderer.invoke("sc:save-file", { filename, mime, content }),
  pickTextFile: (mime) => ipcRenderer.invoke("sc:open-file", { mime }),
  showNotification: (title, body) => ipcRenderer.invoke("sc:notify", { title, body }),
  openExternalUrl: (url) => ipcRenderer.invoke("sc:open-external", { url }),
  syncPrefs: (prefs) => ipcRenderer.invoke("sc:sync-prefs", prefs),
  syncWidgetData: (data) => ipcRenderer.invoke("sc:sync-widget-data", data),
  syncNotesMap: (notesMap) => ipcRenderer.invoke("sc:sync-notes-map", notesMap),
  getDesktopSettings: () => ipcRenderer.invoke("sc:desktop-settings-get"),
  updateDesktopSettings: (patch) => ipcRenderer.invoke("sc:desktop-settings-set", patch),
  isSystemDarkMode: () => ipcRenderer.sendSync("sc:is-dark-sync"),
  onSystemThemeChanged: (cb) => ipcRenderer.on("sc:system-theme", (_e, isDark) => cb(isDark)),
  onMidnightRefresh: (cb) => ipcRenderer.on("sc:midnight-tick", () => cb()),
  onJumpToDate: (cb) => ipcRenderer.on("sc:jump-date", (_e, jDate) => cb(jDate)),
  onOpenDesignStudio: (cb) => ipcRenderer.on("sc:open-design", () => cb())
});
