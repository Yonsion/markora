import { contextBridge, ipcRenderer } from 'electron';
import type { ElectronAPI, ExportHtmlPayload, FsChangeEvent, OpenFileResult, SaveImagePayload } from '@shared/types';

const electronAPI: ElectronAPI = {
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  toggleMaximizeWindow: () => ipcRenderer.invoke('window:toggleMaximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isWindowMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),

  openFileDialog: () => ipcRenderer.invoke('dialog:openFile'),
  openFolderDialog: () => ipcRenderer.invoke('dialog:openFolder'),
  readFile: (filePath: string) => ipcRenderer.invoke('fs:readFile', filePath),
  writeFile: (filePath: string, content: string) => ipcRenderer.invoke('fs:writeFile', filePath, content),
  saveFileAs: (defaultName: string, content: string) => ipcRenderer.invoke('fs:saveAs', defaultName, content),
  readDirTree: (rootPath: string) => ipcRenderer.invoke('fs:readDirTree', rootPath),
  createMarkdownFile: (dirPath: string, fileName: string) =>
    ipcRenderer.invoke('fs:createMarkdownFile', dirPath, fileName),
  renamePath: (oldPath: string, newName: string) => ipcRenderer.invoke('fs:renamePath', oldPath, newName),
  deletePath: (targetPath: string) => ipcRenderer.invoke('fs:deletePath', targetPath),
  searchInWorkspace: (rootPath: string, query: string) =>
    ipcRenderer.invoke('fs:searchInWorkspace', rootPath, query),

  saveImageAsset: (payload: SaveImagePayload) => ipcRenderer.invoke('assets:saveImage', payload),
  pickAndSaveImage: (params) => ipcRenderer.invoke('assets:pickAndSaveImage', params),
  exportToHtml: (payload: ExportHtmlPayload) => ipcRenderer.invoke('export:html', payload),
  exportToPdf: (payload: ExportHtmlPayload) => ipcRenderer.invoke('export:pdf', payload),

  onOpenFileFromArgs: (callback: (data: OpenFileResult) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, data: OpenFileResult) => callback(data);
    ipcRenderer.on('app:open-file', listener);
    return () => ipcRenderer.removeListener('app:open-file', listener);
  },

  onWorkspaceChanged: (callback: (event: FsChangeEvent) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, event: FsChangeEvent) => callback(event);
    ipcRenderer.on('workspace:changed', listener);
    return () => ipcRenderer.removeListener('workspace:changed', listener);
  }
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
