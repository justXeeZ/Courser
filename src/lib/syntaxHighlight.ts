export type SyntaxTokenType =
  | 'plain'
  | 'key'
  | 'string'
  | 'number'
  | 'keyword'
  | 'comment'
  | 'punctuation';

export interface SyntaxToken {
  type: SyntaxTokenType;
  text: string;
}

export type CodeLanguage = 'json' | 'code' | 'plain';

export const SYNTAX_TOKEN_CLASS: Record<SyntaxTokenType, string> = {
  key: 'text-[var(--syntax-key)]',
  string: 'text-[var(--syntax-string)]',
  number: 'text-[var(--syntax-number)]',
  keyword: 'text-[var(--syntax-keyword)]',
  comment: 'text-[var(--syntax-comment)]',
  punctuation: 'text-[var(--syntax-punctuation)]',
  plain: '',
};

const CODE_EXTENSIONS = new Set([
  '.py',
  '.js',
  '.ts',
  '.tsx',
  '.jsx',
  '.java',
  '.c',
  '.cpp',
  '.h',
  '.hpp',
  '.cs',
  '.go',
  '.rs',
  '.sql',
  '.md',
]);

const JSON_EXTENSIONS = new Set(['.json', '.ipynb']);

const JSON_KEYWORDS = new Set(['true', 'false', 'null']);

const CODE_KEYWORDS = new Set([
  'def',
  'class',
  'return',
  'import',
  'from',
  'export',
  'default',
  'const',
  'let',
  'var',
  'function',
  'async',
  'await',
  'if',
  'elif',
  'else',
  'for',
  'while',
  'do',
  'switch',
  'case',
  'break',
  'continue',
  'try',
  'catch',
  'finally',
  'throw',
  'raise',
  'new',
  'typeof',
  'instanceof',
  'in',
  'of',
  'as',
  'interface',
  'type',
  'enum',
  'struct',
  'impl',
  'fn',
  'pub',
  'public',
  'private',
  'protected',
  'static',
  'readonly',
  'extends',
  'implements',
  'void',
  'this',
  'super',
  'yield',
  'with',
  'pass',
  'lambda',
  'SELECT',
  'FROM',
  'WHERE',
  'JOIN',
  'LEFT',
  'RIGHT',
  'INNER',
  'OUTER',
  'ON',
  'GROUP',
  'ORDER',
  'BY',
  'HAVING',
  'LIMIT',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'TABLE',
  'ALTER',
  'DROP',
  'AS',
  'AND',
  'OR',
  'NOT',
  'NULL',
  'TRUE',
  'FALSE',
  'true',
  'false',
  'null',
  'None',
  'True',
  'False',
  'undefined',
]);

const JSON_PUNCTUATION = new Set(['{', '}', '[', ']', ':', ',']);
const CODE_PUNCTUATION = new Set([
  '{',
  '}',
  '[',
  ']',
  '(',
  ')',
  ':',
  ';',
  ',',
  '.',
  '+',
  '-',
  '*',
  '/',
  '=',
  '<',
  '>',
  '!',
  '&',
  '|',
]);

export function detectCodeLanguage(filename: string): CodeLanguage {
  const trimmed = filename.trim().toLowerCase();
  const lastDot = trimmed.lastIndexOf('.');
  if (lastDot < 0) {
    return 'plain';
  }
  const ext = trimmed.slice(lastDot);
  if (JSON_EXTENSIONS.has(ext)) {
    return 'json';
  }
  if (CODE_EXTENSIONS.has(ext)) {
    return 'code';
  }
  return 'plain';
}

function pushToken(tokens: SyntaxToken[], type: SyntaxTokenType, text: string): void {
  if (!text) return;
  const last = tokens[tokens.length - 1];
  if (last && last.type === type) {
    last.text += text;
    return;
  }
  tokens.push({ type, text });
}

function scanQuotedString(line: string, startIndex: number, quoteChar: string): number {
  let i = startIndex + 1;
  while (i < line.length) {
    const ch = line[i];
    if (ch === '\\') {
      i += i + 1 < line.length ? 2 : 1;
      continue;
    }
    if (ch === quoteChar) {
      return i + 1;
    }
    i += 1;
  }
  return line.length;
}

function tokenizeJsonLine(line: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  const wsRegex = /\s+/y;
  const numRegex = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const identRegex = /[A-Za-z_][A-Za-z0-9_]*/y;

  let index = 0;
  while (index < line.length) {
    const ch = line[index];

    wsRegex.lastIndex = index;
    const wsMatch = wsRegex.exec(line);
    if (wsMatch) {
      pushToken(tokens, 'plain', wsMatch[0]);
      index = wsRegex.lastIndex;
      continue;
    }

    if (ch === '"') {
      const end = scanQuotedString(line, index, '"');
      const text = line.slice(index, end);
      let lookahead = end;
      while (lookahead < line.length && /\s/.test(line[lookahead])) {
        lookahead += 1;
      }
      const isKey = lookahead < line.length && line[lookahead] === ':';
      pushToken(tokens, isKey ? 'key' : 'string', text);
      index = end;
      continue;
    }

    if (JSON_PUNCTUATION.has(ch)) {
      pushToken(tokens, 'punctuation', ch);
      index += 1;
      continue;
    }

    numRegex.lastIndex = index;
    const numMatch = numRegex.exec(line);
    if (numMatch) {
      pushToken(tokens, 'number', numMatch[0]);
      index = numRegex.lastIndex;
      continue;
    }

    identRegex.lastIndex = index;
    const identMatch = identRegex.exec(line);
    if (identMatch) {
      const word = identMatch[0];
      pushToken(tokens, JSON_KEYWORDS.has(word) ? 'keyword' : 'plain', word);
      index = identRegex.lastIndex;
      continue;
    }

    pushToken(tokens, 'plain', ch);
    index += 1;
  }

  return tokens;
}

function isBoundedDoubleDashComment(line: string, index: number): boolean {
  const prevOk = index === 0 || /\s/.test(line[index - 1]);
  const nextOk = index + 2 === line.length || /\s|-/.test(line[index + 2]);
  return prevOk && nextOk;
}

function tokenizeCodeLineWithState(
  line: string,
  startInBlockComment: boolean
): { tokens: SyntaxToken[]; inBlockComment: boolean } {
  const tokens: SyntaxToken[] = [];
  const wsRegex = /\s+/y;
  const numRegex =
    /(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?[\d_]+)?)/y;
  const identRegex = /[A-Za-z_$][A-Za-z0-9_$]*/y;

  let index = 0;
  let inBlockComment = startInBlockComment;

  while (index < line.length) {
    if (inBlockComment) {
      const closeIndex = line.indexOf('*/', index);
      if (closeIndex === -1) {
        pushToken(tokens, 'comment', line.slice(index));
        index = line.length;
      } else {
        pushToken(tokens, 'comment', line.slice(index, closeIndex + 2));
        index = closeIndex + 2;
        inBlockComment = false;
      }
      continue;
    }

    const ch = line[index];

    wsRegex.lastIndex = index;
    const wsMatch = wsRegex.exec(line);
    if (wsMatch) {
      pushToken(tokens, 'plain', wsMatch[0]);
      index = wsRegex.lastIndex;
      continue;
    }

    if (ch === '/' && line[index + 1] === '*') {
      const closeIndex = line.indexOf('*/', index + 2);
      if (closeIndex === -1) {
        pushToken(tokens, 'comment', line.slice(index));
        index = line.length;
        inBlockComment = true;
      } else {
        pushToken(tokens, 'comment', line.slice(index, closeIndex + 2));
        index = closeIndex + 2;
      }
      continue;
    }

    if (
      (ch === '/' && line[index + 1] === '/') ||
      ch === '#' ||
      (ch === '-' && line[index + 1] === '-' && isBoundedDoubleDashComment(line, index))
    ) {
      pushToken(tokens, 'comment', line.slice(index));
      break;
    }

    if (ch === '"' || ch === "'" || ch === '`') {
      const end = scanQuotedString(line, index, ch);
      pushToken(tokens, 'string', line.slice(index, end));
      index = end;
      continue;
    }

    identRegex.lastIndex = index;
    const identMatch = identRegex.exec(line);
    if (identMatch) {
      const word = identMatch[0];
      pushToken(tokens, CODE_KEYWORDS.has(word) ? 'keyword' : 'plain', word);
      index = identRegex.lastIndex;
      continue;
    }

    numRegex.lastIndex = index;
    const numMatch = numRegex.exec(line);
    if (numMatch) {
      pushToken(tokens, 'number', numMatch[0]);
      index = numRegex.lastIndex;
      continue;
    }

    if (CODE_PUNCTUATION.has(ch)) {
      pushToken(tokens, 'punctuation', ch);
      index += 1;
      continue;
    }

    pushToken(tokens, 'plain', ch);
    index += 1;
  }

  return { tokens, inBlockComment };
}

export function tokenizeCodeLine(line: string, language: CodeLanguage): SyntaxToken[] {
  if (language === 'plain' || line.length === 0) {
    return line.length === 0 ? [] : [{ type: 'plain', text: line }];
  }
  if (language === 'json') {
    return tokenizeJsonLine(line);
  }
  return tokenizeCodeLineWithState(line, false).tokens;
}

export function tokenizeCodeLines(
  lines: readonly string[],
  language: CodeLanguage
): SyntaxToken[][] {
  if (language === 'plain') {
    return lines.map((line) => (line.length === 0 ? [] : [{ type: 'plain', text: line }]));
  }
  if (language === 'json') {
    return lines.map((line) => tokenizeJsonLine(line));
  }

  let inBlockComment = false;
  return lines.map((line) => {
    const result = tokenizeCodeLineWithState(line, inBlockComment);
    inBlockComment = result.inBlockComment;
    return result.tokens;
  });
}
