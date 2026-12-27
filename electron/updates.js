// Updates come from this project's GitHub releases. The repository is recorded at build time (app-update.yml).
// Windows (installed) and Linux (AppImage) download in the background and install on restart.
// Unsigned Mac apps and the Windows portable version cannot replace themselves, so they open the download page.
const { app, dialog, ipcMain, shell, net } = require('electron');
const fs = require('fs'), path = require('path');
let win = () => null, ready = null, updater = null, asked = '';
const selfInstall = () => (process.platform === 'win32' && !process.env.PORTABLE_EXECUTABLE_FILE) || (process.platform === 'linux' && !!process.env.APPIMAGE);
const repo = () => { try { const t = fs.readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8'), g = k => (t.match(new RegExp('^' + k + ':\\s*[\'"]?([^\\s\'"]+)', 'm')) || [])[1]; return g('owner') && g('repo') ? g('owner') + '/' + g('repo') : null; } catch { return null; } };
const newer = (a, b) => { const p = v => v.replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function ask(message, detail, yes) { const w = win(), o = { type: 'info', message, detail, buttons: [yes, 'Later'], defaultId: 0, cancelId: 1 }; return (await (w ? dialog.showMessageBox(w, o) : dialog.showMessageBox(o))).response === 0; }
async function offerRestart(v) { if (await ask(`Viaduct ${v} is ready to install`, 'Your work is saved automatically. Restart now to use the new version, or it will install when you next close Viaduct.', 'Restart now')) updater.quitAndInstall(); }
async function check(byHand) {
  if (!app.isPackaged) return 'Updates work in the installed app, not in development.';
  const r = repo(); if (!r) return 'This copy was built without a GitHub address, so it cannot look for updates.';
  try {
    if (ready) { offerRestart(ready); return `Version ${ready} is ready to install.`; }
    if (selfInstall()) { const u = await updater.checkForUpdates(); return u && newer(u.updateInfo.version, app.getVersion()) ? `Version ${u.updateInfo.version} is downloading. You will be asked before it installs.` : `You have the latest version, ${app.getVersion()}.`; }
    const res = await net.fetch(`https://api.github.com/repos/${r}/releases/latest`, { headers: { accept: 'application/vnd.github+json' } }); if (res.status === 404) return 'No releases have been published yet.'; if (!res.ok) throw Error('GitHub answered ' + res.status);
    const tag = String((await res.json()).tag_name || ''); if (!newer(tag, app.getVersion())) return `You have the latest version, ${app.getVersion()}.`;
    if (byHand || asked !== tag) { asked = tag; if (await ask(`Viaduct ${tag.replace(/^v/, '')} is available`, 'Download it and replace your current copy. Your projects are kept.', 'Open download page')) shell.openExternal(`https://github.com/${r}/releases/latest`); }
    return `Version ${tag.replace(/^v/, '')} is available.`;
  } catch (e) { return 'Could not check for updates: ' + (e.message || 'no connection').split('\n')[0]; }
}
exports.start = getWin => {
  win = getWin; if (app.isPackaged && selfInstall()) { updater = require('electron-updater').autoUpdater; updater.autoDownload = true; updater.autoInstallOnAppQuit = true; updater.on('update-downloaded', i => { ready = i.version; offerRestart(ready); }); updater.on('error', () => {}); }
  setTimeout(() => check(false), 8000); setInterval(() => check(false), 6 * 3600 * 1000).unref();
};
ipcMain.on('app-version', e => { e.returnValue = app.getVersion(); }); ipcMain.handle('check-updates', () => check(true));
exports.newer = newer;
