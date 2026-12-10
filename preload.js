const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('api', {
  ontop: on => r.invoke('ontop', on),
  opacity: v => r.invoke('opacity', v),
  getRoot: () => r.invoke('root:get'),
  pickRoot: () => r.invoke('root:pick'),
  dirs: p => r.invoke('dirs', p),
  mkdir: (p, n) => r.invoke('mkdir', p, n),
  photos: d => r.invoke('photos', d),
  save: (d, n, b) => r.invoke('save', d, n, b),
  copyBuf: b => r.invoke('copy', { buf: b }),
  copyFile: f => r.invoke('copy', { file: f }),
  move: (f, d) => r.invoke('move', f, d),
  trash: f => r.invoke('trash', f)
});
