const { app, BrowserWindow, ipcMain, dialog, clipboard, nativeImage, shell, systemPreferences } = require('electron');
const fs = require('fs'), path = require('path');

const cfgFile = () => path.join(app.getPath('userData'), 'config.json');
const loadCfg = () => { try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); } catch { return {}; } };
const saveCfg = c => fs.writeFileSync(cfgFile(), JSON.stringify(c));
let win;

app.whenReady().then(async () => {
  if (process.platform === 'darwin') await systemPreferences.askForMediaAccess('camera');
  win = new BrowserWindow({
    width: 1000, height: 700, minWidth: 640, minHeight: 460,
    backgroundColor: '#141416', title: '透かしカメラ',
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  win.setMenuBarVisibility(false);
  setTop(true);
  win.loadFile('index.html');
});
app.on('window-all-closed', () => app.quit());

// Always on top of every app (incl. fullscreen apps and all Spaces)
function setTop(on){
  if(!win)return;
  if(on){
    win.setAlwaysOnTop(true,'screen-saver');
    win.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true});
  }else{
    win.setAlwaysOnTop(false);
    win.setVisibleOnAllWorkspaces(false);
  }
}
ipcMain.handle('ontop',(e,on)=>setTop(on));

// Window opacity (real OS-level transparency)
ipcMain.handle('opacity', (e, v) => win.setOpacity(Math.min(1, Math.max(0.2, v))));

// Save folder (default: Pictures/透かしカメラ; keeps the old "Photo Booth" folder if it already exists)
ipcMain.handle('root:get', () => {
  const pics = app.getPath('pictures'), old = path.join(pics, 'Photo Booth');
  const root = loadCfg().root || (fs.existsSync(old) ? old : path.join(pics, '透かしカメラ'));
  fs.mkdirSync(root, { recursive: true });
  return root;
});
ipcMain.handle('root:pick', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return null;
  saveCfg({ ...loadCfg(), root: r.filePaths[0] });
  return r.filePaths[0];
});

ipcMain.handle('dirs', (e, root) =>
  fs.readdirSync(root, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('.'))
    .map(d => ({ name: d.name, path: path.join(root, d.name) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ja')));

ipcMain.handle('mkdir', (e, root, name) => {
  if (!name || /[\\/:*?"<>|]/.test(name) || name.startsWith('.')) throw new Error('bad name');
  const p = path.join(root, name.trim());
  fs.mkdirSync(p, { recursive: true });
  return p;
});

ipcMain.handle('photos', (e, dir) =>
  fs.readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isFile() && /\.(png|jpe?g)$/i.test(d.name))
    .map(d => ({ name: d.name, path: path.join(dir, d.name), mtime: fs.statSync(path.join(dir, d.name)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime).slice(0, 100));

ipcMain.handle('save', (e, dir, name, buf) => {
  fs.writeFileSync(path.join(dir, name), Buffer.from(buf));
  return true;
});

ipcMain.handle('copy', (e, { buf, file }) => {
  const img = buf ? nativeImage.createFromBuffer(Buffer.from(buf)) : nativeImage.createFromPath(file);
  clipboard.writeImage(img);
  return !img.isEmpty();
});

ipcMain.handle('move', (e, file, destDir) => {
  const dest = path.join(destDir, path.basename(file));
  if (fs.existsSync(dest)) throw new Error('exists');
  try { fs.renameSync(file, dest); } catch { fs.copyFileSync(file, dest); fs.unlinkSync(file); }
  return true;
});

ipcMain.handle('trash', (e, file) => shell.trashItem(file));
