const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("nexusChatGPT", {
  connect: () => ipcRenderer.invoke("nexus:chatgpt:connect"),
  status: () => ipcRenderer.invoke("nexus:chatgpt:status"),
  generate: input => ipcRenderer.invoke("nexus:chatgpt:generate", input),
  cancel: requestId => ipcRenderer.invoke("nexus:chatgpt:cancel", requestId),
  disconnect: () => ipcRenderer.invoke("nexus:chatgpt:disconnect"),
  openUsage: () => ipcRenderer.invoke("nexus:chatgpt:open-usage")
});
