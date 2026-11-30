import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { Compartment, EditorState } from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightActiveLine,
  keymap,
  lineNumbers
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';
import type { ImageFolderRule, ThemeName } from '@shared/types';
import { createMarkdownLanguageSupport } from './markdownExtensions';
import { editorRuntimeConfigFacet } from './editorConfig';
import { livePreviewField } from './livePreviewField';
import {
  createInteractionAndAssetExtension,
  createTypewriterExtension,
  focusModeField,
  typoraFormattingKeymap
} from './auxiliaryModes';
import {
  executeFormatCommand,
  insertMarkdownTable,
  inspectActiveFormat,
  type ActiveFormatState,
  type FormatCommandId
} from './editorCommands';

export interface MarkdownEditorHandle {
  scrollToPos: (pos: number) => void;
  scrollToLine: (lineNumber: number) => void;
  focus: () => void;
  runCommand: (cmd: FormatCommandId) => void;
  insertTable: (rows: number, cols: number) => void;
  insertPickedImage: () => Promise<void>;
}

interface MarkdownEditorProps {
  tabId: string;
  content: string;
  markdownFilePath: string | null;
  workspaceRoot: string | null;
  themeName: ThemeName;
  sourceMode: boolean;
  readOnlyLock: boolean;
  focusMode: boolean;
  typewriterMode: boolean;
  imageFolderRule: ImageFolderRule;
  fontSize: number;
  onChange: (newContent: string) => void;
  onActiveLineChange: (lineNumber: number) => void;
  onFormatStateChange: (state: ActiveFormatState) => void;
  onRequestContextMenu: (coords: { x: number; y: number }) => void;
  onOpenLightbox: (src: string, alt: string) => void;
  onNavigateLink: (href: string) => void;
}

export const MarkdownEditor = React.forwardRef<MarkdownEditorHandle, MarkdownEditorProps>(
  function MarkdownEditor(props, ref) {
    const {
      tabId,
      content,
      markdownFilePath,
      workspaceRoot,
      themeName,
      sourceMode,
      readOnlyLock,
      focusMode,
      typewriterMode,
      imageFolderRule,
      fontSize,
      onChange,
      onActiveLineChange,
      onFormatStateChange,
      onRequestContextMenu,
      onOpenLightbox,
      onNavigateLink
    } = props;

    const hostRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);

    const callbacksRef = useRef({
      onChange,
      onActiveLineChange,
      onFormatStateChange,
      onRequestContextMenu,
      onOpenLightbox,
      onNavigateLink,
      markdownFilePath,
      workspaceRoot,
      imageFolderRule,
      readOnlyLock
    });
    callbacksRef.current = {
      onChange,
      onActiveLineChange,
      onFormatStateChange,
      onRequestContextMenu,
      onOpenLightbox,
      onNavigateLink,
      markdownFilePath,
      workspaceRoot,
      imageFolderRule,
      readOnlyLock
    };

    const compartmentsRef = useRef({
      runtimeConfig: new Compartment(),
      mode: new Compartment(),
      readOnly: new Compartment(),
      focus: new Compartment(),
      typewriter: new Compartment()
    });

    const scrollToPos = (pos: number) => {
      const view = viewRef.current;
      if (!view) return;
      const clamped = Math.max(0, Math.min(pos, view.state.doc.length));
      view.dispatch({
        selection: callbacksRef.current.readOnlyLock ? undefined : { anchor: clamped },
        effects: EditorView.scrollIntoView(clamped, { y: 'start', yMargin: 36 })
      });
    };

    const scrollToLine = (lineNumber: number) => {
      const view = viewRef.current;
      if (!view) return;
      const safeLine = Math.max(1, Math.min(lineNumber, view.state.doc.lines));
      const lineObj = view.state.doc.line(safeLine);
      scrollToPos(lineObj.from);
    };

    const insertPickedImage = async () => {
      const view = viewRef.current;
      if (!view || callbacksRef.current.readOnlyLock) return;
      const res = await window.electronAPI.pickAndSaveImage({
        markdownFilePath: callbacksRef.current.markdownFilePath,
        workspaceRoot: callbacksRef.current.workspaceRoot,
        rule: callbacksRef.current.imageFolderRule
      });
      if (res?.success && res.relativePath) {
        const pos = view.state.selection.main.head;
        const nameStem =
          res.relativePath
            .split('/')
            .pop()
            ?.replace(/\.[^.]+$/, '') || '图片';
        const decodedAlt = (() => {
          try {
            return decodeURIComponent(nameStem);
          } catch {
            return nameStem;
          }
        })();
        const mdImg = `![${decodedAlt}](${res.relativePath})`;
        view.dispatch({
          changes: { from: pos, to: pos, insert: mdImg },
          selection: { anchor: pos + mdImg.length }
        });
        view.focus();
      }
    };

    useImperativeHandle(ref, () => ({
      scrollToPos,
      scrollToLine,
      focus: () => viewRef.current?.focus(),
      runCommand: (cmd: FormatCommandId) => {
        if (viewRef.current) {
          executeFormatCommand(viewRef.current, cmd);
          callbacksRef.current.onFormatStateChange(inspectActiveFormat(viewRef.current));
        }
      },
      insertTable: (rows: number, cols: number) => {
        if (viewRef.current) {
          insertMarkdownTable(viewRef.current, rows, cols);
        }
      },
      insertPickedImage
    }));

    useEffect(() => {
      if (!hostRef.current) return;
      const comps = compartmentsRef.current;
      const fmMatch = content.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/);
      const initialAnchor = fmMatch ? Math.min(fmMatch[0].length, content.length) : 0;

      const state = EditorState.create({
        doc: content,
        selection: { anchor: initialAnchor },
        extensions: [
          history(),
          drawSelection(),
          EditorView.lineWrapping,
          highlightSelectionMatches(),
          syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
          createMarkdownLanguageSupport(),
          typoraFormattingKeymap,
          keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap, ...searchKeymap]),
          createInteractionAndAssetExtension({
            getWorkspaceRoot: () => callbacksRef.current.workspaceRoot,
            getImageRule: () => callbacksRef.current.imageFolderRule
          }),
          EditorView.domEventHandlers({
            contextmenu(event) {
              event.preventDefault();
              callbacksRef.current.onRequestContextMenu({
                x: event.clientX,
                y: event.clientY
              });
              return true;
            }
          }),
          comps.runtimeConfig.of(
            editorRuntimeConfigFacet.of({
              readOnlyLock,
              markdownFilePath,
              themeName,
              onOpenLightbox: (s, a) => callbacksRef.current.onOpenLightbox(s, a),
              onNavigateLink: (h) => callbacksRef.current.onNavigateLink(h),
              onJumpToPos: (p) => scrollToPos(p)
            })
          ),
          comps.mode.of(sourceMode ? [lineNumbers(), highlightActiveLine()] : [livePreviewField]),
          comps.readOnly.of(
            readOnlyLock
              ? [EditorState.readOnly.of(true), EditorView.editable.of(false)]
              : [EditorState.readOnly.of(false), EditorView.editable.of(true)]
          ),
          comps.focus.of(focusMode ? [focusModeField] : []),
          comps.typewriter.of(typewriterMode ? createTypewriterExtension() : []),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              callbacksRef.current.onChange(update.state.doc.toString());
            }
            if (update.selectionSet || update.docChanged || update.viewportChanged) {
              const topBlock = update.view.lineBlockAtHeight(update.view.scrollDOM.scrollTop + 60);
              const approxLine = update.state.doc.lineAt(topBlock.from).number;
              callbacksRef.current.onActiveLineChange(approxLine);
              requestAnimationFrame(() => {
                if (viewRef.current) {
                  callbacksRef.current.onFormatStateChange(inspectActiveFormat(viewRef.current));
                }
              });
            }
          })
        ]
      });

      const view = new EditorView({
        state,
        parent: hostRef.current
      });
      viewRef.current = view;
      callbacksRef.current.onFormatStateChange(inspectActiveFormat(view));

      const scroller = view.scrollDOM;
      const onScroll = () => {
        if (viewRef.current && viewRef.current.state.selection.main.from < viewRef.current.state.selection.main.to) {
          callbacksRef.current.onFormatStateChange(inspectActiveFormat(viewRef.current));
        }
      };
      scroller.addEventListener('scroll', onScroll, { passive: true });

      return () => {
        scroller.removeEventListener('scroll', onScroll);
        view.destroy();
        viewRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tabId]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const currentDoc = view.state.doc.toString();
      if (currentDoc !== content) {
        view.dispatch({
          changes: { from: 0, to: currentDoc.length, insert: content }
        });
      }
    }, [content]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const comps = compartmentsRef.current;
      view.dispatch({
        effects: [
          comps.runtimeConfig.reconfigure(
            editorRuntimeConfigFacet.of({
              readOnlyLock,
              markdownFilePath,
              themeName,
              onOpenLightbox: (s, a) => callbacksRef.current.onOpenLightbox(s, a),
              onNavigateLink: (h) => callbacksRef.current.onNavigateLink(h),
              onJumpToPos: (p) => scrollToPos(p)
            })
          ),
          comps.readOnly.reconfigure(
            readOnlyLock
              ? [EditorState.readOnly.of(true), EditorView.editable.of(false)]
              : [EditorState.readOnly.of(false), EditorView.editable.of(true)]
          )
        ]
      });
      callbacksRef.current.onFormatStateChange(inspectActiveFormat(view));
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [readOnlyLock, markdownFilePath, themeName]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: compartmentsRef.current.mode.reconfigure(
          sourceMode ? [lineNumbers(), highlightActiveLine()] : [livePreviewField]
        )
      });
    }, [sourceMode]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: compartmentsRef.current.focus.reconfigure(focusMode ? [focusModeField] : [])
      });
    }, [focusMode]);

    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: compartmentsRef.current.typewriter.reconfigure(
          typewriterMode ? createTypewriterExtension() : []
        )
      });
    }, [typewriterMode]);

    return (
      <div
        ref={hostRef}
        className={`mk-editor-host ${sourceMode ? 'is-source-mode' : 'is-live-preview'} ${readOnlyLock ? 'is-readonly-locked' : ''}`}
        style={{ '--editor-font-size': `${fontSize}px` } as React.CSSProperties}
      />
    );
  }
);
