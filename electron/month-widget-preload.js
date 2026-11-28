const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("SmartCalMonthWidget", {
  getInitialState: () => ipcRenderer.invoke("sc:mwidget-get-state"),
  openMainApp: (jDate) => ipcRenderer.invoke("sc:mwidget-open-main", jDate || null),
  toggleAlwaysOnTop: () => ipcRenderer.invoke("sc:mwidget-toggle-top"),
  hideWidget: () => ipcRenderer.invoke("sc:mwidget-hide"),
  onStateUpdate: (cb) => ipcRenderer.on("sc:mwidget-state", (_e, state) => cb(state))
});
