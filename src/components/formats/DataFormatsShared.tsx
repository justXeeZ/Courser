import { Fragment, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { FieldRow } from '@/data/dataFormatsContent';
import { useCopyToClipboard } from '@/hooks/useCopyToClipboard';

const PLACEHOLDER_TOKEN_RE = /"([^"]*<[^>]+>[^"]*)"/g;

function renderSchemaDetails(details: string): ReactNode {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  PLACEHOLDER_TOKEN_RE.lastIndex = 0;
  while ((match = PLACEHOLDER_TOKEN_RE.exec(details)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <Fragment key={`t-${lastIndex}`}>{details.slice(lastIndex, match.index)}</Fragment>
      );
    }
    const token = match[1];
    parts.push(
      <code
        key={`c-${match.index}`}
        className="rounded bg-[var(--surface-inset)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--syntax-string)]"
      >
        {token}
      </code>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex === 0) return details;
  if (lastIndex < details.length) {
    parts.push(<Fragment key={`t-${lastIndex}`}>{details.slice(lastIndex)}</Fragment>);
  }
  return parts;
}

interface CopyJsonButtonProps {
  text: string;
  label: string;
}

export function CopyJsonButton({ text, label }: CopyJsonButtonProps) {
  const { copied, copy } = useCopyToClipboard(2000);

  return (
    <Button
      variant="secondary"
      size="sm"
      touchTarget44
      onClick={() => void copy(text)}
      aria-label={label}
      className="px-2.5"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[var(--accent-done)]" />
          <span>Copied!</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{label}</span>
        </>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? 'Copied to clipboard' : ''}
      </span>
    </Button>
  );
}

interface SchemaTableProps {
  title: string;
  rows: readonly FieldRow[];
}

export function SchemaTable({ title, rows }: SchemaTableProps) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
        <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left text-xs">
          <thead className="bg-[var(--surface-2)] text-[var(--text-secondary)]">
            <tr>
              <th className="px-3 py-2 font-semibold">Field</th>
              <th className="px-3 py-2 font-semibold">Type</th>
              <th className="px-3 py-2 font-semibold">Required</th>
              <th className="min-w-[260px] px-3 py-2 font-semibold sm:min-w-[340px]">
                Rules &amp; Notes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-1)]">
            {rows.map((row) => (
              <tr key={row.field}>
                <td className="whitespace-nowrap px-3 py-2 font-mono font-semibold text-[var(--text-primary)]">
                  {row.field}
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-mono text-[var(--text-secondary)]">
                  {row.type}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-[var(--text-secondary)]">
                  {row.required}
                </td>
                <td className="min-w-[260px] px-3 py-2 leading-relaxed text-[var(--text-secondary)] sm:min-w-[340px]">
                  {renderSchemaDetails(row.details)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
