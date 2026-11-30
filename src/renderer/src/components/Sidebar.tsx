import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  ListTree,
  RefreshCw,
  Search,
  Trash2
} from 'lucide-react';
import type { FileTreeNode, OutlineItem } from '@shared/types';
import { extractOutline } from '@shared/markdownUtils';
import { useSettingsStore } from '../store/useSettingsStore';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

interface SidebarProps {
  onJumpToOutline: (item: OutlineItem) => void;
  onJumpToSearchMatch: (filePath: string, line: number) => void;
}

const FileTreeBranch: React.FC<{
  node: FileTreeNode;
  activeFilePath: string | null;
  onOpenFile: (path: string) => void;
  onDeleteNode: (path: string) => void;
  depth?: number;
}> = ({ node, activeFilePath, onOpenFile, onDeleteNode, depth = 0 }) => {
  const [expanded, setExpanded] = useState(depth < 1);

  if (node.isDirectory) {
    return (
      <div className="mk-tree-group">
        <div
          className="mk-tree-row mk-tree-dir"
          style={{ paddingLeft: `${10 + depth * 14}px` }}
          onClick={() => setExpanded(!expanded)}
        >
          <span className="mk-tree-chevron">
            {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
          <Folder size={14} className="mk-tree-icon" />
          <span className="mk-tree-name">{node.name}</span>
        </div>
        {expanded &&
          node.children?.map((child) => (
            <FileTreeBranch
              key={child.path}
              node={child}
              activeFilePath={activeFilePath}
              onOpenFile={onOpenFile}
              onDeleteNode={onDeleteNode}
              depth={depth + 1}
            />
          ))}
      </div>
    );
  }

  const isCurrent =
    activeFilePath !== null &&
    activeFilePath.replace(/\\/g, '/').toLowerCase() === node.path.replace(/\\/g, '/').toLowerCase();

  return (
    <div
      className={`mk-tree-row mk-tree-file ${isCurrent ? 'is-active' : ''}`}
      style={{ paddingLeft: `${26 + depth * 14}px` }}
      onClick={() => onOpenFile(node.path)}
      title={node.path}
    >
      <FileText size={14} className="mk-tree-icon" />
      <span className="mk-tree-name">{node.name}</span>
      <button
        type="button"
        className="mk-tree-del-btn"
        title="移至回收站"
        onClick={(e) => {
          e.stopPropagation();
          onDeleteNode(node.path);
        }}
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({ onJumpToOutline, onJumpToSearchMatch }) => {
  const { sidebarOpen, sidebarWidth, sidebarTab, setSidebarTab, setSidebarWidth } =
    useSettingsStore();

  const {
    rootPath,
    fileTree,
    tabs,
    activeTabId,
    activeLine,
    searchQuery,
    searchResults,
    isSearching,
    openFolderDialog,
    openFileDialog,
    openFileInTab,
    refreshFileTree,
    createNoteInWorkspace,
    deleteNodeInWorkspace,
    runSearch
  } = useWorkspaceStore();

  const [creatingNote, setCreatingNote] = useState(false);
  const [newNoteName, setNewNoteName] = useState('');

  const activeTab = tabs.find((t) => t.id === activeTabId);
  const outlineItems = useMemo(
    () => extractOutline(activeTab?.content ?? ''),
    [activeTab?.content]
  );

  // Determine active outline item from current scroll/cursor line
  const activeOutlineId = useMemo(() => {
    let current: string | null = null;
    for (const item of outlineItems) {
      if (item.line <= activeLine + 2) {
        current = item.id;
      } else {
        break;
      }
    }
    return current ?? outlineItems[0]?.id ?? null;
  }, [outlineItems, activeLine]);

  if (!sidebarOpen) return null;

  const minHeadingLevel =
    outlineItems.length > 0 ? Math.min(...outlineItems.map((i) => i.level)) : 1;

  const folderDisplayName = rootPath
    ? rootPath.replace(/\\/g, '/').split('/').filter(Boolean).pop() || rootPath
    : '';

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const initialW = sidebarWidth;

    const onMove = (moveEvt: MouseEvent) => {
      setSidebarWidth(initialW + (moveEvt.clientX - startX));
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rootPath || !newNoteName.trim()) {
      setCreatingNote(false);
      return;
    }
    await createNoteInWorkspace(rootPath, newNoteName.trim());
    setNewNoteName('');
    setCreatingNote(false);
  };

  return (
    <aside className="mk-sidebar" style={{ width: `${sidebarWidth}px` }}>
      <div className="mk-sidebar-tabs">
        <button
          type="button"
          className={`mk-sidebar-tab ${sidebarTab === 'files' ? 'is-active' : ''}`}
          onClick={() => setSidebarTab('files')}
        >
          <Folder size={14} />
          <span>文件</span>
        </button>
        <button
          type="button"
          className={`mk-sidebar-tab ${sidebarTab === 'outline' ? 'is-active' : ''}`}
          onClick={() => setSidebarTab('outline')}
        >
          <ListTree size={14} />
          <span>大纲</span>
        </button>
        <button
          type="button"
          className={`mk-sidebar-tab ${sidebarTab === 'search' ? 'is-active' : ''}`}
          onClick={() => setSidebarTab('search')}
        >
          <Search size={14} />
          <span>搜索</span>
        </button>
      </div>

      <div className="mk-sidebar-body">
        {/* FILES PANEL */}
        {sidebarTab === 'files' && (
          <div className="mk-files-panel">
            {!rootPath ? (
              <div className="mk-sidebar-empty">
                <FolderOpen size={30} className="mk-empty-icon" />
                <p>尚未打开本地笔记文件夹</p>
                <button
                  type="button"
                  className="mk-primary-btn"
                  onClick={() => void openFolderDialog()}
                >
                  打开文件夹
                </button>
                <button
                  type="button"
                  className="mk-secondary-btn"
                  onClick={() => void openFileDialog()}
                >
                  打开单个 Markdown 文件
                </button>
              </div>
            ) : (
              <>
                <div className="mk-workspace-header">
                  <span className="mk-workspace-name" title={rootPath}>
                    {folderDisplayName}
                  </span>
                  <div className="mk-workspace-actions">
                    <button
                      type="button"
                      className="mk-icon-btn-sm"
                      title="新建 Markdown 笔记"
                      onClick={() => setCreatingNote(true)}
                    >
                      <FilePlus2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="mk-icon-btn-sm"
                      title="刷新目录树"
                      onClick={() => void refreshFileTree()}
                    >
                      <RefreshCw size={13} />
                    </button>
                    <button
                      type="button"
                      className="mk-icon-btn-sm"
                      title="切换文件夹"
                      onClick={() => void openFolderDialog()}
                    >
                      <FolderOpen size={14} />
                    </button>
                  </div>
                </div>

                {creatingNote && (
                  <form className="mk-new-note-form" onSubmit={handleCreateSubmit}>
                    <input
                      type="text"
                      autoFocus
                      placeholder="输入笔记名称，回车创建…"
                      value={newNoteName}
                      onChange={(e) => setNewNoteName(e.target.value)}
                      onBlur={() => {
                        if (!newNoteName.trim()) setCreatingNote(false);
                      }}
                    />
                  </form>
                )}

                <div className="mk-tree-scroll">
                  {fileTree.length === 0 ? (
                    <div className="mk-muted-hint">该文件夹下暂无 .md 文档</div>
                  ) : (
                    fileTree.map((node) => (
                      <FileTreeBranch
                        key={node.path}
                        node={node}
                        activeFilePath={activeTab?.filePath ?? null}
                        onOpenFile={(p) => void openFileInTab(p)}
                        onDeleteNode={(p) => void deleteNodeInWorkspace(p)}
                      />
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* OUTLINE PANEL */}
        {sidebarTab === 'outline' && (
          <div className="mk-outline-panel">
            {outlineItems.length === 0 ? (
              <div className="mk-muted-hint">当前文档暂无标题大纲</div>
            ) : (
              <ul className="mk-outline-list">
                {outlineItems.map((item) => (
                  <li
                    key={item.id}
                    className={`mk-outline-item ${activeOutlineId === item.id ? 'is-active' : ''}`}
                    style={{
                      paddingLeft: `${12 + (item.level - minHeadingLevel) * 14}px`
                    }}
                    onClick={() => onJumpToOutline(item)}
                    title={item.text}
                  >
                    <span className={`mk-outline-text lvl-${item.level}`}>{item.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* SEARCH PANEL */}
        {sidebarTab === 'search' && (
          <div className="mk-search-panel">
            {!rootPath ? (
              <div className="mk-sidebar-empty">
                <Search size={28} className="mk-empty-icon" />
                <p>请先打开文件夹以进行全局搜索</p>
                <button
                  type="button"
                  className="mk-primary-btn"
                  onClick={() => void openFolderDialog()}
                >
                  打开文件夹
                </button>
              </div>
            ) : (
              <>
                <div className="mk-search-box">
                  <Search size={14} className="mk-search-box-icon" />
                  <input
                    type="text"
                    placeholder="搜索文件夹内所有笔记…"
                    value={searchQuery}
                    onChange={(e) => void runSearch(e.target.value)}
                  />
                </div>
                <div className="mk-search-results">
                  {isSearching && <div className="mk-muted-hint">正在检索…</div>}
                  {!isSearching && searchQuery.trim() && searchResults.length === 0 && (
                    <div className="mk-muted-hint">未找到匹配内容</div>
                  )}
                  {searchResults.map((match, idx) => (
                    <div
                      key={`${match.filePath}-${match.line}-${idx}`}
                      className="mk-search-item"
                      onClick={() => onJumpToSearchMatch(match.filePath, match.line)}
                    >
                      <div className="mk-search-item-head">
                        <span className="mk-search-file">{match.fileName}</span>
                        <span className="mk-search-line">L{match.line}</span>
                      </div>
                      <div className="mk-search-snippet">{match.lineText}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="mk-sidebar-resizer" onMouseDown={startResize} />
    </aside>
  );
};
