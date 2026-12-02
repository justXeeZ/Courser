import { FormField } from '@/components/ui/FormField';
import { fieldInputClass } from '@/components/ui/formFieldStyles';
import type { CourseTree } from '@/types/course';

interface CourseMetadataSectionProps {
  draft: CourseTree;
  yearInput: string;
  yearError: string | null;
  fieldErrors: Record<string, string>;
  onUpdateMeta: (patch: Partial<CourseTree>) => void;
  onYearChange: (raw: string) => void;
  onSlugTouched: () => void;
}

export function CourseMetadataSection({
  draft,
  yearInput,
  yearError,
  fieldErrors,
  onUpdateMeta,
  onYearChange,
  onSlugTouched,
}: CourseMetadataSectionProps) {
  return (
    <section
      data-edit-metadata="true"
      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-1)] p-5 shadow-xs"
    >
      <h2 className="mb-4 text-sm font-bold tracking-wide text-[var(--text-secondary)] uppercase">
        Course Metadata
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <FormField
          label="Course Code *"
          htmlFor="course-code"
          error={fieldErrors.code}
        >
          <input
            id="course-code"
            type="text"
            value={draft.code}
            onChange={(e) => onUpdateMeta({ code: e.target.value })}
            placeholder="e.g. MATH201"
            aria-invalid={Boolean(fieldErrors.code)}
            data-error-key="code"
            data-field-error={fieldErrors.code ? 'true' : undefined}
            className={fieldInputClass({
              hasError: Boolean(fieldErrors.code),
              className: 'font-mono',
            })}
          />
        </FormField>

        <FormField
          label="Course Title *"
          htmlFor="course-title"
          error={fieldErrors.title}
          className="sm:col-span-2"
        >
          <input
            id="course-title"
            type="text"
            value={draft.title}
            onChange={(e) => onUpdateMeta({ title: e.target.value })}
            placeholder="e.g. Linear Algebra"
            aria-invalid={Boolean(fieldErrors.title)}
            data-error-key="title"
            data-field-error={fieldErrors.title ? 'true' : undefined}
            className={fieldInputClass({
              hasError: Boolean(fieldErrors.title),
            })}
          />
        </FormField>

        <FormField
          label="Department *"
          htmlFor="course-dept"
          error={fieldErrors.department}
        >
          <input
            id="course-dept"
            type="text"
            value={draft.department}
            onChange={(e) => onUpdateMeta({ department: e.target.value })}
            placeholder="e.g. Preparatory"
            aria-invalid={Boolean(fieldErrors.department)}
            data-error-key="department"
            data-field-error={fieldErrors.department ? 'true' : undefined}
            className={fieldInputClass({
              hasError: Boolean(fieldErrors.department),
            })}
          />
        </FormField>

        <FormField
          label="Year"
          htmlFor="course-year"
          error={yearError ?? fieldErrors.year}
        >
          <input
            id="course-year"
            type="number"
            min={1}
            max={10}
            value={yearInput}
            aria-invalid={Boolean(yearError || fieldErrors.year)}
            data-error-key="year"
            data-field-error={yearError || fieldErrors.year ? 'true' : undefined}
            onChange={(e) => onYearChange(e.target.value)}
            placeholder="e.g. 2"
            className={fieldInputClass({
              hasError: Boolean(yearError || fieldErrors.year),
            })}
          />
        </FormField>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Semester
            </span>
            {draft.semester !== undefined && (
              <button
                type="button"
                onClick={() => onUpdateMeta({ semester: undefined })}
                className="rounded text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-focus)]"
              >
                Clear
              </button>
            )}
          </div>
          <div
            role="radiogroup"
            aria-label="Semester"
            className="flex h-[34px] items-center gap-3 rounded-md border border-[var(--border-strong)] bg-[var(--surface-inset)] px-3"
          >
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-primary)]">
              <input
                type="radio"
                name="course-semester"
                value="1"
                checked={draft.semester === 1}
                onChange={() => onUpdateMeta({ semester: 1 })}
                className="accent-[var(--accent-purple)]"
              />
              1st
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--text-primary)]">
              <input
                type="radio"
                name="course-semester"
                value="2"
                checked={draft.semester === 2}
                onChange={() => onUpdateMeta({ semester: 2 })}
                className="accent-[var(--accent-purple)]"
              />
              2nd
            </label>
          </div>
        </div>

        <FormField label="Credits" htmlFor="course-credits">
          <input
            id="course-credits"
            type="number"
            min={1}
            max={12}
            value={draft.credits ?? ''}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              onUpdateMeta({
                credits: Number.isFinite(val) && val > 0 ? val : undefined,
              });
            }}
            placeholder="e.g. 3"
            className={fieldInputClass()}
          />
        </FormField>

        <FormField
          label="URL Slug * (auto-derived from code + title)"
          htmlFor="course-slug"
          error={fieldErrors.slug}
          className="sm:col-span-3"
        >
          <input
            id="course-slug"
            type="text"
            value={draft.slug}
            onChange={(e) => {
              onSlugTouched();
              onUpdateMeta({
                slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
              });
            }}
            placeholder="e.g. cs101-new-college-course"
            aria-invalid={Boolean(fieldErrors.slug)}
            data-error-key="slug"
            data-field-error={fieldErrors.slug ? 'true' : undefined}
            className={fieldInputClass({
              size: 'xs',
              hasError: Boolean(fieldErrors.slug),
              className: 'rounded-md px-2.5 py-1.5 font-mono',
            })}
          />
        </FormField>

        <FormField
          label="Course Description *"
          htmlFor="course-desc"
          error={fieldErrors.description}
          className="sm:col-span-3"
        >
          <textarea
            id="course-desc"
            rows={2}
            value={draft.description}
            onChange={(e) => onUpdateMeta({ description: e.target.value })}
            placeholder="Course overview and learning outcomes..."
            aria-invalid={Boolean(fieldErrors.description)}
            data-error-key="description"
            data-field-error={fieldErrors.description ? 'true' : undefined}
            className={fieldInputClass({
              hasError: Boolean(fieldErrors.description),
            })}
          />
        </FormField>
      </div>
    </section>
  );
}
