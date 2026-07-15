require('dotenv').config();
const { app, BrowserWindow, screen, ipcMain } = require('electron');
const path = require('path');

const pexels = require('./src/server/pexels');
const spotifyAuth = require('./src/server/spotifyAuth');
const tasksStore = require('./src/server/tasksStore');
const settingsStore = require('./src/server/settingsStore');

function pickSecondaryDisplay() {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const secondary = displays.find((d) => d.id !== primary.id);
  return secondary || primary;
}

function createWindow() {
  const target = pickSecondaryDisplay();

  const win = new BrowserWindow({
    x: target.bounds.x,
    y: target.bounds.y,
    width: target.bounds.width,
    height: target.bounds.height,
    fullscreen: true,
    frame: false,
    autoHideMenuBar: true,
    backgroundColor: '#0a0a0a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));

  return win;
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// --- IPC: fotos de fondos ---
ipcMain.handle('pexels:get-photos', async (_event, { packId, queries } = {}) => {
  return pexels.getPhotos(packId, queries);
});

// --- IPC: Spotify ---
ipcMain.handle('spotify:is-authorized', () => {
  return spotifyAuth.isAuthorized();
});

ipcMain.handle('spotify:authorize', async () => {
  return spotifyAuth.authorize();
});

ipcMain.handle('spotify:get-now-playing', async () => {
  return spotifyAuth.getNowPlaying();
});

ipcMain.handle('spotify:play', () => spotifyAuth.play());
ipcMain.handle('spotify:pause', () => spotifyAuth.pause());
ipcMain.handle('spotify:next', () => spotifyAuth.next());
ipcMain.handle('spotify:previous', () => spotifyAuth.previous());
ipcMain.handle('spotify:set-volume', (_event, percent) => spotifyAuth.setVolume(percent));

// --- IPC: tareas ---
ipcMain.handle('tasks:get', () => tasksStore.getAll());
ipcMain.handle('tasks:add', (_event, task) => tasksStore.add(task));
ipcMain.handle('tasks:toggle', (_event, id) => tasksStore.toggle(id));
ipcMain.handle('tasks:delete', (_event, id) => tasksStore.remove(id));

// --- IPC: ajustes ---
ipcMain.handle('settings:get', () => settingsStore.getAll());
ipcMain.handle('settings:update', (_event, partial) => settingsStore.update(partial));
