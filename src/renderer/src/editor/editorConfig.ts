import { Facet } from '@codemirror/state';
import type { ThemeName } from '@shared/types';

export interface EditorRuntimeConfig {
  readOnlyLock: boolean;
  markdownFilePath: string | null;
  themeName: ThemeName;
  onOpenLightbox: (src: string, alt: string) => void;
  onNavigateLink: (href: string) => void;
  onJumpToPos: (pos: number) => void;
}

export const defaultRuntimeConfig: EditorRuntimeConfig = {
  readOnlyLock: false,
  markdownFilePath: null,
  themeName: 'github',
  onOpenLightbox: () => {},
  onNavigateLink: () => {},
  onJumpToPos: () => {}
};

export const editorRuntimeConfigFacet = Facet.define<EditorRuntimeConfig, EditorRuntimeConfig>({
  combine: (values) => (values.length > 0 ? values[values.length - 1] : defaultRuntimeConfig)
});
