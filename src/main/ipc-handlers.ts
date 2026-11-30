import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import fs from 'fs';
import path from 'path';
import chokidar, { type FSWatcher } from 'chokidar';
import type {
  ExportHtmlPayload,
  FileTreeNode,
  SaveImagePayload,
  SaveImageResult,
  SearchMatch
} from '@shared/types';
import { resolveImageAssetPaths } from '@shared/markdownUtils';
import { exportMarkdownToHtml, exportMarkdownToPdf } from './exporter';

const IGNORED_DIRS = new Set(['.git', 'node_modules', '.idea', '.vscode', 'dist', 'out', '$RECYCLE.BIN']);

function isAssetDirectory(name: string): boolean {
  return name.endsWith('.assets') || name === 'assets';
}

function isMarkdownFile(name: string): boolean {
  return /\.(md|markdown|mdown|mkd|txt)$/i.test(name);
}

export async function readMarkdownTree(dirPath: string, depth = 0): Promise<FileTreeNode[]> {
  if (depth > 8) return [];
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }

  const dirs: FileTreeNode[] = [];
  const files: FileTreeNode[] = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name) || isAssetDirectory(entry.name)) continue;
      const children = await readMarkdownTree(fullPath, depth + 1);
      dirs.push({
        name: entry.name,
        path: fullPath,
        isDirectory: true,
        children
      });
    } else if (entry.isFile() && isMarkdownFile(entry.name)) {
      files.push({
        name: entry.name,
        path: fullPath,
        isDirectory: false
      });
    }
  }

  dirs.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  files.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  return [...dirs, ...files];
}

async function searchDirectory(
  dirPath: string,
  lowerQuery: string,
  results: SearchMatch[],
  maxResults = 250
): Promise<void> {
  if (results.length >= maxResults) return;
  let entries: fs.Dirent[];
  try {
    entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (results.length >= maxResults) return;
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name) || isAssetDirectory(entry.name)) continue;
      await searchDirectory(fullPath, lowerQuery, results, maxResults);
    } else if (entry.isFile() && isMarkdownFile(entry.name)) {
      try {
        const stat = await fs.promises.stat(fullPath);
        if (stat.size > 5 * 1024 * 1024) continue;
        const content = await fs.promises.readFile(fullPath, 'utf-8');
        const lines = content.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].toLowerCase().includes(lowerQuery)) {
            results.push({
              filePath: fullPath,
              fileName: entry.name,
              line: i + 1,
              lineText: lines[i].trim().slice(0, 160)
            });
            if (results.length >= maxResults) break;
          }
        }
      } catch {
        // Ignore unreadable files
      }
    }
  }
}

let activeWatcher: FSWatcher | null = null;

function startWorkspaceWatcher(rootPath: string, mainWindow: BrowserWindow): void {
  if (activeWatcher) {
    activeWatcher.close().catch(() => {});
    activeWatcher = null;
  }

  activeWatcher = chokidar.watch(rootPath, {
    ignoreInitial: true,
    depth: 6,
    ignored: (watchedPath) => {
      const base = path.basename(watchedPath);
      if (base !== '.' && base.startsWith('.')) return true;
      if (IGNORED_DIRS.has(base) || isAssetDirectory(base)) return true;
      return false;
    }
  });

  const emitChange = (type: 'add' | 'change' | 'unlink' | 'addDir' | 'unlinkDir', targetPath: string) => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send('workspace:changed', { type, path: targetPath });
    }
  };

  activeWatcher
    .on('add', (p) => isMarkdownFile(p) && emitChange('add', p))
    .on('change', (p) => isMarkdownFile(p) && emitChange('change', p))
    .on('unlink', (p) => isMarkdownFile(p) && emitChange('unlink', p))
    .on('addDir', (p) => emitChange('addDir', p))
    .on('unlinkDir', (p) => emitChange('unlinkDir', p));
}

export function registerIpcHandlers(getMainWindow: () => BrowserWindow | null): void {
  ipcMain.handle('window:minimize', () => {
    getMainWindow()?.minimize();
  });

  ipcMain.handle('window:toggleMaximize', () => {
    const win = getMainWindow();
    if (!win) return false;
    if (win.isMaximized()) {
      win.unmaximize();
      return false;
    }
    win.maximize();
    return true;
  });

  ipcMain.handle('window:close', () => {
    getMainWindow()?.close();
  });

  ipcMain.handle('window:isMaximized', () => {
    return getMainWindow()?.isMaximized() ?? false;
  });

  ipcMain.handle('shell:openExternal', async (_event, url: string) => {
    if (/^(https?:|mailto:)/i.test(url)) {
      await shell.openExternal(url);
    }
  });

  ipcMain.handle('dialog:openFile', async () => {
    const win = getMainWindow();
    if (!win) return null;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: '打开 Markdown 文档',
      properties: ['openFile'],
      filters: [
        { name: 'Markdown 文档', extensions: ['md', 'markdown', 'mdown', 'mkd', 'txt'] },
        { name: '所有文件', extensions: ['*'] }
      ]
    });
    if (canceled || filePaths.length === 0) return null;
    const filePath = filePaths[0];
    const content = await fs.promises.readFile(filePath, 'utf-8');
    return { filePath, content };
  });

  ipcMain.handle('dialog:openFolder', async () => {
    const win = getMainWindow();
    if (!win) return null;
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: '打开笔记文件夹',
      properties: ['openDirectory']
    });
    if (canceled || filePaths.length === 0) return null;
    const rootPath = filePaths[0];
    startWorkspaceWatcher(rootPath, win);
    const tree = await readMarkdownTree(rootPath);
    return { rootPath, tree };
  });

  ipcMain.handle('fs:readFile', async (_event, filePath: string) => {
    return fs.promises.readFile(filePath, 'utf-8');
  });

  ipcMain.handle('fs:writeFile', async (_event, filePath: string, content: string) => {
    await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
    await fs.promises.writeFile(filePath, content, 'utf-8');
    return true;
  });

  ipcMain.handle('fs:saveAs', async (_event, defaultName: string, content: string) => {
    const win = getMainWindow();
    if (!win) return null;
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: '保存 Markdown 文档',
      defaultPath: defaultName.endsWith('.md') ? defaultName : `${defaultName}.md`,
      filters: [{ name: 'Markdown 文档', extensions: ['md', 'markdown'] }]
    });
    if (canceled || !filePath) return null;
    await fs.promises.writeFile(filePath, content, 'utf-8');
    return filePath;
  });

  ipcMain.handle('fs:readDirTree', async (_event, rootPath: string) => {
    const win = getMainWindow();
    if (win) startWorkspaceWatcher(rootPath, win);
    return readMarkdownTree(rootPath);
  });

  ipcMain.handle('fs:createMarkdownFile', async (_event, dirPath: string, fileName: string) => {
    const cleanName = fileName.trim().replace(/[<>:"/\\|?*]/g, '-');
    const finalName = /\.(md|markdown)$/i.test(cleanName) ? cleanName : `${cleanName}.md`;
    const targetPath = path.join(dirPath, finalName);
    if (fs.existsSync(targetPath)) {
      throw new Error('同名文件已存在');
    }
    const title = finalName.replace(/\.(md|markdown)$/i, '');
    await fs.promises.writeFile(targetPath, `# ${title}\n\n`, 'utf-8');
    return targetPath;
  });

  ipcMain.handle('fs:renamePath', async (_event, oldPath: string, newName: string) => {
    const cleanName = newName.trim().replace(/[<>:"/\\|?*]/g, '-');
    const targetPath = path.join(path.dirname(oldPath), cleanName);
    await fs.promises.rename(oldPath, targetPath);
    return targetPath;
  });

  ipcMain.handle('fs:deletePath', async (_event, targetPath: string) => {
    await shell.trashItem(targetPath);
    return true;
  });

  ipcMain.handle('fs:searchInWorkspace', async (_event, rootPath: string, query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const results: SearchMatch[] = [];
    await searchDirectory(rootPath, trimmed.toLowerCase(), results);
    return results;
  });

  ipcMain.handle('assets:saveImage', async (_event, payload: SaveImagePayload): Promise<SaveImageResult> => {
    try {
      const extMap: Record<string, string> = {
        'image/png': '.png',
        'image/jpeg': '.jpg',
        'image/gif': '.gif',
        'image/webp': '.webp',
        'image/svg+xml': '.svg'
      };
      const ext =
        (payload.originalName && path.extname(payload.originalName)) ||
        extMap[payload.mimeType] ||
        '.png';
      const stamp = new Date()
        .toISOString()
        .replace(/[-:T.Z]/g, '')
        .slice(0, 14);
      const baseStem = payload.originalName
        ? path.basename(payload.originalName, path.extname(payload.originalName)).replace(/[^a-zA-Z0-9_\u4e00-\u9fa5-]/g, '-')
        : 'image';
      const fileName = `${baseStem}-${stamp}${ext}`;

      const resolved = resolveImageAssetPaths({
        markdownFilePath: payload.markdownFilePath,
        workspaceRoot: payload.workspaceRoot,
        rule: payload.rule,
        fileName
      });

      if (resolved && (payload.markdownFilePath || payload.workspaceRoot)) {
        const anchorDir = payload.markdownFilePath
          ? payload.rule === 'doc-assets'
            ? path.dirname(payload.markdownFilePath)
            : payload.workspaceRoot || path.dirname(payload.markdownFilePath)
          : payload.workspaceRoot!;

        const targetDir = path.join(anchorDir, resolved.targetDirName);
        await fs.promises.mkdir(targetDir, { recursive: true });
        const absTarget = path.join(targetDir, fileName);
        await fs.promises.writeFile(absTarget, Buffer.from(payload.imageBytes));

        // Recompute accurate relative path when rule is root-assets and markdownFilePath is in a subfolder
        let relMarkdown = resolved.markdownRelPath;
        if (payload.markdownFilePath) {
          const rawRel = path.relative(path.dirname(payload.markdownFilePath), absTarget).replace(/\\/g, '/');
          const encodedSegments = rawRel
            .split('/')
            .map((seg) => (seg === '.' || seg === '..' ? seg : encodeURI(seg)))
            .join('/');
          relMarkdown = encodedSegments.startsWith('.') ? encodedSegments : `./${encodedSegments}`;
        }

        return {
          success: true,
          relativePath: relMarkdown,
          absolutePath: absTarget
        };
      }

      // Fallback for unsaved untitled buffer without workspace open
      const fallbackDir = path.join(app.getPath('userData'), 'unsaved-assets');
      await fs.promises.mkdir(fallbackDir, { recursive: true });
      const absFallback = path.join(fallbackDir, fileName);
      await fs.promises.writeFile(absFallback, Buffer.from(payload.imageBytes));
      return {
        success: true,
        relativePath: absFallback.replace(/\\/g, '/'),
        absolutePath: absFallback
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err)
      };
    }
  });

  ipcMain.handle(
    'assets:pickAndSaveImage',
    async (
      _event,
      params: { markdownFilePath: string | null; workspaceRoot: string | null; rule: 'doc-assets' | 'root-assets' }
    ): Promise<SaveImageResult | null> => {
      const win = getMainWindow();
      if (!win) return null;
      const { canceled, filePaths } = await dialog.showOpenDialog(win, {
        title: '选择要插入的图片',
        properties: ['openFile'],
        filters: [{ name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'] }]
      });
      if (canceled || filePaths.length === 0) return null;

      const srcPath = filePaths[0];
      const bytes = await fs.promises.readFile(srcPath);
      const ext = path.extname(srcPath).toLowerCase();
      const mimeMap: Record<string, string> = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml'
      };
      const originalName = path.basename(srcPath);

      const resolved = resolveImageAssetPaths({
        markdownFilePath: params.markdownFilePath,
        workspaceRoot: params.workspaceRoot,
        rule: params.rule,
        fileName: originalName
      });

      if (resolved && (params.markdownFilePath || params.workspaceRoot)) {
        const anchorDir = params.markdownFilePath
          ? params.rule === 'doc-assets'
            ? path.dirname(params.markdownFilePath)
            : params.workspaceRoot || path.dirname(params.markdownFilePath)
          : params.workspaceRoot!;
        const targetDir = path.join(anchorDir, resolved.targetDirName);
        await fs.promises.mkdir(targetDir, { recursive: true });
        const absTarget = path.join(targetDir, originalName);
        if (path.resolve(srcPath) !== path.resolve(absTarget)) {
          await fs.promises.writeFile(absTarget, bytes);
        }

        let relMarkdown = resolved.markdownRelPath;
        if (params.markdownFilePath) {
          const rawRel = path.relative(path.dirname(params.markdownFilePath), absTarget).replace(/\\/g, '/');
          const encodedSegments = rawRel
            .split('/')
            .map((seg) => (seg === '.' || seg === '..' ? seg : encodeURI(seg)))
            .join('/');
          relMarkdown = encodedSegments.startsWith('.') ? encodedSegments : `./${encodedSegments}`;
        }
        return { success: true, relativePath: relMarkdown, absolutePath: absTarget };
      }

      const fallbackDir = path.join(app.getPath('userData'), 'unsaved-assets');
      await fs.promises.mkdir(fallbackDir, { recursive: true });
      const absFallback = path.join(fallbackDir, originalName);
      await fs.promises.writeFile(absFallback, bytes);
      return {
        success: true,
        relativePath: absFallback.replace(/\\/g, '/'),
        absolutePath: absFallback,
        error: mimeMap[ext] ? undefined : undefined
      };
    }
  );

  ipcMain.handle('export:html', async (_event, payload: ExportHtmlPayload) => {
    const win = getMainWindow();
    if (!win) return null;
    return exportMarkdownToHtml(win, payload);
  });

  ipcMain.handle('export:pdf', async (_event, payload: ExportHtmlPayload) => {
    const win = getMainWindow();
    if (!win) return null;
    return exportMarkdownToPdf(win, payload);
  });
}

export function disposeWorkspaceWatcher(): void {
  if (activeWatcher) {
    activeWatcher.close().catch(() => {});
    activeWatcher = null;
  }
}
