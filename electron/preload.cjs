const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('cartoonFootballDesktop', {
  platform: process.platform,
  isStudio: process.argv.includes('--studio'),
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
});
