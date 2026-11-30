import { app, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { registerLocalAssetHandler, registerLocalAssetScheme } from './protocol';
import { disposeWorkspaceWatcher, registerIpcHandlers } from './ipc-handlers';

registerLocalAssetScheme();

let mainWindow: BrowserWindow | null = null;

function extractMarkdownArg(argv: string[]): string | null {
  for (const arg of argv.slice(1)) {
    if (arg.startsWith('-')) continue;
    if (/\.(md|markdown|mdown|mkd|txt)$/i.test(arg)) {
      const resolved = path.resolve(arg);
      if (fs.existsSync(resolved)) return resolved;
    }
  }
  return null;
}

async function sendFileToRenderer(filePath: string): Promise<void> {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const content = await fs.promises.readFile(filePath, 'utf-8');
    mainWindow.webContents.send('app:open-file', { filePath, content });
  } catch (err) {
    console.error('Failed to open startup file:', err);
  }
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 740,
    minHeight: 500,
    frame: false,
    show: false,
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
    const initialMd = extractMarkdownArg(process.argv);
    if (initialMd) {
      setTimeout(() => sendFileToRenderer(initialMd), 300);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL']);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
      const targetMd = extractMarkdownArg(commandLine);
      if (targetMd) {
        sendFileToRenderer(targetMd);
      }
    }
  });

  app.whenReady().then(() => {
    registerLocalAssetHandler();
    registerIpcHandlers(() => mainWindow);
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
  });

  app.on('window-all-closed', () => {
    disposeWorkspaceWatcher();
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
