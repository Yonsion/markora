import { create } from 'zustand';
import type { FileTreeNode, SearchMatch } from '@shared/types';
import { WELCOME_SHOWCASE_MD } from '../welcomeShowcase';

export interface EditorTab {
  id: string;
  title: string;
  filePath: string | null;
  content: string;
  savedContent: string;
  isDirty: boolean;
}

interface WorkspaceState {
  rootPath: string | null;
  fileTree: FileTreeNode[];
  tabs: EditorTab[];
  activeTabId: string;
  activeLine: number;
  searchQuery: string;
  searchResults: SearchMatch[];
  isSearching: boolean;
  toastMessage: string | null;

  getActiveTab: () => EditorTab | undefined;
  setActiveTab: (id: string) => void;
  setActiveLine: (line: number) => void;
  createUntitledTab: (initialContent?: string) => void;
  openFileInTab: (filePath: string, content?: string) => Promise<void>;
  updateActiveContent: (content: string) => void;
  saveTab: (tabId?: string) => Promise<boolean>;
  saveTabAs: (tabId?: string) => Promise<boolean>;
  closeTab: (tabId: string) => void;

  openFolderDialog: () => Promise<void>;
  openFileDialog: () => Promise<void>;
  refreshFileTree: () => Promise<void>;
  createNoteInWorkspace: (dirPath: string, fileName: string) => Promise<void>;
  deleteNodeInWorkspace: (targetPath: string) => Promise<void>;

  setSearchQuery: (q: string) => void;
  runSearch: (q: string) => Promise<void>;
  showToast: (msg: string) => void;
}

function getFileName(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}

let tabCounter = 1;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

const initialWelcomeTab: EditorTab = {
  id: 'tab-welcome',
  title: '欢迎使用 Markora.md',
  filePath: null,
  content: WELCOME_SHOWCASE_MD,
  savedContent: WELCOME_SHOWCASE_MD,
  isDirty: false
};

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  rootPath: null,
  fileTree: [],
  tabs: [initialWelcomeTab],
  activeTabId: initialWelcomeTab.id,
  activeLine: 1,
  searchQuery: '',
  searchResults: [],
  isSearching: false,
  toastMessage: null,

  getActiveTab: () => {
    const { tabs, activeTabId } = get();
    return tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  },

  setActiveTab: (id) => set({ activeTabId: id, activeLine: 1 }),

  setActiveLine: (activeLine) => set({ activeLine }),

  createUntitledTab: (initialContent = '') => {
    const id = `tab-${Date.now()}-${++tabCounter}`;
    const newTab: EditorTab = {
      id,
      title: `未命名-${tabCounter}.md`,
      filePath: null,
      content: initialContent,
      savedContent: initialContent,
      isDirty: false
    };
    set((s) => ({
      tabs: [...s.tabs, newTab],
      activeTabId: id,
      activeLine: 1
    }));
  },

  openFileInTab: async (filePath, providedContent) => {
    const normalizedTarget = filePath.replace(/\\/g, '/').toLowerCase();
    const existing = get().tabs.find(
      (t) => t.filePath && t.filePath.replace(/\\/g, '/').toLowerCase() === normalizedTarget
    );
    if (existing) {
      set({ activeTabId: existing.id });
      return;
    }

    try {
      const content =
        providedContent !== undefined
          ? providedContent
          : await window.electronAPI.readFile(filePath);
      const id = `tab-${Date.now()}-${++tabCounter}`;
      const newTab: EditorTab = {
        id,
        title: getFileName(filePath),
        filePath,
        content,
        savedContent: content,
        isDirty: false
      };
      set((s) => ({
        tabs: [...s.tabs, newTab],
        activeTabId: id,
        activeLine: 1
      }));
    } catch (err) {
      get().showToast(`无法读取文件：${err instanceof Error ? err.message : String(err)}`);
    }
  },

  updateActiveContent: (content) => {
    const { activeTabId } = get();
    set((s) => ({
      tabs: s.tabs.map((t) =>
        t.id === activeTabId
          ? {
              ...t,
              content,
              isDirty: content !== t.savedContent
            }
          : t
      )
    }));
  },

  saveTab: async (tabId) => {
    const targetId = tabId ?? get().activeTabId;
    const tab = get().tabs.find((t) => t.id === targetId);
    if (!tab) return false;

    if (!tab.filePath) {
      return get().saveTabAs(targetId);
    }

    try {
      await window.electronAPI.writeFile(tab.filePath, tab.content);
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === targetId
            ? { ...t, savedContent: t.content, isDirty: false }
            : t
        )
      }));
      get().showToast(`已保存 ${tab.title}`);
      return true;
    } catch (err) {
      get().showToast(`保存失败：${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  },

  saveTabAs: async (tabId) => {
    const targetId = tabId ?? get().activeTabId;
    const tab = get().tabs.find((t) => t.id === targetId);
    if (!tab) return false;

    try {
      const savedPath = await window.electronAPI.saveFileAs(tab.title, tab.content);
      if (!savedPath) return false;

      const newTitle = getFileName(savedPath);
      set((s) => ({
        tabs: s.tabs.map((t) =>
          t.id === targetId
            ? {
                ...t,
                filePath: savedPath,
                title: newTitle,
                savedContent: t.content,
                isDirty: false
              }
            : t
        )
      }));
      if (get().rootPath) {
        await get().refreshFileTree();
      }
      get().showToast(`已保存至 ${newTitle}`);
      return true;
    } catch (err) {
      get().showToast(`另存为失败：${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  },

  closeTab: (tabId) => {
    const { tabs, activeTabId } = get();
    const target = tabs.find((t) => t.id === tabId);
    if (target?.isDirty) {
      const confirmed = window.confirm(`文档「${target.title}」尚有未保存的修改，确定关闭吗？`);
      if (!confirmed) return;
    }

    const remaining = tabs.filter((t) => t.id !== tabId);
    if (remaining.length === 0) {
      const freshId = `tab-${Date.now()}-${++tabCounter}`;
      const blank: EditorTab = {
        id: freshId,
        title: '未命名.md',
        filePath: null,
        content: '',
        savedContent: '',
        isDirty: false
      };
      set({ tabs: [blank], activeTabId: freshId, activeLine: 1 });
      return;
    }

    if (activeTabId === tabId) {
      const closedIdx = tabs.findIndex((t) => t.id === tabId);
      const nextActive = remaining[Math.min(closedIdx, remaining.length - 1)];
      set({ tabs: remaining, activeTabId: nextActive.id, activeLine: 1 });
    } else {
      set({ tabs: remaining });
    }
  },

  openFileDialog: async () => {
    const res = await window.electronAPI.openFileDialog();
    if (!res) return;
    await get().openFileInTab(res.filePath, res.content);
  },

  openFolderDialog: async () => {
    const res = await window.electronAPI.openFolderDialog();
    if (!res) return;
    set({ rootPath: res.rootPath, fileTree: res.tree, searchResults: [], searchQuery: '' });
  },

  refreshFileTree: async () => {
    const { rootPath } = get();
    if (!rootPath) return;
    const tree = await window.electronAPI.readDirTree(rootPath);
    set({ fileTree: tree });
  },

  createNoteInWorkspace: async (dirPath, fileName) => {
    try {
      const createdPath = await window.electronAPI.createMarkdownFile(dirPath, fileName);
      await get().refreshFileTree();
      await get().openFileInTab(createdPath);
    } catch (err) {
      get().showToast(`创建笔记失败：${err instanceof Error ? err.message : String(err)}`);
    }
  },

  deleteNodeInWorkspace: async (targetPath) => {
    const name = getFileName(targetPath);
    if (!window.confirm(`确定将「${name}」移至回收站吗？`)) return;
    try {
      await window.electronAPI.deletePath(targetPath);
      // Close tab if currently open
      const norm = targetPath.replace(/\\/g, '/').toLowerCase();
      const openMatch = get().tabs.find(
        (t) => t.filePath && t.filePath.replace(/\\/g, '/').toLowerCase() === norm
      );
      if (openMatch) {
        set((s) => ({
          tabs: s.tabs.map((t) => (t.id === openMatch.id ? { ...t, isDirty: false } : t))
        }));
        get().closeTab(openMatch.id);
      }
      await get().refreshFileTree();
      get().showToast(`已将 ${name} 移入回收站`);
    } catch (err) {
      get().showToast(`删除失败：${err instanceof Error ? err.message : String(err)}`);
    }
  },

  setSearchQuery: (searchQuery) => set({ searchQuery }),

  runSearch: async (query) => {
    const { rootPath } = get();
    set({ searchQuery: query });
    if (!rootPath || !query.trim()) {
      set({ searchResults: [], isSearching: false });
      return;
    }
    set({ isSearching: true });
    try {
      const matches = await window.electronAPI.searchInWorkspace(rootPath, query);
      set({ searchResults: matches, isSearching: false });
    } catch {
      set({ isSearching: false });
    }
  },

  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: msg });
    toastTimer = setTimeout(() => {
      set({ toastMessage: null });
    }, 2400);
  }
}));
