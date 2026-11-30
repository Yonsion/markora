import { EditorView, WidgetType } from '@codemirror/view';
import hljs from 'highlight.js';
import katex from 'katex';
import type { OutlineItem } from '@shared/types';
import {
   parseGitHubCallout,
  resolveRenderableImageSrc,
  type ParsedCallout
} from '@shared/markdownUtils';
import type { EditorRuntimeConfig } from '../editorConfig';
import { getCachedMermaidSvg, renderMermaidDiagram } from '../mermaidRenderer';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Lightweight inline Markdown renderer used inside TableWidget cells and CalloutWidget bodies.
 */
export function renderInlineFragments(raw: string): string {
  let html = escapeHtml(raw);

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code class="mk-inline-code">$1</code>');

  // Inline math $...$
  html = html.replace(/(?<!\$)\$([^\s$][^$]*?)\$(?!\$)/g, (_m, tex: string) => {
    const decoded = tex
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
    return katex.renderToString(decoded, { displayMode: false, throwOnError: false });
  });

  // Bold, Italic, Underline, Strikethrough, Highlight, Sup, Sub, Link
  html = html
    .replace(/&lt;u&gt;(.+?)&lt;\/u&gt;/gi, '<u class="mk-underline">$1</u>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>')
    .replace(/==(.+?)==/g, '<mark class="mk-highlight">$1</mark>')
    .replace(/\^([^\s^]+)\^/g, '<sup>$1</sup>')
    .replace(/~([^\s~]+)~/g, '<sub>$1</sub>')
    .replace(/\[\^([^\]]+)\]/g, '<sup class="mk-fn-badge">[$1]</sup>')
    .replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      '<a class="mk-link" href="$2" data-href="$2">$1</a>'
    );

  return html;
}

function focusEditorAt(view: EditorView, pos: number): void {
  const safePos = Math.max(0, Math.min(pos, view.state.doc.length));
  view.dispatch({
    selection: { anchor: safePos },
    scrollIntoView: false
  });
  view.focus();
}

export class HorizontalRuleWidget extends WidgetType {
  constructor(
    private readonly pos: number,
    private readonly readOnlyLock: boolean
  ) {
    super();
  }

  eq(other: HorizontalRuleWidget): boolean {
    return this.pos === other.pos && this.readOnlyLock === other.readOnlyLock;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mk-hr-wrap';
    const hr = document.createElement('hr');
    hr.className = 'mk-hr';
    wrap.appendChild(hr);
    if (!this.readOnlyLock) {
      wrap.addEventListener('click', (e) => {
        e.preventDefault();
        focusEditorAt(view, this.pos);
      });
    }
    return wrap;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

export class TaskCheckboxWidget extends WidgetType {
  constructor(
    private readonly checked: boolean,
    private readonly bracketFrom: number,
    private readonly bracketTo: number,
    private readonly readOnlyLock: boolean
  ) {
    super();
  }

  eq(other: TaskCheckboxWidget): boolean {
    return (
      this.checked === other.checked &&
      this.bracketFrom === other.bracketFrom &&
      this.readOnlyLock === other.readOnlyLock
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'mk-task-checkbox';
    input.checked = this.checked;
    input.disabled = this.readOnlyLock;

    input.addEventListener('mousedown', (e) => {
      e.stopPropagation();
    });

    input.addEventListener('change', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.readOnlyLock) return;
      const replacement = this.checked ? '[ ]' : '[x]';
      view.dispatch({
        changes: { from: this.bracketFrom, to: this.bracketTo, insert: replacement }
      });
    });

    return input;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

export class InlineMathWidget extends WidgetType {
  constructor(
    private readonly tex: string,
    private readonly editPos: number,
    private readonly readOnlyLock: boolean
  ) {
    super();
  }

  eq(other: InlineMathWidget): boolean {
    return (
      this.tex === other.tex &&
      this.editPos === other.editPos &&
      this.readOnlyLock === other.readOnlyLock
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const span = document.createElement('span');
    span.className = 'mk-math-inline';
    span.innerHTML = katex.renderToString(this.tex, {
      displayMode: false,
      throwOnError: false
    });
    if (!this.readOnlyLock) {
      span.title = '点击编辑 LaTeX 公式';
      span.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        focusEditorAt(view, this.editPos);
      });
    }
    return span;
  }

  ignoreEvent(): boolean {
    return !this.readOnlyLock;
  }
}

export class DisplayMathWidget extends WidgetType {
  constructor(
    private readonly tex: string,
    private readonly editPos: number,
    private readonly readOnlyLock: boolean
  ) {
    super();
  }

  eq(other: DisplayMathWidget): boolean {
    return (
      this.tex === other.tex &&
      this.editPos === other.editPos &&
      this.readOnlyLock === other.readOnlyLock
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const container = document.createElement('div');
    container.className = 'mk-math-block-widget';
    container.innerHTML = katex.renderToString(this.tex.trim(), {
      displayMode: true,
      throwOnError: false
    });
    if (!this.readOnlyLock) {
      container.title = '点击编辑块级公式';
      container.addEventListener('click', (e) => {
        e.preventDefault();
        focusEditorAt(view, this.editPos);
      });
    }
    return container;
  }

  ignoreEvent(): boolean {
    return !this.readOnlyLock;
  }
}

export class FrontmatterWidget extends WidgetType {
  constructor(
    private readonly rawYaml: string,
    private readonly editPos: number,
    private readonly readOnlyLock: boolean
  ) {
    super();
  }

  eq(other: FrontmatterWidget): boolean {
    return (
      this.rawYaml === other.rawYaml &&
      this.editPos === other.editPos &&
      this.readOnlyLock === other.readOnlyLock
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'mk-frontmatter-widget';

    const lines = this.rawYaml
      .replace(/^---\r?\n?/, '')
      .replace(/\r?\n?(---|\.\.\.)\s*$/, '')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);

    if (lines.length === 0) {
      wrap.textContent = 'YAML Frontmatter';
    } else {
      for (const line of lines) {
        const idx = line.indexOf(':');
        const pill = document.createElement('span');
        pill.className = 'mk-fm-pill';
        if (idx > 0) {
          const key = line.slice(0, idx).trim();
          const val = line.slice(idx + 1).trim();
          pill.innerHTML = `<span class="mk-fm-key">${escapeHtml(key)}</span><span class="mk-fm-val">${escapeHtml(val)}</span>`;
        } else {
          pill.textContent = line.trim();
        }
        wrap.appendChild(pill);
      }
    }

    if (!this.readOnlyLock) {
      wrap.title = '点击编辑 Frontmatter 元数据';
      wrap.addEventListener('click', (e) => {
        e.preventDefault();
        focusEditorAt(view, this.editPos);
      });
    }
    return wrap;
  }

  ignoreEvent(): boolean {
    return !this.readOnlyLock;
  }
}

export class TOCWidget extends WidgetType {
  constructor(
    private readonly items: OutlineItem[],
    private readonly config: EditorRuntimeConfig
  ) {
    super();
  }

  eq(other: TOCWidget): boolean {
    if (this.items.length !== other.items.length) return false;
    return this.items.every(
      (it, idx) =>
        it.level === other.items[idx].level &&
        it.text === other.items[idx].text &&
        it.from === other.items[idx].from
    );
  }

  toDOM(): HTMLElement {
    const nav = document.createElement('nav');
    nav.className = 'mk-toc-widget';

    const header = document.createElement('div');
    header.className = 'mk-toc-title';
    header.textContent = '目录（Table of Contents）';
    nav.appendChild(header);

    if (this.items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'mk-toc-empty';
      empty.textContent = '当前文档暂无标题';
      nav.appendChild(empty);
      return nav;
    }

    const minLevel = Math.min(...this.items.map((i) => i.level));
    const list = document.createElement('ul');
    list.className = 'mk-toc-list';

    for (const item of this.items) {
      const li = document.createElement('li');
      li.className = 'mk-toc-item';
      li.style.paddingLeft = `${(item.level - minLevel) * 18}px`;

      const link = document.createElement('a');
      link.href = '#';
      link.textContent = item.text;
      link.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.config.onJumpToPos(item.from);
      });
      li.appendChild(link);
      list.appendChild(li);
    }

    nav.appendChild(list);
    return nav;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

export class ImageWidget extends WidgetType {
  constructor(
    private readonly alt: string,
    private readonly rawSrc: string,
    private readonly editPos: number,
    private readonly config: EditorRuntimeConfig
  ) {
    super();
  }

  eq(other: ImageWidget): boolean {
    return (
      this.alt === other.alt &&
      this.rawSrc === other.rawSrc &&
      this.editPos === other.editPos &&
      this.config.markdownFilePath === other.config.markdownFilePath &&
      this.config.readOnlyLock === other.config.readOnlyLock
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const figure = document.createElement('figure');
    figure.className = 'mk-image-widget';

    const resolvedSrc = resolveRenderableImageSrc(this.rawSrc, this.config.markdownFilePath);

    const imgWrap = document.createElement('div');
    imgWrap.className = 'mk-image-inner';

    const img = document.createElement('img');
    img.src = resolvedSrc;
    img.alt = this.alt;
    img.loading = 'lazy';
    img.title = '点击放大查看图片';

    img.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.config.onOpenLightbox(resolvedSrc, this.alt);
    });

    img.addEventListener('error', () => {
      imgWrap.classList.add('mk-image-broken');
      const fallback = document.createElement('div');
      fallback.className = 'mk-image-error-msg';
      fallback.textContent = `无法加载图片：${this.rawSrc}`;
      if (!this.config.readOnlyLock) {
        fallback.addEventListener('click', () => focusEditorAt(view, this.editPos));
      }
      img.replaceWith(fallback);
    });

    imgWrap.appendChild(img);

    if (!this.config.readOnlyLock) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'mk-widget-floating-btn';
      editBtn.textContent = '编辑语法';
      editBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        focusEditorAt(view, this.editPos);
      });
      imgWrap.appendChild(editBtn);
    }

    figure.appendChild(imgWrap);

    if (this.alt.trim()) {
      const caption = document.createElement('figcaption');
      caption.className = 'mk-image-caption';
      caption.textContent = this.alt;
      figure.appendChild(caption);
    }

    return figure;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

export class CodeAndMermaidWidget extends WidgetType {
  constructor(
    private readonly lang: string,
    private readonly code: string,
    private readonly blockFrom: number,
    private readonly config: EditorRuntimeConfig
  ) {
    super();
  }

  eq(other: CodeAndMermaidWidget): boolean {
    return (
      this.lang === other.lang &&
      this.code === other.code &&
      this.blockFrom === other.blockFrom &&
      this.config.readOnlyLock === other.config.readOnlyLock &&
      this.config.themeName === other.config.themeName
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const normalizedLang = this.lang.trim().toLowerCase();

    if (normalizedLang === 'mermaid') {
      return this.renderMermaidCard(view);
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'mk-code-card';

    const header = document.createElement('div');
    header.className = 'mk-code-header';

    const langLabel = document.createElement('span');
    langLabel.className = 'mk-code-lang';
    langLabel.textContent = normalizedLang || 'text';
    header.appendChild(langLabel);

    const actions = document.createElement('div');
    actions.className = 'mk-code-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'mk-code-btn';
    copyBtn.textContent = '复制';
    copyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      navigator.clipboard.writeText(this.code).then(() => {
        copyBtn.textContent = '已复制 ✓';
        setTimeout(() => {
          copyBtn.textContent = '复制';
        }, 1500);
      });
    });
    actions.appendChild(copyBtn);

    if (!this.config.readOnlyLock) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'mk-code-btn';
      editBtn.textContent = '编辑';
      editBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const firstCodeLine = view.state.doc.lineAt(this.blockFrom).to + 1;
        focusEditorAt(view, firstCodeLine);
      });
      actions.appendChild(editBtn);
    }

    header.appendChild(actions);
    wrapper.appendChild(header);

    const pre = document.createElement('pre');
    pre.className = 'mk-code-pre hljs';
    const codeEl = document.createElement('code');

    if (normalizedLang && hljs.getLanguage(normalizedLang)) {
      try {
        codeEl.innerHTML = hljs.highlight(this.code, {
          language: normalizedLang,
          ignoreIllegals: true
        }).value;
      } catch {
        codeEl.textContent = this.code;
      }
    } else {
      codeEl.textContent = this.code;
    }

    pre.appendChild(codeEl);

    if (!this.config.readOnlyLock) {
      pre.addEventListener('click', (e) => {
        // Allow user to drag-select text without jumping into raw mode
        const sel = window.getSelection();
        if (sel && sel.toString().length > 0) return;
        e.preventDefault();
        const firstCodeLine = view.state.doc.lineAt(this.blockFrom).to + 1;
        focusEditorAt(view, firstCodeLine);
      });
    }

    wrapper.appendChild(pre);
    return wrapper;
  }

  private renderMermaidCard(view: EditorView): HTMLElement {
    const card = document.createElement('div');
    card.className = 'mk-mermaid-card';

    if (!this.config.readOnlyLock) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'mk-widget-floating-btn';
      editBtn.textContent = '编辑 Mermaid';
      editBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const firstCodeLine = view.state.doc.lineAt(this.blockFrom).to + 1;
        focusEditorAt(view, firstCodeLine);
      });
      card.appendChild(editBtn);
    }

    const stage = document.createElement('div');
    stage.className = 'mk-mermaid-stage';

    const cached = getCachedMermaidSvg(this.code, this.config.themeName);
    if (cached) {
      stage.innerHTML = cached;
    } else {
      stage.innerHTML = '<div class="mk-mermaid-loading">正在渲染图表…</div>';
      renderMermaidDiagram(this.code, this.config.themeName)
        .then((svg) => {
          if (stage.isConnected) {
            stage.innerHTML = svg;
          }
        })
        .catch((err) => {
          if (stage.isConnected) {
            stage.innerHTML = `<div class="mk-mermaid-error">Mermaid 语法错误：${escapeHtml(err instanceof Error ? err.message : String(err))}</div>`;
          }
        });
    }

    if (!this.config.readOnlyLock) {
      stage.addEventListener('dblclick', (e) => {
        e.preventDefault();
        const firstCodeLine = view.state.doc.lineAt(this.blockFrom).to + 1;
        focusEditorAt(view, firstCodeLine);
      });
    }

    card.appendChild(stage);
    return card;
  }

  ignoreEvent(): boolean {
    return this.config.readOnlyLock ? false : true;
  }
}

export class CalloutWidget extends WidgetType {
  constructor(
    private readonly callout: ParsedCallout,
    private readonly editPos: number,
    private readonly config: EditorRuntimeConfig
  ) {
    super();
  }

  eq(other: CalloutWidget): boolean {
    return (
      this.callout.type === other.callout.type &&
      this.callout.title === other.callout.title &&
      this.callout.bodyLines.join('\n') === other.callout.bodyLines.join('\n') &&
      this.config.readOnlyLock === other.config.readOnlyLock
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const box = document.createElement('div');
    box.className = `mk-callout-widget mk-callout-${this.callout.type.toLowerCase()}`;

    const icons: Record<ParsedCallout['type'], string> = {
      NOTE: 'ℹ️',
      TIP: '💡',
      IMPORTANT: '📌',
      WARNING: '⚠️',
      CAUTION: '🚨'
    };

    const header = document.createElement('div');
    header.className = 'mk-callout-header';
    header.innerHTML = `<span class="mk-callout-icon">${icons[this.callout.type]}</span><span>${escapeHtml(this.callout.title)}</span>`;
    box.appendChild(header);

    const body = document.createElement('div');
    body.className = 'mk-callout-content';
    body.innerHTML = this.callout.bodyLines
      .map((line) => (line.trim() ? `<p>${renderInlineFragments(line)}</p>` : ''))
      .join('');
    box.appendChild(body);

    body.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const anchor = target.closest('a[data-href]') as HTMLAnchorElement | null;
      if (anchor) {
        e.preventDefault();
        e.stopPropagation();
        this.config.onNavigateLink(anchor.dataset.href || '');
        return;
      }
      if (!this.config.readOnlyLock) {
        const sel = window.getSelection();
        if (sel && sel.toString().length > 0) return;
        focusEditorAt(view, this.editPos);
      }
    });

    if (!this.config.readOnlyLock) {
      header.style.cursor = 'pointer';
      header.addEventListener('click', () => focusEditorAt(view, this.editPos));
    }

    return box;
  }

  ignoreEvent(): boolean {
    return this.config.readOnlyLock ? false : true;
  }
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (trimmed[i] === '|') {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += trimmed[i];
    }
  }
  cells.push(cur.trim());
  return cells;
}

export class TableWidget extends WidgetType {
  constructor(
    private readonly rawTable: string,
    private readonly blockFrom: number,
    private readonly blockTo: number,
    private readonly config: EditorRuntimeConfig
  ) {
    super();
  }

  eq(other: TableWidget): boolean {
    return (
      this.rawTable === other.rawTable &&
      this.blockFrom === other.blockFrom &&
      this.config.readOnlyLock === other.config.readOnlyLock
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const container = document.createElement('div');
    container.className = 'mk-table-widget-wrap';

    const lines = this.rawTable.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      container.textContent = this.rawTable;
      return container;
    }

    const headers = splitTableRow(lines[0]);
    const alignTokens = splitTableRow(lines[1]);
    const alignments = headers.map((_, idx) => {
      const t = (alignTokens[idx] || '').trim();
      if (t.startsWith(':') && t.endsWith(':')) return 'center';
      if (t.endsWith(':')) return 'right';
      return 'left';
    });

    const table = document.createElement('table');
    table.className = 'mk-rendered-table';

    const thead = document.createElement('thead');
    const headTr = document.createElement('tr');
    headers.forEach((cell, colIdx) => {
      const th = document.createElement('th');
      th.style.textAlign = alignments[colIdx];
      th.innerHTML = renderInlineFragments(cell);
      if (!this.config.readOnlyLock) {
        th.addEventListener('click', (e) => {
          if (this.handleInnerLinkClick(e)) return;
          const sel = window.getSelection();
          if (sel && sel.toString().length > 0) return;
          focusEditorAt(view, this.blockFrom + 2);
        });
      } else {
        th.addEventListener('click', (e) => this.handleInnerLinkClick(e));
      }
      headTr.appendChild(th);
    });
    thead.appendChild(headTr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    const startLineNum = view.state.doc.lineAt(this.blockFrom).number;

    for (let r = 2; r < lines.length; r++) {
      const rowCells = splitTableRow(lines[r]);
      const tr = document.createElement('tr');
      headers.forEach((_, colIdx) => {
        const td = document.createElement('td');
        td.style.textAlign = alignments[colIdx];
        td.innerHTML = renderInlineFragments(rowCells[colIdx] ?? '');
        if (!this.config.readOnlyLock) {
          td.addEventListener('click', (e) => {
            if (this.handleInnerLinkClick(e)) return;
            const sel = window.getSelection();
            if (sel && sel.toString().length > 0) return;
            const targetLineNumber = Math.min(view.state.doc.lines, startLineNum + r);
            const docLine = view.state.doc.line(targetLineNumber);
            focusEditorAt(view, docLine.from + 2);
          });
        } else {
          td.addEventListener('click', (e) => this.handleInnerLinkClick(e));
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    container.appendChild(table);

    if (!this.config.readOnlyLock) {
      const toolbar = document.createElement('div');
      toolbar.className = 'mk-table-toolbar';

      const addRowBtn = document.createElement('button');
      addRowBtn.type = 'button';
      addRowBtn.className = 'mk-table-tool-btn';
      addRowBtn.textContent = '+ 新增行';
      addRowBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const emptyRow = `\n| ${headers.map(() => '   ').join(' | ')} |`;
        view.dispatch({
          changes: { from: this.blockTo, to: this.blockTo, insert: emptyRow },
          selection: { anchor: this.blockTo + 3 }
        });
        view.focus();
      });

      const addColBtn = document.createElement('button');
      addColBtn.type = 'button';
      addColBtn.className = 'mk-table-tool-btn';
      addColBtn.textContent = '+ 新增列';
      addColBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const updatedLines = lines.map((line, idx) => {
          const base = line.trim().endsWith('|') ? line.trim() : `${line.trim()} |`;
          if (idx === 0) return `${base} 新列 |`;
          if (idx === 1) return `${base} --- |`;
          return `${base}  |`;
        });
        view.dispatch({
          changes: { from: this.blockFrom, to: this.blockTo, insert: updatedLines.join('\n') }
        });
      });

      const rawBtn = document.createElement('button');
      rawBtn.type = 'button';
      rawBtn.className = 'mk-table-tool-btn';
      rawBtn.textContent = '编辑源码';
      rawBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        focusEditorAt(view, this.blockFrom + 2);
      });

      toolbar.append(addRowBtn, addColBtn, rawBtn);
      container.appendChild(toolbar);
    }

    return container;
  }

  private handleInnerLinkClick(e: MouseEvent): boolean {
    const target = e.target as HTMLElement;
    const anchor = target.closest('a[data-href]') as HTMLAnchorElement | null;
    if (anchor) {
      e.preventDefault();
      e.stopPropagation();
      this.config.onNavigateLink(anchor.dataset.href || '');
      return true;
    }
    return false;
  }

  ignoreEvent(): boolean {
    return this.config.readOnlyLock ? false : true;
  }
}

export class FootnoteRefWidget extends WidgetType {
  constructor(
    private readonly fnId: string,
    private readonly editPos: number,
    private readonly readOnlyLock: boolean
  ) {
    super();
  }

  eq(other: FootnoteRefWidget): boolean {
    return this.fnId === other.fnId && this.readOnlyLock === other.readOnlyLock;
  }

  toDOM(view: EditorView): HTMLElement {
    const sup = document.createElement('sup');
    sup.className = 'mk-fn-badge';
    sup.textContent = `[${this.fnId}]`;
    sup.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.readOnlyLock) {
        // Jump to footnote definition `[^id]:` if present in doc
        const text = view.state.doc.toString();
        const escaped = this.fnId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const defRegex = new RegExp(`^\\[\\^${escaped}\\]:`, 'm');
        const match = defRegex.exec(text);
        if (match) {
          view.dispatch({
            effects: EditorView.scrollIntoView(match.index, { y: 'center' })
          });
        }
      } else {
        focusEditorAt(view, this.editPos);
      }
    });
    return sup;
  }

  ignoreEvent(): boolean {
    return true;
  }
}
