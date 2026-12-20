const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

const isStudioMode = process.argv.includes('--studio');
const DEV_PORT = process.env.PORT || 3000;
const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    title: isStudioMode
      ? 'CARTOON FOOTBALL STUDIO — Live Ops & Management'
      : 'CARTOON FOOTBALL — Pro Pitch 3D',
    backgroundColor: '#030820',
    autoHideMenuBar: !isStudioMode,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const targetQuery = isStudioMode ? '?admin=1' : '';
  if (isDev) {
    void mainWindow.loadURL(`http://localhost:${DEV_PORT}/${targetQuery}`);
  } else {
    const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
    void mainWindow.loadFile(indexPath, isStudioMode ? { query: { admin: '1' } } : undefined);
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (!isStudioMode) {
    Menu.setApplicationMenu(null);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
