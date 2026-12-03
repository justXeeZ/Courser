import { Fragment, useMemo } from 'react';
import {
  SYNTAX_TOKEN_CLASS,
  tokenizeCodeLines,
  type CodeLanguage,
} from '@/lib/syntaxHighlight';

interface CodeBlockProps {
  code: string;
  language?: CodeLanguage;
  className?: string;
  maxHeightClass?: string;
}

export function CodeBlock({
  code,
  language = 'plain',
  className = '',
  maxHeightClass = 'max-h-96',
}: CodeBlockProps) {
  const tokenizedLines = useMemo(() => {
    const lines = code.replace(/\r\n/g, '\n').split('\n');
    return tokenizeCodeLines(lines, language);
  }, [code, language]);

  return (
    <pre
      className={`overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4 font-mono text-xs text-[var(--text-primary)] ${maxHeightClass} ${className}`.trim()}
    >
      <code>
        {tokenizedLines.map((tokens, lineIdx) => (
          <Fragment key={lineIdx}>
            {lineIdx > 0 ? '\n' : null}
            {tokens.map((token, tokenIdx) => {
              const tokenClass = SYNTAX_TOKEN_CLASS[token.type];
              return tokenClass ? (
                <span key={tokenIdx} className={tokenClass}>
                  {token.text}
                </span>
              ) : (
                <Fragment key={tokenIdx}>{token.text}</Fragment>
              );
            })}
          </Fragment>
        ))}
      </code>
    </pre>
  );
}
