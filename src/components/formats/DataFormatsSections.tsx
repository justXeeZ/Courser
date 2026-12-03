import { ResourceBadge } from '@/components/ResourceBadge';
import { CopyJsonButton, SchemaTable } from '@/components/formats/DataFormatsShared';
import { BRAND } from '@/config/brand';
import {
  ASSESSMENT_DATA_ROWS,
  ASSESSMENT_ENVELOPE_ROWS,
  ASSESSMENT_HEADER_ROWS,
  ASSESSMENT_QUESTION_ROWS,
  ASSESSMENT_SCORE_RECORD_ROWS,
  CHAPTER_ROWS,
  COURSE_ENVELOPE_ROWS,
  COURSE_TREE_ROWS,
  EXAMPLE_ASSESSMENT_JSON,
  EXAMPLE_COURSE_JSON,
  EXAMPLE_PROGRESS_JSON,
  LESSON_RESOURCE_ROWS,
  LLM_AUTHORING_PROMPT,
  LLM_EXAM_PROMPT,
  PROGRESS_STATE_ROWS,
  RESOURCE_KINDS,
  STORED_FILE_REF_ROWS,
  SUB_LESSON_ROWS,
  SUPPLEMENT_ROWS,
} from '@/data/dataFormatsContent';

export function OverviewSection() {
  return (
    <section
      id="overview"
      className="space-y-4 scroll-mt-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-6 shadow-xs"
    >
      <h2 className="text-lg font-bold text-[var(--text-primary)]">1. Overview</h2>
      <p className="text-sm text-[var(--text-secondary)]">
        {BRAND.name} uses three distinct JSON formats so syllabi, portable interactive assessments,
        and personal study state stay clean and portable:
      </p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4">
          <h3 className="mb-1 text-sm font-semibold text-[var(--text-primary)]">
            Course Export JSON (<code className="font-mono text-xs">.course.json</code>)
          </h3>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Packages a complete <code className="font-mono">CourseTree</code> (chapters, lessons,
            prerequisites, material links, embedded interactive assessments, or optional
            base64-encoded uploaded files) inside a versioned envelope. Used by{' '}
            <strong>Export Course</strong> and <strong>Import Course</strong>.
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4">
          <h3 className="mb-1 text-sm font-semibold text-[var(--text-primary)]">
            Assessment JSON (<code className="font-mono text-xs">.assessment.json</code>)
          </h3>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Packages an interactive exam or assignment (
            <code className="font-mono">AssessmentData</code> with KaTeX math and optional header
            image attachments) for importing or exporting directly inside any material row or the
            visual builder.
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4">
          <h3 className="mb-1 text-sm font-semibold text-[var(--text-primary)]">
            Progress Backup JSON
          </h3>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Stores your personal <code className="font-mono">done</code> /{' '}
            <code className="font-mono">learning</code> /{' '}
            <code className="font-mono">skipped</code> statuses, bookmarked course slugs, and{' '}
            <code className="font-mono">assessmentScores</code>. Used by{' '}
            <strong>Backup Progress</strong> on any course page.
          </p>
        </div>
      </div>
    </section>
  );
}

export function CourseJsonSection() {
  return (
    <section
      id="course-json"
      className="space-y-6 scroll-mt-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-6 shadow-xs"
    >
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          2. Course Package &amp; JSON Format (<code className="font-mono text-base">.course.zip</code> /{' '}
          <code className="font-mono text-base">.course.json</code>)
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Exporting a course with uploaded files downloads a{' '}
          <code className="font-mono text-xs">.course.zip</code> archive containing{' '}
          <code className="font-mono text-xs">course.json</code> at the root and attached binaries
          under <code className="font-mono text-xs">files/&lt;fileId&gt;-&lt;filename&gt;</code>.
          Courses without uploaded files (or exported with{' '}
          <span className="font-medium">Include uploaded files</span> unchecked) download a
          lightweight <code className="font-mono text-xs">.course.json</code> envelope. When
          importing, you may provide a <code className="font-mono text-xs">.course.zip</code>{' '}
          archive, a v2 <code className="font-mono text-xs">.course.json</code> envelope, or a bare{' '}
          <code className="font-mono text-xs">CourseTree</code> object.
        </p>
      </div>

      <SchemaTable title="Export Envelope (CourseExportEnvelope)" rows={COURSE_ENVELOPE_ROWS} />
      <SchemaTable title="CourseTree" rows={COURSE_TREE_ROWS} />
      <SchemaTable title="Chapter" rows={CHAPTER_ROWS} />
      <SchemaTable title="SubLesson" rows={SUB_LESSON_ROWS} />
      <SchemaTable title="Supplement & SpineSupplement" rows={SUPPLEMENT_ROWS} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SchemaTable title="LessonResource (3-way XOR rule)" rows={LESSON_RESOURCE_ROWS} />
        <SchemaTable title="StoredFileRef" rows={STORED_FILE_REF_ROWS} />
      </div>

      {/* Course Term & Allowed Resource Kinds */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Course Term (<code className="font-mono text-xs">year</code> &amp;{' '}
            <code className="font-mono text-xs">semester</code>)
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Both fields are optional and formatted together via{' '}
            <code className="font-mono">formatCourseTerm(course)</code> (e.g.{' '}
            <code className="font-mono">Year 1 · 1st Semester</code>):
          </p>
          <ul className="space-y-1.5 pt-1 text-xs text-[var(--text-secondary)]">
            <li className="rounded border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1.5 font-mono">
              year: integer 1..10
            </li>
            <li className="rounded border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2.5 py-1.5 font-mono">
              semester: 1 (1st Semester) | 2 (2nd Semester)
            </li>
          </ul>
        </div>

        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Allowed <code className="font-mono text-xs">ResourceKind</code> Values
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Each <code className="font-mono">LessonResource.kind</code> must be one of these{' '}
            {RESOURCE_KINDS.length} keys:
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {RESOURCE_KINDS.map((kind) => (
              <span
                key={kind}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-2 py-1 text-xs"
              >
                <ResourceBadge kind={kind} className="text-[11px]" />
                <code className="font-mono text-[var(--text-secondary)]">{kind}</code>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Direct Milestone Chapters & ID Rules */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Direct Milestone Chapters (<code className="font-mono text-xs">lessons: []</code>)
          </h3>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            A chapter with an empty <code className="font-mono">lessons: []</code> array acts as a
            single-unit milestone chapter (great for capstones, exams, or short modules). It supports{' '}
            <code className="font-mono">notes</code>, <code className="font-mono">prerequisites</code>
            , and <code className="font-mono">resources</code>, and is directly trackable as 1 item
            in both the tree canvas and checklist view.
          </p>
        </div>

        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            ID Prefix, Uniqueness &amp; Re-keying Rules
          </h3>
          <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-[var(--text-secondary)]">
            <li>
              <code className="font-mono">coursePrefix</code> is the lowercase alphanumeric
              characters of <code className="font-mono">code</code> (e.g.{' '}
              <code className="font-mono">STAT101</code> → <code className="font-mono">stat101</code>
              ).
            </li>
            <li>
              All chapter, lesson, and supplement <code className="font-mono">id</code> values
              share <strong>one uniqueness namespace</strong> and must start with{' '}
              <code className="font-mono">{'<coursePrefix>-'}</code>.
            </li>
            <li>
              <strong>Import behavior:</strong> importing automatically re-derives canonical
              chapter, lesson, and supplement IDs from <code className="font-mono">code</code> and
              titles while remapping <code className="font-mono">prerequisites</code> within the
              same file—so prerequisites only need to reference IDs present in that file.
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

export function AssessmentJsonSection() {
  return (
    <section
      id="assessment-json"
      className="space-y-6 scroll-mt-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-6 shadow-xs"
    >
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          3. Interactive Exams &amp; Assignments JSON (
          <code className="font-mono text-base">.assessment.json</code>)
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Interactive assessments can live either embedded inside a{' '}
          <code className="font-mono text-xs">LessonResource.assessment</code> or as a dedicated{' '}
          <code className="font-mono text-xs">.assessment.json</code> file. Both the full{' '}
          <code className="font-mono text-xs">AssessmentExportEnvelope</code> and a bare{' '}
          <code className="font-mono text-xs">AssessmentData</code> object are accepted on import.
        </p>
      </div>

      <SchemaTable
        title="AssessmentExportEnvelope (.assessment.json)"
        rows={ASSESSMENT_ENVELOPE_ROWS}
      />
      <SchemaTable title="AssessmentData" rows={ASSESSMENT_DATA_ROWS} />
      <SchemaTable title="AssessmentQuestion" rows={ASSESSMENT_QUESTION_ROWS} />
      <SchemaTable title="AssessmentQuestionHeader" rows={ASSESSMENT_HEADER_ROWS} />

      <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          KaTeX LaTeX Math Syntax &amp; JSON Escaping Guide
        </h3>
        <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-[var(--text-secondary)]">
          <li>
            <strong>Inline math:</strong> <code className="font-mono">$...$</code> or{' '}
            <code className="font-mono">\(...\)</code> (for example,{' '}
            <code className="font-mono">$\Theta(n \log n)$</code>).
          </li>
          <li>
            <strong>Display math:</strong> <code className="font-mono">$$...$$</code> or{' '}
            <code className="font-mono">\[...\]</code> (for example,{' '}
            <code className="font-mono">$$T(n) = 2T(n/2) + n$$</code>).
          </li>
          <li>
            <strong>Literal currency &amp; escaped dollars:</strong> Escaped{' '}
            <code className="font-mono">\$</code> and currency amounts like{' '}
            <code className="font-mono">$50</code> render as plain text.
          </li>
          <li>
            <strong>JSON escaping reminder:</strong> Inside JSON strings, every LaTeX backslash must
            be doubled (e.g.{' '}
            <code className="font-mono">&quot;\\frac&#123;a&#125;&#123;b&#125;&quot;</code>,{' '}
            <code className="font-mono">&quot;\\Theta(n \\log n)&quot;</code>,{' '}
            <code className="font-mono">&quot;\\(x^2\\)&quot;</code>).
          </li>
        </ul>
      </div>
    </section>
  );
}

export function ProgressBackupSection() {
  return (
    <section
      id="progress-json"
      className="space-y-5 scroll-mt-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-6 shadow-xs"
    >
      <h2 className="text-lg font-bold text-[var(--text-primary)]">
        4. Progress Backup JSON Format
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">
        Exported from <strong>Backup Progress</strong> on any course page (default download filename{' '}
        <code className="font-mono text-xs">{BRAND.progressBackupFilename}</code>). Validated
        strictly by <code className="font-mono text-xs">ProgressStateSchema</code>.
      </p>

      <SchemaTable title="ProgressState" rows={PROGRESS_STATE_ROWS} />
      <SchemaTable title="AssessmentScoreRecord" rows={ASSESSMENT_SCORE_RECORD_ROWS} />

      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4 text-xs text-[var(--text-secondary)]">
        <strong>How skipped items affect progress:</strong> Marking an item as{' '}
        <code className="font-mono">skipped</code> reduces the required denominator (
        <code className="font-mono">required = total - skipped</code>). For example, skipping 1 of 4
        items changes the chapter progress fraction from <code className="font-mono">0/4</code> to{' '}
        <code className="font-mono">0/3</code>.
      </div>
    </section>
  );
}

export function ExamplesSection() {
  return (
    <section
      id="examples"
      className="space-y-6 scroll-mt-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-6 shadow-xs"
    >
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">5. Full Valid Examples</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          All three examples below pass strict schema validation and can be imported directly into
          the app.
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Course Export Example (<code className="font-mono text-xs">stat101.course.json</code>)
          </h3>
          <CopyJsonButton text={EXAMPLE_COURSE_JSON} label="Copy Course JSON" />
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Demonstrates 3 chapters (including a direct milestone Chapter 3 with{' '}
          <code className="font-mono">lessons: []</code>), cross-chapter prerequisites,{' '}
          <code className="font-mono">Preparatory</code> department,{' '}
          <code className="font-mono">Year 1 · 1st Semester</code>,{' '}
          <code className="font-mono">recommended: true</code> pins, and an embedded interactive
          LaTeX <code className="font-mono">assessment</code>.
        </p>
        <pre className="max-h-96 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4 font-mono text-xs text-[var(--text-primary)]">
          <code>{EXAMPLE_COURSE_JSON}</code>
        </pre>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Interactive Exam Example (
            <code className="font-mono text-xs">asymptotics.assessment.json</code>)
          </h3>
          <CopyJsonButton text={EXAMPLE_ASSESSMENT_JSON} label="Copy Exam JSON" />
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Demonstrates an <code className="font-mono">.assessment.json</code> envelope covering all
          four question types (<code className="font-mono">mcq</code>,{' '}
          <code className="font-mono">multi-select</code>,{' '}
          <code className="font-mono">true-false</code>,{' '}
          <code className="font-mono">short-answer</code>) with inline and display KaTeX math.
        </p>
        <pre className="max-h-96 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4 font-mono text-xs text-[var(--text-primary)]">
          <code>{EXAMPLE_ASSESSMENT_JSON}</code>
        </pre>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Progress Backup Example (
            <code className="font-mono text-xs">{BRAND.progressBackupFilename}</code>)
          </h3>
          <CopyJsonButton text={EXAMPLE_PROGRESS_JSON} label="Copy Progress JSON" />
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Demonstrates <code className="font-mono">done</code>,{' '}
          <code className="font-mono">learning</code>, and{' '}
          <code className="font-mono">skipped</code> statuses, milestone chapter ID{' '}
          <code className="font-mono">stat101-ch3-applied-data-lab-capstone</code>, and persisted{' '}
          <code className="font-mono">assessmentScores</code>.
        </p>
        <pre className="max-h-80 overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4 font-mono text-xs text-[var(--text-primary)]">
          <code>{EXAMPLE_PROGRESS_JSON}</code>
        </pre>
      </div>
    </section>
  );
}

export function LlmPromptsSection() {
  return (
    <section
      id="llm-prompt"
      className="space-y-6 scroll-mt-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-1)] p-6 shadow-xs"
    >
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">6. Prompts for an LLM</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Use these prompts with any LLM to generate directly importable course trees (
          <code className="font-mono text-xs">.course.json</code>) or interactive exams and
          assignments (<code className="font-mono text-xs">.assessment.json</code>).
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Course Roadmap Prompt (<code className="font-mono text-xs">.course.json</code>)
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Generates a complete syllabus with optional embedded interactive assessments and
              recommended pins.
            </p>
          </div>
          <CopyJsonButton text={LLM_AUTHORING_PROMPT} label="Copy LLM Prompt" />
        </div>

        <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
          <code>{LLM_AUTHORING_PROMPT}</code>
        </pre>
      </div>

      <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Interactive Exam &amp; Assignment Prompt (
              <code className="font-mono text-xs">.assessment.json</code>)
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Generates a KaTeX-enabled exam or assignment you can paste into any Interactive
              material row.
            </p>
          </div>
          <CopyJsonButton text={LLM_EXAM_PROMPT} label="Copy Exam Prompt" />
        </div>

        <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-4 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
          <code>{LLM_EXAM_PROMPT}</code>
        </pre>
      </div>
    </section>
  );
}
