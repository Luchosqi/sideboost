const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getPhotos: (pack) => ipcRenderer.invoke('pexels:get-photos', pack),

  spotifyIsAuthorized: () => ipcRenderer.invoke('spotify:is-authorized'),
  spotifyAuthorize: () => ipcRenderer.invoke('spotify:authorize'),
  spotifyGetNowPlaying: () => ipcRenderer.invoke('spotify:get-now-playing'),
  spotifyPlay: () => ipcRenderer.invoke('spotify:play'),
  spotifyPause: () => ipcRenderer.invoke('spotify:pause'),
  spotifyNext: () => ipcRenderer.invoke('spotify:next'),
  spotifyPrevious: () => ipcRenderer.invoke('spotify:previous'),
  spotifySetVolume: (percent) => ipcRenderer.invoke('spotify:set-volume', percent),

  tasksGet: () => ipcRenderer.invoke('tasks:get'),
  tasksAdd: (task) => ipcRenderer.invoke('tasks:add', task),
  tasksToggle: (id) => ipcRenderer.invoke('tasks:toggle', id),
  tasksDelete: (id) => ipcRenderer.invoke('tasks:delete', id),

  settingsGet: () => ipcRenderer.invoke('settings:get'),
  settingsUpdate: (partial) => ipcRenderer.invoke('settings:update', partial),
});
