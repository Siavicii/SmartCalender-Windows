const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("SmartCalWidget", {
  getInitialState: () => ipcRenderer.invoke("sc:widget-get-state"),
  openMainApp: () => ipcRenderer.invoke("sc:widget-open-main"),
  toggleAlwaysOnTop: () => ipcRenderer.invoke("sc:widget-toggle-top"),
  hideWidget: () => ipcRenderer.invoke("sc:widget-hide"),
  requestRefresh: () => ipcRenderer.invoke("sc:widget-refresh"),
  onStateUpdate: (cb) => ipcRenderer.on("sc:widget-state", (_e, state) => cb(state))
});
