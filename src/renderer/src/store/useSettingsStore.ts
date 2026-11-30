import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ImageFolderRule, SidebarTab, ThemeName } from '@shared/types';

interface SettingsState {
  theme: ThemeName;
  fontSize: number;
  sourceMode: boolean;
  readOnlyLock: boolean;
  focusMode: boolean;
  typewriterMode: boolean;
  autoSave: boolean;
  imageFolderRule: ImageFolderRule;
  sidebarOpen: boolean;
  sidebarWidth: number;
  sidebarTab: SidebarTab;
  showFormatToolbar: boolean;

  setTheme: (theme: ThemeName) => void;
  setFontSize: (size: number) => void;
  toggleSourceMode: () => void;
  toggleReadOnlyLock: () => void;
  toggleFocusMode: () => void;
  toggleTypewriterMode: () => void;
  setAutoSave: (enabled: boolean) => void;
  setImageFolderRule: (rule: ImageFolderRule) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setSidebarTab: (tab: SidebarTab) => void;
  toggleFormatToolbar: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'github',
      fontSize: 16,
      sourceMode: false,
      readOnlyLock: false,
      focusMode: false,
      typewriterMode: false,
      autoSave: false,
      imageFolderRule: 'doc-assets',
      sidebarOpen: true,
      sidebarWidth: 268,
      sidebarTab: 'outline',
      showFormatToolbar: true,

      setTheme: (theme) => set({ theme }),
      setFontSize: (size) => set({ fontSize: Math.max(12, Math.min(26, size)) }),
      toggleSourceMode: () => set((s) => ({ sourceMode: !s.sourceMode })),
      toggleReadOnlyLock: () =>
        set((s) => ({
          readOnlyLock: !s.readOnlyLock,
          // Exiting source mode automatically when entering pure reading lock
          sourceMode: !s.readOnlyLock ? false : s.sourceMode
        })),
      toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
      toggleTypewriterMode: () => set((s) => ({ typewriterMode: !s.typewriterMode })),
      setAutoSave: (autoSave) => set({ autoSave }),
      setImageFolderRule: (imageFolderRule) => set({ imageFolderRule }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      setSidebarWidth: (w) => set({ sidebarWidth: Math.max(200, Math.min(480, w)) }),
      setSidebarTab: (sidebarTab) => set({ sidebarTab }),
      toggleFormatToolbar: () => set((s) => ({ showFormatToolbar: !s.showFormatToolbar }))
    }),
    {
      name: 'markora-user-settings-v1',
      partialize: (state) => ({
        theme: state.theme,
        fontSize: state.fontSize,
        autoSave: state.autoSave,
        imageFolderRule: state.imageFolderRule,
        sidebarOpen: state.sidebarOpen,
        sidebarWidth: state.sidebarWidth,
        sidebarTab: state.sidebarTab,
        showFormatToolbar: state.showFormatToolbar
      })
    }
  )
);
