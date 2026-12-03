import { describe, expect, it } from 'vitest';
import {
  SYNTAX_TOKEN_CLASS,
  detectCodeLanguage,
  tokenizeCodeLine,
  tokenizeCodeLines,
  type SyntaxToken,
} from '@/lib/syntaxHighlight';

function reconstruct(tokens: readonly SyntaxToken[]): string {
  return tokens.map((token) => token.text).join('');
}

describe('syntaxHighlight', () => {
  it('detects JSON, code, and plain languages from filenames', () => {
    expect(detectCodeLanguage('course.json')).toBe('json');
    expect(detectCodeLanguage('notebook.IPYNB')).toBe('json');

    for (const file of [
      'script.py',
      'app.js',
      'index.ts',
      'App.tsx',
      'Widget.jsx',
      'Main.java',
      'main.c',
      'engine.cpp',
      'types.h',
      'types.hpp',
      'Program.cs',
      'server.go',
      'lib.rs',
      'schema.sql',
      'README.md',
    ]) {
      expect(detectCodeLanguage(file)).toBe('code');
    }

    expect(detectCodeLanguage('notes.txt')).toBe('plain');
    expect(detectCodeLanguage('grades.csv')).toBe('plain');
    expect(detectCodeLanguage('archive.bin')).toBe('plain');
    expect(detectCodeLanguage('Makefile')).toBe('plain');
  });

  it('tokenizes JSON keys, strings, numbers, keywords, punctuation, and preserves exact text', () => {
    const lines = [
      '{',
      '  "title": "Intro to \\"Algorithms\\"",',
      '  "credits": -4.5e2,',
      '  "published": true,',
      '  "archived": false,',
      '  "notes": null',
      '}',
    ];

    const tokenized = tokenizeCodeLines(lines, 'json');
    expect(tokenized.map(reconstruct)).toEqual(lines);

    expect(tokenized[1]).toEqual([
      { type: 'plain', text: '  ' },
      { type: 'key', text: '"title"' },
      { type: 'punctuation', text: ':' },
      { type: 'plain', text: ' ' },
      { type: 'string', text: '"Intro to \\"Algorithms\\""' },
      { type: 'punctuation', text: ',' },
    ]);

    expect(tokenized[2]).toContainEqual({ type: 'number', text: '-4.5e2' });
    expect(tokenized[3]).toContainEqual({ type: 'keyword', text: 'true' });
    expect(tokenized[4]).toContainEqual({ type: 'keyword', text: 'false' });
    expect(tokenized[5]).toContainEqual({ type: 'keyword', text: 'null' });
  });

  it('tokenizes code keywords, strings, numbers, and line comments losslessly', () => {
    const pyLine = 'def greet(n = 42): # say hi';
    const pyTokens = tokenizeCodeLine(pyLine, 'code');
    expect(reconstruct(pyTokens)).toBe(pyLine);
    expect(pyTokens[0]).toEqual({ type: 'keyword', text: 'def' });
    expect(pyTokens).toContainEqual({ type: 'number', text: '42' });
    expect(pyTokens[pyTokens.length - 1]).toEqual({ type: 'comment', text: '# say hi' });

    const tsLine = 'export const msg = `Hi ${name}`; // inline';
    const tsTokens = tokenizeCodeLine(tsLine, 'code');
    expect(reconstruct(tsTokens)).toBe(tsLine);
    expect(tsTokens).toContainEqual({ type: 'keyword', text: 'export' });
    expect(tsTokens).toContainEqual({ type: 'keyword', text: 'const' });
    expect(tsTokens).toContainEqual({ type: 'string', text: '`Hi ${name}`' });
    expect(tsTokens[tsTokens.length - 1]).toEqual({ type: 'comment', text: '// inline' });

    const sqlLine = "SELECT id, name FROM users WHERE active = TRUE -- only active";
    const sqlTokens = tokenizeCodeLine(sqlLine, 'code');
    expect(reconstruct(sqlTokens)).toBe(sqlLine);
    expect(sqlTokens).toContainEqual({ type: 'keyword', text: 'SELECT' });
    expect(sqlTokens).toContainEqual({ type: 'keyword', text: 'FROM' });
    expect(sqlTokens).toContainEqual({ type: 'keyword', text: 'TRUE' });
    expect(sqlTokens[sqlTokens.length - 1]).toEqual({ type: 'comment', text: '-- only active' });
  });

  it('scopes -- comments so i-- and --count are not misclassified as comments', () => {
    const decRight = 'for (let i = 10; i-- > 0;) {}';
    const decRightTokens = tokenizeCodeLine(decRight, 'code');
    expect(reconstruct(decRightTokens)).toBe(decRight);
    expect(decRightTokens.some((t) => t.type === 'comment')).toBe(false);
    expect(decRightTokens).toContainEqual({ type: 'punctuation', text: '--' });

    const decLeft = 'const next = --count + 1;';
    const decLeftTokens = tokenizeCodeLine(decLeft, 'code');
    expect(reconstruct(decLeftTokens)).toBe(decLeft);
    expect(decLeftTokens.some((t) => t.type === 'comment')).toBe(false);
    expect(decLeftTokens).toContainEqual({ type: 'punctuation', text: '--' });

    const divider = '---- section divider';
    const dividerTokens = tokenizeCodeLine(divider, 'code');
    expect(dividerTokens).toEqual([{ type: 'comment', text: divider }]);

    const trailingDashComment = 'SELECT 1 --';
    const trailingTokens = tokenizeCodeLine(trailingDashComment, 'code');
    expect(trailingTokens[trailingTokens.length - 1]).toEqual({ type: 'comment', text: '--' });
  });

  it('tracks multi-line /* ... */ block comments across lines', () => {
    const lines = [
      'const a = 1; /* start',
      '   still inside block comment',
      '   end */ const b = 2;',
    ];

    const tokenized = tokenizeCodeLines(lines, 'code');
    expect(tokenized.map(reconstruct)).toEqual(lines);

    expect(tokenized[0][tokenized[0].length - 1]).toEqual({
      type: 'comment',
      text: '/* start',
    });
    expect(tokenized[1]).toEqual([
      { type: 'comment', text: '   still inside block comment' },
    ]);
    expect(tokenized[2][0]).toEqual({ type: 'comment', text: '   end */' });
    expect(tokenized[2]).toContainEqual({ type: 'keyword', text: 'const' });
    expect(tokenized[2]).toContainEqual({ type: 'number', text: '2' });
  });

  it('returns plain tokens without syntax styling for plain language and maps semantic token classes', () => {
    expect(tokenizeCodeLine('', 'plain')).toEqual([]);
    expect(tokenizeCodeLine('plain text 123', 'plain')).toEqual([
      { type: 'plain', text: 'plain text 123' },
    ]);

    expect(SYNTAX_TOKEN_CLASS.key).toBe('text-[var(--syntax-key)]');
    expect(SYNTAX_TOKEN_CLASS.string).toBe('text-[var(--syntax-string)]');
    expect(SYNTAX_TOKEN_CLASS.number).toBe('text-[var(--syntax-number)]');
    expect(SYNTAX_TOKEN_CLASS.keyword).toBe('text-[var(--syntax-keyword)]');
    expect(SYNTAX_TOKEN_CLASS.comment).toBe('text-[var(--syntax-comment)]');
    expect(SYNTAX_TOKEN_CLASS.punctuation).toBe('text-[var(--syntax-punctuation)]');
    expect(SYNTAX_TOKEN_CLASS.plain).toBe('');
  });
});
