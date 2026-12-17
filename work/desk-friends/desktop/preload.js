// 웹앱이 쓸 수 있는 기능을 딱 세 가지로 제한한다.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('deskOverlay', {
  setInteractive: on => ipcRenderer.send('interactive', !!on),   // true: 이 자리에서 마우스를 받음 / false: 뒤로 통과
  setFocusable: on => ipcRenderer.send('focusable', !!on),       // 글자를 입력할 때만 true
  onCommand: cb => ipcRenderer.on('cmd', (_e, c) => cb(String(c))),
});
