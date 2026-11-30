import React, { useMemo, useState } from 'react';
import {
  AlignCenterVertical,
  Code2,
  Eye,
  Focus,
  Lock,
  LockOpen
} from 'lucide-react';
import { computeDocumentStats } from '@shared/markdownUtils';
import { useSettingsStore } from '../store/useSettingsStore';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

export const StatusBar: React.FC = () => {
  const {
    sourceMode,
    readOnlyLock,
    focusMode,
    typewriterMode,
    toggleSourceMode,
    toggleReadOnlyLock,
    toggleFocusMode,
    toggleTypewriterMode
  } = useSettingsStore();

  const { tabs, activeTabId } = useWorkspaceStore();
  const [showStatsCard, setShowStatsCard] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId);
  const stats = useMemo(
    () => computeDocumentStats(activeTab?.content ?? ''),
    [activeTab?.content]
  );

  return (
    <footer className="mk-statusbar">
      <div className="mk-statusbar-left">
        <button
          type="button"
          className={`mk-status-btn ${sourceMode ? 'is-active' : ''}`}
          onClick={toggleSourceMode}
          disabled={readOnlyLock}
          title={
            readOnlyLock
              ? '当前处于阅读锁定，请先解锁再切换源码模式'
              : '切换源码模式 / 实时预览 (Ctrl+/)'
          }
        >
          {sourceMode ? <Eye size={13} /> : <Code2 size={13} />}
          <span>{sourceMode ? '退出源码' : '源码模式'}</span>
        </button>

        {activeTab?.filePath && (
          <span className="mk-status-filepath" title={activeTab.filePath}>
            {activeTab.filePath}
          </span>
        )}
      </div>

      <div className="mk-statusbar-right">
        {/* Reading Lock Toggle — Bridges Pure Reader & Live Editor */}
        <button
          type="button"
          className={`mk-status-btn mk-lock-toggle ${readOnlyLock ? 'is-locked' : ''}`}
          onClick={toggleReadOnlyLock}
          title={
            readOnlyLock
              ? '当前为纯净阅读锁定态：划选文字不展开语法、链接一键跳转。点击恢复实时编辑'
              : '开启阅读锁定：防止误改文档、划选复制不跳出底层 Markdown 标记'
          }
        >
          {readOnlyLock ? <Lock size={13} /> : <LockOpen size={13} />}
          <span>{readOnlyLock ? '阅读锁定' : '实时编辑'}</span>
        </button>

        <button
          type="button"
          className={`mk-status-btn ${focusMode ? 'is-active' : ''}`}
          onClick={toggleFocusMode}
          title="专注模式：淡化非当前段落 (F8)"
        >
          <Focus size={13} />
          <span>专注</span>
        </button>

        <button
          type="button"
          className={`mk-status-btn ${typewriterMode ? 'is-active' : ''}`}
          onClick={toggleTypewriterMode}
          title="打字机模式：光标保持垂直居中 (F9)"
        >
          <AlignCenterVertical size={13} />
          <span>打字机</span>
        </button>

        <div className="mk-stats-anchor">
          <button
            type="button"
            className="mk-status-btn"
            onClick={() => setShowStatsCard(!showStatsCard)}
            title="点击查看详细字数与阅读时长统计"
          >
            <span>
              {stats.words.toLocaleString()} 字 · 约 {stats.readingMinutes} 分钟
            </span>
          </button>

          {showStatsCard && (
            <div className="mk-stats-popover" onMouseLeave={() => setShowStatsCard(false)}>
              <div className="mk-stats-title">文档统计</div>
              <div className="mk-stats-row">
                <span>中英字词数</span>
                <strong>{stats.words.toLocaleString()}</strong>
              </div>
              <div className="mk-stats-row">
                <span>总字符数</span>
                <strong>{stats.characters.toLocaleString()}</strong>
              </div>
              <div className="mk-stats-row">
                <span>字符（不含空白）</span>
                <strong>{stats.charactersNoSpaces.toLocaleString()}</strong>
              </div>
              <div className="mk-stats-row">
                <span>总行数</span>
                <strong>{stats.lines.toLocaleString()}</strong>
              </div>
              <div className="mk-stats-row">
                <span>预计阅读时长</span>
                <strong>{stats.readingMinutes} 分钟</strong>
              </div>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
