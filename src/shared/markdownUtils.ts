import type { DocumentStats, ImageFolderRule, OutlineItem } from './types';

/**
 * Strips inline Markdown formatting markers for clean TOC / Outline display.
 */
export function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/\s+#+\s*$/, '') // trailing ATX hashes
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/==(.*?)==/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

/**
 * Extracts H1-H6 ATX headings from Markdown content while ignoring YAML frontmatter and fenced code blocks.
 */
export function extractOutline(markdown: string): OutlineItem[] {
  const lines = markdown.split(/\r?\n/);
  const items: OutlineItem[] = [];
  let inFrontmatter = false;
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let offset = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineStart = offset;
    // Detect line break length (+1 or +2) accurately via indexOf or regex
    const nextNewlineIdx = markdown.indexOf('\n', offset);
    offset = nextNewlineIdx === -1 ? markdown.length : nextNewlineIdx + 1;

    if (i === 0 && /^---\s*$/.test(line)) {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (/^(---|\.\.\.)\s*$/.test(line)) {
        inFrontmatter = false;
      }
      continue;
    }

    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceChar = marker[0];
        fenceLen = marker.length;
      } else if (marker[0] === fenceChar && marker.length >= fenceLen && /^\s*(`{3,}|~{3,})\s*$/.test(line)) {
        inFence = false;
      }
      continue;
    }
    if (inFence) continue;

    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = stripInlineMarkdown(headingMatch[2]);
      if (text) {
        items.push({
          id: `heading-${i + 1}-${level}`,
          level,
          text,
          line: i + 1,
          from: lineStart
        });
      }
    }
  }

  return items;
}

/**
 * Computes CJK + Latin hybrid word count, character count, and reading time (approx. 300 CJK chars / 220 EN words per min).
 */
export function computeDocumentStats(markdown: string): DocumentStats {
  const lines = markdown.length === 0 ? 1 : markdown.split(/\r?\n/).length;
  const characters = markdown.length;
  const charactersNoSpaces = markdown.replace(/\s+/g, '').length;

  // Strip YAML frontmatter for reading/word count
  const body = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');

  // Count CJK ideographs individually
  const cjkMatches = body.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;

  // Remove CJK chars and count Latin/number words
  const nonCjk = body.replace(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g, ' ');
  const latinMatches = nonCjk.match(/[A-Za-z0-9_]+(?:['’-][A-Za-z0-9_]+)*/g);
  const latinCount = latinMatches ? latinMatches.length : 0;

  const words = cjkCount + latinCount;
  const rawMinutes = cjkCount / 350 + latinCount / 220;
  const readingMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(rawMinutes));

  return {
    words,
    characters,
    charactersNoSpaces,
    lines,
    readingMinutes
  };
}

export interface ParsedCallout {
  type: 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING' | 'CAUTION';
  title: string;
  bodyLines: string[];
}

const CALLOUT_LABELS: Record<ParsedCallout['type'], string> = {
  NOTE: 'Note',
  TIP: 'Tip',
  IMPORTANT: 'Important',
  WARNING: 'Warning',
  CAUTION: 'Caution'
};

/**
 * Parses a GitHub-style Alert / Callout blockquote (`> [!NOTE]`).
 */
export function parseGitHubCallout(rawBlockquote: string): ParsedCallout | null {
  const lines = rawBlockquote.split(/\r?\n/);
  if (lines.length === 0) return null;

  const firstLineMatch = lines[0].match(/^\s*>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\s+(.*))?$/i);
  if (!firstLineMatch) return null;

  const type = firstLineMatch[1].toUpperCase() as ParsedCallout['type'];
  const customTitle = firstLineMatch[2]?.trim();
  const bodyLines = lines.slice(1).map((line) => line.replace(/^\s*>\s?/, ''));

  return {
    type,
    title: customTitle || CALLOUT_LABELS[type],
    bodyLines
  };
}

/**
 * Computes the Typora-style target directory and relative Markdown path for pasted/dropped images.
 */
export function resolveImageAssetPaths(params: {
  markdownFilePath: string | null;
  workspaceRoot: string | null;
  rule: ImageFolderRule;
  fileName: string;
}): { targetDirName: string; markdownRelPath: string } | null {
  const { markdownFilePath, workspaceRoot, rule, fileName } = params;
  const safeFile = fileName.replace(/[<>:"/\\|?*]/g, '-');

  if (markdownFilePath) {
    const normalizedMd = markdownFilePath.replace(/\\/g, '/');
    const lastSlash = normalizedMd.lastIndexOf('/');
    const baseFile = lastSlash >= 0 ? normalizedMd.slice(lastSlash + 1) : normalizedMd;
    const docStem = baseFile.replace(/\.(md|markdown)$/i, '') || 'untitled';

    if (rule === 'doc-assets') {
      const folder = `${docStem}.assets`;
      return {
        targetDirName: folder,
        markdownRelPath: `./${encodeURI(folder)}/${encodeURI(safeFile)}`
      };
    }

    if (workspaceRoot) {
      return {
        targetDirName: 'assets',
        markdownRelPath: `./assets/${encodeURI(safeFile)}`
      };
    }

    return {
      targetDirName: 'assets',
      markdownRelPath: `./assets/${encodeURI(safeFile)}`
    };
  }

  if (workspaceRoot) {
    return {
      targetDirName: 'assets',
      markdownRelPath: `./assets/${encodeURI(safeFile)}`
    };
  }

  return null;
}

/**
 * Converts a Markdown image src (relative, absolute Windows/POSIX, or remote) into a safe URL for Renderer display.
 */
export function resolveRenderableImageSrc(src: string, markdownFilePath: string | null): string {
  const trimmed = src.trim().replace(/^<|>$/g, '');
  if (!trimmed) return '';
  if (/^(https?:|data:|blob:|local-asset:)/i.test(trimmed)) {
    return trimmed;
  }

  // Absolute Windows path e.g. C:\foo\bar.png or C:/foo/bar.png
  if (/^[A-Za-z]:[\\/]/.test(trimmed)) {
    const normalized = trimmed.replace(/\\/g, '/');
    return `local-asset://local/${encodeURIComponent(normalized)}`;
  }

  // POSIX absolute path
  if (trimmed.startsWith('/')) {
    return `local-asset://local/${encodeURIComponent(trimmed)}`;
  }

  // Relative path resolved against markdownFilePath
  if (markdownFilePath) {
    const mdDir = markdownFilePath.replace(/\\/g, '/').replace(/\/[^/]*$/, '');
    const decodedRel = (() => {
      try {
        return decodeURIComponent(trimmed);
      } catch {
        return trimmed;
      }
    })();
    const combined = normalizePosixPath(`${mdDir}/${decodedRel.replace(/\\/g, '/')}`);
    return `local-asset://local/${encodeURIComponent(combined)}`;
  }

  return trimmed;
}

function normalizePosixPath(input: string): string {
  const driveMatch = input.match(/^([A-Za-z]:)(\/.*)$/);
  const prefix = driveMatch ? driveMatch[1] : input.startsWith('/') ? '' : '';
  const rest = driveMatch ? driveMatch[2] : input;
  const parts = rest.split('/');
  const stack: string[] = [];

  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (stack.length > 0) stack.pop();
    } else {
      stack.push(part);
    }
  }

  if (driveMatch) {
    return `${prefix}/${stack.join('/')}`;
  }
  return input.startsWith('/') ? `/${stack.join('/')}` : stack.join('/');
}
