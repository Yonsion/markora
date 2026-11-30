import { StateField, type Extension, type Range } from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  scrollPastEnd
} from '@codemirror/view';
import type { ImageFolderRule } from '@shared/types';
import { editorRuntimeConfigFacet } from './editorConfig';

/**
 * Focus Mode: Dims all lines outside the currently active paragraph block.
 */
function buildFocusDecorations(viewState: EditorView['state']): DecorationSet {
  const doc = viewState.doc;
  const head = viewState.selection.main.head;
  const activeLineNum = doc.lineAt(head).number;

  // Expand to contiguous non-empty lines forming the active paragraph/block
  let startPara = activeLineNum;
  while (startPara > 1 && doc.line(startPara - 1).text.trim().length > 0) {
    startPara--;
  }
  let endPara = activeLineNum;
  while (endPara < doc.lines && doc.line(endPara + 1).text.trim().length > 0) {
    endPara++;
  }

  const decos: Range<Decoration>[] = [];
  for (let l = 1; l <= doc.lines; l++) {
    if (l < startPara || l > endPara) {
      decos.push(Decoration.line({ class: 'cm-mk-focus-dimmed' }).range(doc.line(l).from));
    } else {
      decos.push(Decoration.line({ class: 'cm-mk-focus-active' }).range(doc.line(l).from));
    }
  }
  return Decoration.set(decos, true);
}

export const focusModeField = StateField.define<DecorationSet>({
  create(state) {
    return buildFocusDecorations(state);
  },
  update(prev, tr) {
    if (tr.docChanged || tr.selection) {
      return buildFocusDecorations(tr.state);
    }
    return prev;
  },
  provide: (f) => EditorView.decorations.from(f)
});

/**
 * Typewriter Mode: Keeps the active editing cursor centered vertically in the viewport.
 */
export function createTypewriterExtension(): Extension {
  let rafId: number | null = null;
  return [
    scrollPastEnd(),
    EditorView.updateListener.of((update) => {
      if (update.docChanged || update.selectionSet) {
        if (rafId !== null) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          rafId = null;
          const head = update.state.selection.main.head;
          update.view.dispatch({
            effects: EditorView.scrollIntoView(head, { y: 'center' })
          });
        });
      }
    })
  ];
}

function toggleInlineWrap(view: EditorView, marker: string): boolean {
  if (view.state.readOnly) return false;
  const { from, to } = view.state.selection.main;
  const len = marker.length;
  const before = view.state.doc.sliceString(Math.max(0, from - len), from);
  const after = view.state.doc.sliceString(to, Math.min(view.state.doc.length, to + len));

  if (before === marker && after === marker) {
    view.dispatch({
      changes: [
        { from: from - len, to: from, insert: '' },
        { from: to, to: to + len, insert: '' }
      ],
      selection: { anchor: from - len, head: to - len }
    });
    return true;
  }

  const selected = view.state.doc.sliceString(from, to);
  view.dispatch({
    changes: { from, to, insert: `${marker}${selected}${marker}` },
    selection: { anchor: from + len, head: to + len }
  });
  return true;
}

function setHeadingLevel(view: EditorView, level: number): boolean {
  if (view.state.readOnly) return false;
  const line = view.state.doc.lineAt(view.state.selection.main.head);
  const match = line.text.match(/^(#{1,6})\s+/);
  const targetPrefix = `${'#'.repeat(level)} `;

  if (match) {
    if (match[1].length === level) {
      // Toggle off heading back to paragraph
      view.dispatch({
        changes: { from: line.from, to: line.from + match[0].length, insert: '' }
      });
    } else {
      view.dispatch({
        changes: { from: line.from, to: line.from + match[0].length, insert: targetPrefix }
      });
    }
  } else {
    view.dispatch({
      changes: { from: line.from, to: line.from, insert: targetPrefix },
      selection: { anchor: view.state.selection.main.head + targetPrefix.length }
    });
  }
  return true;
}

export const typoraFormattingKeymap = keymap.of([
  { key: 'Mod-b', run: (v) => toggleInlineWrap(v, '**') },
  { key: 'Mod-i', run: (v) => toggleInlineWrap(v, '*') },
  {
    key: 'Mod-u',
    run: (view) => {
      if (view.state.readOnly) return false;
      const { from, to } = view.state.selection.main;
      const before = view.state.doc.sliceString(Math.max(0, from - 3), from);
      const after = view.state.doc.sliceString(to, Math.min(view.state.doc.length, to + 4));
      if (before.toLowerCase() === '<u>' && after.toLowerCase() === '</u>') {
        view.dispatch({
          changes: [
            { from: from - 3, to: from, insert: '' },
            { from: to, to: to + 4, insert: '' }
          ],
          selection: { anchor: from - 3, head: to - 3 }
        });
        return true;
      }
      const selected = view.state.doc.sliceString(from, to);
      view.dispatch({
        changes: { from, to, insert: `<u>${selected}</u>` },
        selection: { anchor: from + 3, head: to + 3 }
      });
      return true;
    }
  },
  { key: 'Mod-Shift-h', run: (v) => toggleInlineWrap(v, '==') },
  {
    key: 'Mod-0',
    run: (view) => {
      if (view.state.readOnly) return false;
      const line = view.state.doc.lineAt(view.state.selection.main.head);
      const match = line.text.match(/^(#{1,6})\s+/);
      if (match) {
        view.dispatch({
          changes: { from: line.from, to: line.from + match[0].length, insert: '' }
        });
      }
      return true;
    }
  },
  {
    key: 'Mod-k',
    run: (view) => {
      if (view.state.readOnly) return false;
      const { from, to } = view.state.selection.main;
      const selected = view.state.doc.sliceString(from, to) || '链接文字';
      const insert = `[${selected}](https://)`;
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + selected.length + 3, head: from + insert.length - 1 }
      });
      return true;
    }
  },
  {
    key: 'Mod-Shift-k',
    run: (view) => {
      if (view.state.readOnly) return false;
      const { from, to } = view.state.selection.main;
      const selected = view.state.doc.sliceString(from, to);
      const insert = `\n\`\`\`\n${selected}\n\`\`\`\n`;
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + 4 }
      });
      return true;
    }
  },
  {
    key: 'Mod-Shift-m',
    run: (view) => {
      if (view.state.readOnly) return false;
      const { from, to } = view.state.selection.main;
      const selected = view.state.doc.sliceString(from, to);
      const insert = `\n$$\n${selected}\n$$\n`;
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + 4 }
      });
      return true;
    }
  },
  { key: 'Mod-1', run: (v) => setHeadingLevel(v, 1) },
  { key: 'Mod-2', run: (v) => setHeadingLevel(v, 2) },
  { key: 'Mod-3', run: (v) => setHeadingLevel(v, 3) },
  { key: 'Mod-4', run: (v) => setHeadingLevel(v, 4) },
  { key: 'Mod-5', run: (v) => setHeadingLevel(v, 5) },
  { key: 'Mod-6', run: (v) => setHeadingLevel(v, 6) }
]);

/**
 * Handles link clicks (single-click in Read-Only Lock, Ctrl/Meta+Click when editable)
 * and intercepts pasted/dropped images to save into `./<doc>.assets/`.
 */
export function createInteractionAndAssetExtension(params: {
  getWorkspaceRoot: () => string | null;
  getImageRule: () => ImageFolderRule;
}): Extension {
  async function saveAndInsertImageFile(file: File, view: EditorView, insertPos?: number) {
    const config = view.state.facet(editorRuntimeConfigFacet);
    if (config.readOnlyLock) return;

    const arrayBuffer = await file.arrayBuffer();
    const res = await window.electronAPI.saveImageAsset({
      markdownFilePath: config.markdownFilePath,
      workspaceRoot: params.getWorkspaceRoot(),
      rule: params.getImageRule(),
      imageBytes: new Uint8Array(arrayBuffer),
      mimeType: file.type || 'image/png',
      originalName: file.name
    });

    if (res.success && res.relativePath) {
      const alt = file.name ? file.name.replace(/\.[^.]+$/, '') : 'image';
      const mdImage = `![${alt}](${res.relativePath})`;
      const pos = insertPos ?? view.state.selection.main.head;
      view.dispatch({
        changes: { from: pos, to: pos, insert: mdImage },
        selection: { anchor: pos + mdImage.length }
      });
    }
  }

  return EditorView.domEventHandlers({
    click(event, view) {
      const target = event.target as HTMLElement | null;
      if (!target) return false;
      const linkSpan = target.closest('.cm-mk-link') as HTMLElement | null;
      if (!linkSpan) return false;

      const config = view.state.facet(editorRuntimeConfigFacet);
      const shouldOpen = config.readOnlyLock || event.ctrlKey || event.metaKey;
      if (shouldOpen) {
        const href = linkSpan.getAttribute('data-href');
        if (href) {
          event.preventDefault();
          config.onNavigateLink(href);
          return true;
        }
      }
      return false;
    },

    paste(event, view) {
      const config = view.state.facet(editorRuntimeConfigFacet);
      if (config.readOnlyLock) return false;

      const items = event.clipboardData?.items;
      if (!items) return false;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void saveAndInsertImageFile(file, view);
            return true;
          }
        }
      }
      return false;
    },

    drop(event, view) {
      const config = view.state.facet(editorRuntimeConfigFacet);
      if (config.readOnlyLock) return false;

      const files = event.dataTransfer?.files;
      if (!files || files.length === 0) return false;

      const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length > 0) {
        event.preventDefault();
        const dropPos = view.posAtCoords({ x: event.clientX, y: event.clientY }) ?? undefined;
        for (const imgFile of imageFiles) {
          void saveAndInsertImageFile(imgFile, view, dropPos);
        }
        return true;
      }
      return false;
    }
  });
}
