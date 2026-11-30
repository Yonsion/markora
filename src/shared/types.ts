export type ThemeName = 'github' | 'newsprint' | 'night' | 'pixyll';
export type ImageFolderRule = 'doc-assets' | 'root-assets';
export type SidebarTab = 'files' | 'outline' | 'search';

export interface FileTreeNode {
  name: string;
  path: string;
  isDirectory: boolean;
  children?: FileTreeNode[];
}

export interface SearchMatch {
  filePath: string;
  fileName: string;
  line: number;
  lineText: string;
}

export interface OutlineItem {
  id: string;
  level: number;
  text: string;
  line: number;
  from: number;
}

export interface DocumentStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  lines: number;
  readingMinutes: number;
}

export interface SaveImagePayload {
  markdownFilePath: string | null;
  workspaceRoot: string | null;
  rule: ImageFolderRule;
  imageBytes: Uint8Array;
  mimeType: string;
  originalName?: string;
}

export interface SaveImageResult {
  success: boolean;
  relativePath?: string;
  absolutePath?: string;
  error?: string;
}

export interface ExportHtmlPayload {
  title: string;
  markdown: string;
  markdownFilePath: string | null;
  themeCss: string;
  themeName: ThemeName;
  renderedMermaidMap?: Record<string, string>;
}

export interface OpenFileResult {
  filePath: string;
  content: string;
}

export interface FsChangeEvent {
  type: 'add' | 'change' | 'unlink' | 'addDir' | 'unlinkDir';
  path: string;
}

export interface ElectronAPI {
  // Window controls
  minimizeWindow: () => Promise<void>;
  toggleMaximizeWindow: () => Promise<boolean>;
  closeWindow: () => Promise<void>;
  isWindowMaximized: () => Promise<boolean>;
  openExternal: (url: string) => Promise<void>;

  // Dialogs & File System
  openFileDialog: () => Promise<OpenFileResult | null>;
  openFolderDialog: () => Promise<{ rootPath: string; tree: FileTreeNode[] } | null>;
  readFile: (filePath: string) => Promise<string>;
  writeFile: (filePath: string, content: string) => Promise<boolean>;
  saveFileAs: (defaultName: string, content: string) => Promise<string | null>;
  readDirTree: (rootPath: string) => Promise<FileTreeNode[]>;
  createMarkdownFile: (dirPath: string, fileName: string) => Promise<string>;
  renamePath: (oldPath: string, newName: string) => Promise<string>;
  deletePath: (targetPath: string) => Promise<boolean>;
  searchInWorkspace: (rootPath: string, query: string) => Promise<SearchMatch[]>;

  // Assets & Export
  saveImageAsset: (payload: SaveImagePayload) => Promise<SaveImageResult>;
  pickAndSaveImage: (params: {
    markdownFilePath: string | null;
    workspaceRoot: string | null;
    rule: ImageFolderRule;
  }) => Promise<SaveImageResult | null>;
  exportToHtml: (payload: ExportHtmlPayload) => Promise<string | null>;
  exportToPdf: (payload: ExportHtmlPayload) => Promise<string | null>;

  // Events from Main Process
  onOpenFileFromArgs: (callback: (data: OpenFileResult) => void) => () => void;
  onWorkspaceChanged: (callback: (event: FsChangeEvent) => void) => () => void;
}
