// 바탕화면 친구들 — Windows 바탕화면 오버레이 프로그램 (Electron)
// 화면 전체를 덮는 투명한 창에 ../index.html(웹앱)을 띄운다.
// 캐릭터가 없는 곳은 마우스 클릭이 뒤(바탕화면·다른 창)로 통과한다.
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, globalShortcut, protocol, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const WEB = path.join(__dirname, 'web');           // copy-web.js 가 ../ 에서 복사해 둔다
const FILES = { 'index.html': 'text/html', 'characters.js': 'text/javascript', 'three.module.js': 'text/javascript', 'three.core.js': 'text/javascript' };
const ICON = path.join(__dirname, 'icon.png');

protocol.registerSchemesAsPrivileged([{ scheme: 'desk', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null, tray = null, displayIdx = 0, sizeNow = 60;

function targetDisplay() {
  const all = screen.getAllDisplays();
  return all[displayIdx % all.length] || screen.getPrimaryDisplay();
}
function fitWindow() {
  if (!win) return;
  win.setBounds(targetDisplay().workArea);           // 작업표시줄은 가리지 않는다
}
function send(cmd) { if (win) win.webContents.send('cmd', cmd); }

function createWindow() {
  win = new BrowserWindow({
    ...targetDisplay().workArea,
    transparent: true, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, focusable: false, show: false,
    backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true }); // 처음엔 전부 통과. 캐릭터 위에 올라가면 웹앱이 풀어 준다
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadURL('desk://app/index.html');
  win.once('ready-to-show', () => { win.showInactive(); fitWindow(); });
  win.on('closed', () => { win = null; });
}

function buildMenu() {
  const sizes = [['작게', 44], ['보통', 60], ['크게', 80], ['아주 크게', 105]];
  return Menu.buildFromTemplate([
    { label: '말하기  (Ctrl+Alt+Space)', click: () => send('say') },
    { label: '캐릭터 고르기', click: () => send('pick') },
    { label: '설정 (이름·방 이름·서버 주소)', click: () => send('settings') },
    { type: 'separator' },
    { label: '치운 친구들 다시 부르기', click: () => send('unhide') },
    { label: '캐릭터 크기', submenu: sizes.map(([l, v]) => ({ label: l, type: 'radio', checked: sizeNow === v, click: () => { sizeNow = v; send('size:' + v); } })) },
    { label: '다른 모니터로 옮기기', click: () => { displayIdx++; fitWindow(); } },
    { type: 'separator' },
    { label: 'Windows 시작 시 자동 실행', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: m => app.setLoginItemSettings({ openAtLogin: m.checked }) },
    { label: '끝내기', click: () => app.quit() },
  ]);
}

app.whenReady().then(() => {
  protocol.handle('desk', req => {
    const name = decodeURIComponent(new URL(req.url).pathname.replace(/^\//, '')) || 'index.html';
    if (!Object.prototype.hasOwnProperty.call(FILES, name)) return new Response('not found', { status: 404 });
    try { return new Response(fs.readFileSync(path.join(WEB, name)), { headers: { 'content-type': FILES[name] + '; charset=utf-8' } }); }
    catch (e) { return new Response('not found', { status: 404 }); }
  });

  ipcMain.on('interactive', (_e, on) => { if (win) win.setIgnoreMouseEvents(!on, { forward: true }); });
  ipcMain.on('focusable', (_e, on) => {
    if (!win) return;
    win.setFocusable(!!on);
    if (on) { win.focus(); win.webContents.focus(); }
  });

  createWindow();
  tray = new Tray(nativeImage.createFromPath(ICON));
  tray.setToolTip('바탕화면 친구들 — 우클릭: 메뉴');
  const refresh = () => tray.setContextMenu(buildMenu());
  refresh();
  tray.on('click', () => send('say'));
  tray.on('right-click', refresh);

  globalShortcut.register('Control+Alt+Space', () => send('say'));
  screen.on('display-metrics-changed', fitWindow);
  screen.on('display-added', fitWindow);
  screen.on('display-removed', fitWindow);
});
app.on('second-instance', () => send('say'));
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => globalShortcut.unregisterAll());
