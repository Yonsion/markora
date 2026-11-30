import mermaid from 'mermaid';
import type { ThemeName } from '@shared/types';

const svgCache = new Map<string, string>();
const plainSvgExportCache = new Map<string, string>();
let currentMermaidTheme: 'default' | 'dark' | null = null;
let renderCounter = 0;

function ensureMermaidInitialized(themeName: ThemeName): 'default' | 'dark' {
  const targetTheme = themeName === 'night' ? 'dark' : 'default';
  if (currentMermaidTheme !== targetTheme) {
    mermaid.initialize({
      startOnLoad: false,
      theme: targetTheme,
      securityLevel: 'strict',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'
    });
    currentMermaidTheme = targetTheme;
  }
  return targetTheme;
}

export function getCachedMermaidSvg(code: string, themeName: ThemeName): string | undefined {
  const targetTheme = themeName === 'night' ? 'dark' : 'default';
  return svgCache.get(`${targetTheme}::${code.trim()}`);
}

export async function renderMermaidDiagram(code: string, themeName: ThemeName): Promise<string> {
  const trimmed = code.trim();
  const targetTheme = ensureMermaidInitialized(themeName);
  const cacheKey = `${targetTheme}::${trimmed}`;

  const cached = svgCache.get(cacheKey);
  if (cached) return cached;

  const uniqueId = `mk-mermaid-${Date.now()}-${++renderCounter}`;
  const { svg } = await mermaid.render(uniqueId, trimmed);
  svgCache.set(cacheKey, svg);
  plainSvgExportCache.set(trimmed, svg);
  return svg;
}

export function getExportMermaidMap(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, svg] of plainSvgExportCache.entries()) {
    out[key] = svg;
  }
  return out;
}
