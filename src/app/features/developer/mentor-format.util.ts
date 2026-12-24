import { IncidentReference } from '../../core/models/incident-platform.models';

export interface InlineSegment {
  kind: 'text' | 'strong' | 'code';
  value: string;
}

export interface LegacyBlock {
  kind: 'heading' | 'paragraph' | 'bullet' | 'numbered';
  text: string;
}

const TECH_LABELS: Record<string, string> = {
  CORE_JAVA: 'Core Java',
  SPRING_BOOT: 'Spring Boot',
  JSP: 'JSP / Servlets',
  ANGULAR: 'Angular',
};

/**
 * Matches backtick code, raw or escaped markdown bold, or common technical identifiers
 * (exceptions, annotations, dotted method calls, .java/.jsp/.ts files, camelCase()).
 */
const INLINE_TOKEN_RE =
  /(`[^`\n]+`|\\\*\\\*[^*\n]+\\\*\\\*|\*\*[^*\n]+\*\*|\b[A-Z][A-Za-z0-9_]*(?:Exception|Error)\b|@[A-Z][A-Za-z0-9_]*\b|\b[A-Za-z_][A-Za-z0-9_]*\.[A-Za-z_][A-Za-z0-9_]*\(\)|\b[a-z][A-Za-z0-9_]*\(\)|\b[A-Za-z0-9_]+\.(?:java|jsp|jspf|ts|html|xml)\b)/g;

const LEADING_INTERNAL_ID_RE = /^\[[a-zA-Z0-9._-]+\]\s*/;
const SCORE_META_RE = /\s*\([^)]*\bscore\s+[\d.]+\s*\)/gi;
const ESCAPED_BOLD_RE = /\\\*\\\*(.+?)\\\*\\\*/g;
const RAW_BOLD_RE = /\*\*(.+?)\*\*/g;

export function humanizeTechnology(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) return 'General';
  const mapped = TECH_LABELS[raw.trim().toUpperCase()];
  if (mapped) return mapped;
  return raw
    .trim()
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join(' ');
}

export function deduplicateReferences(refs: IncidentReference[]): IncidentReference[] {
  const seen = new Set<string>();
  const out: IncidentReference[] = [];
  for (const ref of refs) {
    if (!ref || !ref.incidentId || seen.has(ref.incidentId)) continue;
    seen.add(ref.incidentId);
    out.push(ref);
  }
  return out;
}

export function tokenizeInlineText(input: string | null | undefined): InlineSegment[] {
  if (!input) return [];
  const text = input.replace(LEADING_INTERNAL_ID_RE, '');
  const segments: InlineSegment[] = [];
  let cursor = 0;

  INLINE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = INLINE_TOKEN_RE.exec(text)) !== null) {
    if (match.index > cursor) {
      segments.push({ kind: 'text', value: text.slice(cursor, match.index) });
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      segments.push({ kind: 'code', value: token.slice(1, -1) });
    } else if (token.startsWith('\\*\\*') && token.endsWith('\\*\\*')) {
      segments.push({ kind: 'strong', value: token.slice(4, -4) });
    } else if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ kind: 'strong', value: token.slice(2, -2) });
    } else {
      segments.push({ kind: 'code', value: token });
    }
    cursor = match.index + token.length;
  }

  if (cursor < text.length) {
    segments.push({ kind: 'text', value: text.slice(cursor) });
  }
  return segments;
}

/**
 * Safely parses legacy persisted mentor messages (plain text or escaped Markdown) into
 * structured blocks without using innerHTML or bypassing Angular sanitization.
 */
export function parseLegacyContent(raw: string | null | undefined): LegacyBlock[] {
  if (!raw || !raw.trim()) return [];
  const normalized = raw
    .replace(/\r\n/g, '\n')
    .replace(ESCAPED_BOLD_RE, '**$1**')
    .replace(SCORE_META_RE, '');

  const blocks: LegacyBlock[] = [];
  const lines = normalized.split('\n');

  for (const originalLine of lines) {
    const line = originalLine.trim();
    if (!line) continue;

    // Heading line like "**Problem Understanding:** content" or "**Possible Root Causes:**"
    const headingMatch = line.match(/^(?:#{1,4}\s*)?\*\*([^*]+?):?\*\*\s*(.*)$/);
    if (headingMatch) {
      const headingText = headingMatch[1].replace(/:$/, '').trim();
      const remainder = headingMatch[2].trim();
      if (headingText) {
        blocks.push({ kind: 'heading', text: headingText });
      }
      if (remainder) {
        blocks.push({ kind: 'paragraph', text: stripResidualFormatting(remainder) });
      }
      continue;
    }

    // Bullet item "- ..." or "* ..."
    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      const itemText = stripResidualFormatting(bulletMatch[1]);
      if (itemText) {
        blocks.push({ kind: 'bullet', text: itemText });
      }
      continue;
    }

    // Numbered item "1. ..."
    const numMatch = line.match(/^\d+\.\s+(.*)$/);
    if (numMatch) {
      const itemText = stripResidualFormatting(numMatch[1]);
      if (itemText) {
        blocks.push({ kind: 'numbered', text: itemText });
      }
      continue;
    }

    // Plain heading ending with ":" (e.g. "What to check:")
    if (line.length <= 48 && line.endsWith(':') && !line.includes('  ')) {
      blocks.push({ kind: 'heading', text: line.slice(0, -1).trim() });
      continue;
    }

    blocks.push({ kind: 'paragraph', text: stripResidualFormatting(line) });
  }

  return blocks;
}

function stripResidualFormatting(text: string): string {
  return text
    .replace(LEADING_INTERNAL_ID_RE, '')
    .replace(RAW_BOLD_RE, '$1')
    .replace(/\s*\u2014\s*matched in .*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}
