import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { OutlineItem } from '@shared/types';
import { extractOutline } from '@shared/markdownUtils';
import { MarkdownEditor, type MarkdownEditorHandle } from './editor/MarkdownEditor';
import {
  defaultActiveFormatState,
  type ActiveFormatState,
  type FormatCommandId
} from './editor/editorCommands';
import { getExportMermaidMap } from './editor/mermaidRenderer';
import { TitleBar } from './components/TitleBar';
import { FormatToolbar } from './components/FormatToolbar';
import {
  EditorContextMenu,
  SelectionBubble,
  ShortcutsHelpModal
} from './components/EditorOverlays';
import { Sidebar } from './components/Sidebar';
import { StatusBar } from './components/StatusBar';
import { ImageLightbox } from './components/ImageLightbox';
import { useSettingsStore } from './store/useSettingsStore';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import { THEME_CSS_MAP } from './styles/themes';

export const App: React.FC = () => {
  const {
    theme,
    fontSize,
    sourceMode,
    readOnlyLock,
    focusMode,
    typewriterMode,
    autoSave,
    imageFolderRule,
    showFormatToolbar,
    toggleSourceMode,
    toggleSidebar,
    toggleFocusMode,
    toggleTypewriterMode
  } = useSettingsStore();

  const {
    rootPath,
    tabs,
    activeTabId,
    toastMessage,
    updateActiveContent,
    setActiveLine,
    openFileInTab,
    createUntitledTab,
    closeTab,
    saveTab,
    saveTabAs,
    openFileDialog,
    openFolderDialog,
    refreshFileTree,
    showToast
  } = useWorkspaceStore();

  const editorRef = useRef<MarkdownEditorHandle | null>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const [formatState, setFormatState] = useState<ActiveFormatState>(defaultActiveFormatState);
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!autoSave || !activeTab?.isDirty || !activeTab.filePath) return;
    const timer = setTimeout(() => {
      void saveTab(activeTab.id);
    }, 1200);
    return () => clearTimeout(timer);
  }, [autoSave, activeTab?.id, activeTab?.content, activeTab?.isDirty, activeTab?.filePath, saveTab]);

  useEffect(() => {
    const offOpen = window.electronAPI.onOpenFileFromArgs(({ filePath, content }) => {
      void openFileInTab(filePath, content);
    });
    const offWatch = window.electronAPI.onWorkspaceChanged(() => {
      void refreshFileTree();
    });
    return () => {
      offOpen();
      offWatch();
    };
  }, [openFileInTab, refreshFileTree]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      if (mod && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveTab();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveTabAs();
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        void openFileDialog();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        void openFolderDialog();
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createUntitledTab('');
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (activeTab) closeTab(activeTab.id);
        return;
      }
      if (mod && e.key === '/') {
        e.preventDefault();
        if (!useSettingsStore.getState().readOnlyLock) {
          toggleSourceMode();
        }
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      if (e.key === 'F8') {
        e.preventDefault();
        toggleFocusMode();
        return;
      }
      if (e.key === 'F9') {
        e.preventDefault();
        toggleTypewriterMode();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    closeTab,
    createUntitledTab,
    openFileDialog,
    openFolderDialog,
    saveTab,
    saveTabAs,
    toggleFocusMode,
    toggleSidebar,
    toggleSourceMode,
    toggleTypewriterMode
  ]);

  const handleRunCommand = useCallback((cmd: FormatCommandId) => {
    editorRef.current?.runCommand(cmd);
  }, []);

  const handleInsertTable = useCallback((rows: number, cols: number) => {
    editorRef.current?.insertTable(rows, cols);
  }, []);

  const handleInsertImage = useCallback(() => {
    void editorRef.current?.insertPickedImage();
  }, []);

  const handleJumpToOutline = useCallback((item: OutlineItem) => {
    editorRef.current?.scrollToPos(item.from);
  }, []);

  const handleJumpToSearchMatch = useCallback(
    async (filePath: string, line: number) => {
      await openFileInTab(filePath);
      setTimeout(() => {
        editorRef.current?.scrollToLine(line);
      }, 60);
    },
    [openFileInTab]
  );

  const handleNavigateLink = useCallback(
    (href: string) => {
      const trimmed = href.trim();
      if (!trimmed) return;

      if (/^(https?:|mailto:)/i.test(trimmed)) {
        void window.electronAPI.openExternal(trimmed);
        return;
      }

      if (trimmed.startsWith('#') && activeTab) {
        const slug = decodeURIComponent(trimmed.slice(1)).toLowerCase();
        const outline = extractOutline(activeTab.content);
        const target = outline.find(
          (item) =>
            item.text.toLowerCase() === slug ||
            item.text.toLowerCase().replace(/\s+/g, '-') === slug
        );
        if (target) {
          editorRef.current?.scrollToPos(target.from);
        }
        return;
      }

      if (/\.(md|markdown)$/i.test(trimmed) && activeTab?.filePath) {
        const baseDir = activeTab.filePath.replace(/\\/g, '/').replace(/\/[^/]*$/, '');
        const resolved = `${baseDir}/${trimmed.replace(/^\.\//, '')}`;
        void openFileInTab(resolved);
      }
    },
    [activeTab, openFileInTab]
  );

  const handleExportHtml = async () => {
    if (!activeTab) return;
    const saved = await window.electronAPI.exportToHtml({
      title: activeTab.title,
      markdown: activeTab.content,
      markdownFilePath: activeTab.filePath,
      themeCss: THEME_CSS_MAP[theme],
      themeName: theme,
      renderedMermaidMap: getExportMermaidMap()
    });
    if (saved) showToast('已成功导出 HTML');
  };

  const handleExportPdf = async () => {
    if (!activeTab) return;
    const saved = await window.electronAPI.exportToPdf({
      title: activeTab.title,
      markdown: activeTab.content,
      markdownFilePath: activeTab.filePath,
      themeCss: THEME_CSS_MAP[theme],
      themeName: theme,
      renderedMermaidMap: getExportMermaidMap()
    });
    if (saved) showToast('已成功导出 PDF');
  };

  const handleShellDrop = (e: React.DragEvent) => {
    const files = Array.from(e.dataTransfer?.files || []);
    const mdFiles = files.filter((f) => /\.(md|markdown|mdown|txt)$/i.test(f.name));
    if (mdFiles.length > 0) {
      e.preventDefault();
      for (const file of mdFiles) {
        const fileWithPath = file as File & { path?: string };
        if (fileWithPath.path) {
          void openFileInTab(fileWithPath.path);
        }
      }
    }
  };

  return (
    <div
      className="mk-app-shell"
      onDragOver={(e) => {
        if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
      }}
      onDrop={handleShellDrop}
    >
      <TitleBar
        formatState={formatState}
        onRunCommand={handleRunCommand}
        onInsertTable={handleInsertTable}
        onInsertImage={handleInsertImage}
        onExportHtml={() => void handleExportHtml()}
        onExportPdf={() => void handleExportPdf()}
        onOpenShortcutsModal={() => setShortcutsOpen(true)}
      />

      {showFormatToolbar && (
        <FormatToolbar
          formatState={formatState}
          disabled={readOnlyLock}
          onRunCommand={handleRunCommand}
          onInsertTable={handleInsertTable}
          onInsertImage={handleInsertImage}
        />
      )}

      <div className="mk-main-body">
        <Sidebar
          onJumpToOutline={handleJumpToOutline}
          onJumpToSearchMatch={(fp, ln) => void handleJumpToSearchMatch(fp, ln)}
        />

        <main className="mk-editor-pane">
          {activeTab && (
            <MarkdownEditor
              ref={editorRef}
              tabId={activeTab.id}
              content={activeTab.content}
              markdownFilePath={activeTab.filePath}
              workspaceRoot={rootPath}
              themeName={theme}
              sourceMode={sourceMode}
              readOnlyLock={readOnlyLock}
              focusMode={focusMode}
              typewriterMode={typewriterMode}
              imageFolderRule={imageFolderRule}
              fontSize={fontSize}
              onChange={updateActiveContent}
              onActiveLineChange={setActiveLine}
              onFormatStateChange={setFormatState}
              onRequestContextMenu={setContextMenuPos}
              onOpenLightbox={(src, alt) => setLightbox({ src, alt })}
              onNavigateLink={handleNavigateLink}
            />
          )}
        </main>
      </div>

      <StatusBar />

      <SelectionBubble
        formatState={formatState}
        disabled={readOnlyLock}
        onRunCommand={handleRunCommand}
      />

      <EditorContextMenu
        position={contextMenuPos}
        readOnlyLock={readOnlyLock}
        onClose={() => setContextMenuPos(null)}
        onRunCommand={handleRunCommand}
        onInsertTable={handleInsertTable}
        onInsertImage={handleInsertImage}
      />

      <ShortcutsHelpModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <ImageLightbox
        src={lightbox?.src ?? null}
        alt={lightbox?.alt ?? ''}
        onClose={() => setLightbox(null)}
      />

      {toastMessage && <div className="mk-toast">{toastMessage}</div>}
    </div>
  );
};
