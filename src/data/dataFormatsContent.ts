import { BRAND } from '@/config/brand';
import { EXAMPLE_COURSE_EXPORT } from '@/data/exampleCourseExport';
import { EXAMPLE_PROGRESS_BACKUP } from '@/data/exampleProgressBackup';
import {
  ASSESSMENT_EXPORT_FORMAT,
  ASSESSMENT_EXPORT_VERSION,
  type AssessmentExportEnvelope,
} from '@/lib/assessmentExchange';
import { RESOURCE_BADGE_STYLES } from '@/lib/theme';

export interface FieldRow {
  field: string;
  type: string;
  required: string;
  details: string;
}

export interface TocItem {
  href: string;
  label: string;
}

export const RESOURCE_KINDS = Object.keys(RESOURCE_BADGE_STYLES) as Array<
  keyof typeof RESOURCE_BADGE_STYLES
>;

export const EXAMPLE_ASSESSMENT_EXPORT: AssessmentExportEnvelope = {
  format: ASSESSMENT_EXPORT_FORMAT,
  version: ASSESSMENT_EXPORT_VERSION,
  exportedAt: '2026-11-21T00:00:00.000Z',
  title: 'Midterm Practice: Asymptotics & Recurrences',
  kind: 'exam',
  assessment: {
    mode: 'exam',
    instructions:
      'Solve each question carefully. Inline math uses $...$ and display equations use $$T(n) = 2T(n/2) + n$$.',
    timeLimitMinutes: 20,
    passingScorePercent: 70,
    shuffleQuestions: false,
    questions: [
      {
        id: 'q1-master-theorem',
        type: 'mcq',
        header: {
          text: 'What is the tight asymptotic bound for $$T(n) = 2T(n/2) + n$$?',
        },
        options: ['$\\Theta(n)$', '$\\Theta(n \\log n)$', '$\\Theta(n^2)$', '$\\Theta(\\log n)$'],
        correctIndices: [1],
        points: 2,
        explanation:
          'By Master Theorem Case 2 with $a = 2, b = 2, f(n) = \\Theta(n^{\\log_2 2})$, $T(n) = \\Theta(n \\log n)$.',
      },
      {
        id: 'q2-upper-bounds',
        type: 'multi-select',
        header: {
          text: 'Select every function $g(n)$ satisfying $g(n) = O(n \\log n)$.',
        },
        options: ['$n$', '$n \\log n$', '$n^2$', '$\\log n$'],
        correctIndices: [0, 1, 3],
        points: 2,
        explanation:
          '$n$, $\\log n$, and $n \\log n$ are all bounded above by $c \\cdot n \\log n$ for large $n$.',
      },
      {
        id: 'q3-theta-equivalence',
        type: 'true-false',
        header: {
          text: 'If $f(n) = \\Theta(g(n))$, then both $f(n) = O(g(n))$ and $f(n) = \\Omega(g(n))$ hold.',
        },
        options: ['True', 'False'],
        correctIndices: [0],
        points: 1,
        explanation: 'Big-Theta characterizes both an asymptotic upper and lower bound.',
      },
      {
        id: 'q4-recurrence-degree',
        type: 'short-answer',
        header: {
          text: 'For $T(n) = 4T(n/2) + n$, what integer exponent $c$ gives $T(n) = \\Theta(n^c)$?',
        },
        acceptedAnswers: ['2'],
        caseSensitive: false,
        points: 1,
        explanation: 'Since $\\log_2 4 = 2$, Case 1 yields $\\Theta(n^2)$.',
      },
    ],
  },
};

export const EXAMPLE_COURSE_JSON = JSON.stringify(EXAMPLE_COURSE_EXPORT, null, 2);
export const EXAMPLE_ASSESSMENT_JSON = JSON.stringify(EXAMPLE_ASSESSMENT_EXPORT, null, 2);
export const EXAMPLE_PROGRESS_JSON = JSON.stringify(EXAMPLE_PROGRESS_BACKUP, null, 2);

export const LLM_AUTHORING_PROMPT = `Design a college course roadmap and provide the output as a downloadable .course.json file (named <slug>.course.json) containing ONLY valid JSON (no markdown fences, no commentary) matching the ${BRAND.name} ".course.json" export envelope — do not dump the raw JSON inline in chat unless file creation is unavailable in your environment.

1. Envelope structure:
{
  "format": "college-course-tree",
  "version": 2,
  "exportedAt": "2026-11-21T00:00:00.000Z",
  "course": { ... }
}
Do not include "attachments".

2. CourseTree ("course") fields:
- "slug" (required, string): lowercase kebab-case, regex ^[a-z0-9-]+$ (e.g. "math101-calculus-i").
- "code" (required, string, min 2 chars): course code (e.g. "MATH101").
- "title" (required, string, min 2 chars): course title.
- "department" (required, string, min 2 chars): department name; use "Preparatory" as default if unsure.
- "year" (optional, integer 1–10): study year; omit if unscheduled.
- "semester" (optional, 1 | 2): 1 for 1st Semester, 2 for 2nd Semester; omit if unscheduled.
- "credits" (optional, positive integer): credit hours.
- "description" (required, non-empty string): concise course overview.
- "chapters" (required, non-empty array of Chapter objects).
- "supplements" (optional, SpineSupplement[]): spine-level Supplements placed before, between, or after chapters.

3. Chapter fields:
- "id" (required, string): unique across ALL chapters, lessons, and supplements, prefixed with "<prefix>-" where <prefix> is the lowercase alphanumeric characters of "code" (canonical: "<prefix>-ch<order>-<slugified-title>").
- "order" (required, positive integer): sequential 1, 2, 3, ...
- "title" (required, non-empty string): e.g. "1. Limits & Continuity".
- "weekRange" (optional, string): e.g. "Week 1" or "Week 1-3".
- "description" (required, non-empty string): chapter summary.
- "notes" (optional, string): study tips or context.
- "prerequisites" (optional, string[]): array of chapter, lesson, or supplement IDs present in this same course (no self-references).
- "resources" (optional, LessonResource[]): chapter-level study materials.
- "lessons" (required, SubLesson[]): array of lessons, OR an empty array [] for a single-unit milestone chapter tracked directly without sub-lessons.
- "supplements" (optional, Supplement[]): child supplements attached to this chapter (canonical ID: "<prefix>-ch<order>-s<n>-<slug>").

4. SubLesson fields:
- "id" (required, string): unique across ALL chapters, lessons, and supplements, prefixed with "<prefix>-" (canonical: "<prefix>-ch<chapterOrder>-l<lessonOrder>-<slugified-title>").
- "title" (required, non-empty string).
- "summary" (required, non-empty string).
- "notes" (optional, string).
- "side" (optional, "left" | "right"): omit to auto-balance or specify layout side.
- "prerequisites" (optional, string[]): chapter, lesson, or supplement IDs present in this same course (no self-references).
- "resources" (required, LessonResource[]): may be [] or a list of materials.
- "supplements" (optional, Supplement[]): child supplements attached to this lesson (canonical ID: "<prefix>-ch<chapterOrder>-l<lessonOrder>-s<n>-<slug>").

5. Supplement & SpineSupplement fields (optional supplements):
- "id" (required, string): unique in the same "<prefix>-" namespace:
  - Spine supplement: "<prefix>-s<order>-<slug>"
  - Spine child supplement: "<prefix>-s<parentOrder>-s<childOrder>-<slug>"
  - Chapter child supplement: "<prefix>-ch<chapterOrder>-s<nodeOrder>-<slug>"
  - Lesson child supplement: "<prefix>-ch<chapterOrder>-l<lessonOrder>-s<nodeOrder>-<slug>"
- "title" (required, non-empty string) & "summary" (required, non-empty string).
- "notes" (optional, string) & "weekRange" (optional, string).
- "trackable" (optional, boolean): defaults to true; set false for informational-only supplements excluded from progress %.
- "side" (optional): "left" | "right" (for chapter/spine-child), or "left" | "right" | "up" | "down" (for lesson child supplements).
- "customFields" (optional): [{ "label": "...", "value": "...", "type": "text" | "link" | "badge" | "date" }] (date values must be DD/MM/YYYY).
- "prerequisites" (optional, string[]) & "resources" (required, LessonResource[], may be []).
- SpineSupplement only: "afterChapterOrder" (required, integer >= 0; 0 = before Chapter 1, N = after Chapter N) and optional "children" (Supplement[]).

6. LessonResource fields (3-way XOR payload):
- "title" (required, non-empty string).
- "kind" (required): EXACTLY one of ${RESOURCE_KINDS.map((k) => `"${k}"`).join(' | ')}.
- "recommended" (optional, boolean): true to pin to the top of the materials list.
- Provide EXACTLY ONE of "url" OR "assessment" (do NOT include "file"):
  - "url": valid "https://..." URL.
  - "assessment": interactive exam or assignment object:
    {
      "mode": "exam" | "assignment",
      "instructions": "optional string (supports KaTeX $...$ and $$...$$)",
      "timeLimitMinutes": 20, // optional positive int (exam mode)
      "passingScorePercent": 70, // optional number 0..100
      "shuffleQuestions": false, // optional boolean
      "questions": [
        {
          "id": "unique-q-id",
          "type": "mcq" | "multi-select" | "true-false" | "short-answer",
          "header": { "text": "Question prompt with optional KaTeX $...$", "imageUrl": "https://... (optional)" },
          "options": ["Choice A", "Choice B"], // required for mcq (min 2), multi-select (min 2), optional ["True","False"] for true-false
          "correctIndices": [0], // required for mcq (exact length 1), multi-select (min 1), true-false (exact length 1, 0 or 1)
          "acceptedAnswers": ["ans"], // required for short-answer (min 1 non-empty string)
          "caseSensitive": false, // optional boolean for short-answer
          "points": 1, // optional positive number
          "hint": "optional hint for assignment mode",
          "explanation": "optional post-check/review explanation"
        }
      ]
    }

7. LaTeX & Strict rules:
- Use KaTeX math ($...$, $$...$$, \\\\(...\\\\), \\\\[...\\\\]) in assessment instructions, question headers, options, hints, and explanations. Always double-escape backslashes inside JSON strings (e.g. "\\\\frac{a}{b}", "\\\\Theta(n \\\\log n)").
- All chapter, lesson, and supplement IDs share ONE uniqueness namespace and must start with "<prefix>-".
- Every ID in "prerequisites" must exist in this same course (import re-derives canonical IDs from code/titles and remaps prerequisites within the file automatically).
- Do NOT invent or include any unlisted, extra, or time/duration fields—use ONLY the exact field names listed above.`;

export const LLM_EXAM_PROMPT = `Design an interactive exam or assignment and provide the output as a downloadable .assessment.json file (named <topic>.assessment.json) containing ONLY valid JSON (no markdown fences, no commentary) matching the ".assessment.json" export envelope — do not dump the raw JSON inline in chat unless file creation is unavailable in your environment.

1. Envelope structure:
{
  "format": "college-assessment",
  "version": 1,
  "exportedAt": "2026-11-21T00:00:00.000Z",
  "title": "Descriptive Exam or Assignment Title",
  "kind": "exam", // "exam" | "assignment"
  "assessment": {
    "mode": "exam", // "exam" | "assignment"
    "instructions": "Optional instructions supporting KaTeX $...$ and $$...$$.",
    "timeLimitMinutes": 20, // optional positive integer (exam mode)
    "passingScorePercent": 70, // optional number (0..100)
    "shuffleQuestions": false, // optional boolean
    "questions": [ ... ] // required, at least 1 question
  }
}
Do not include "attachments" or "imageFile".

2. AssessmentQuestion fields (each question "id" must be unique):
- "id" (required, non-empty string): e.g. "q1-limits".
- "type" (required): "mcq" | "multi-select" | "true-false" | "short-answer".
- "header" (required): { "text": "Question prompt", "imageUrl": "https://... (optional)" } — at least one of "text" or "imageUrl" must be non-empty.
- Type-specific rules:
  - "mcq": "options" (min 2 non-empty strings), "correctIndices" (array of EXACTLY 1 valid index).
  - "multi-select": "options" (min 2 non-empty strings), "correctIndices" (array of 1+ unique valid indices).
  - "true-false": "options" (optional, defaults to ["True", "False"]), "correctIndices" ([0] or [1]).
  - "short-answer": "acceptedAnswers" (array of 1+ non-empty strings), optional "caseSensitive" (boolean, default false).
- Optional fields on all types: "points" (positive number, default 1), "hint" (helpful nudge for Assignment mode), "explanation" (solution walkthrough shown after checking/submitting).

3. KaTeX LaTeX Math & JSON Escaping:
- Inline math: "$...$" or "\\\\(...\\\\)". Display math: "$$...$$" or "\\\\[...\\\\]".
- Escaped dollar signs ("\\\\$") and currency amounts ("$50") stay plain text.
- CRITICAL: Double-escape every LaTeX backslash in JSON strings, e.g. "$\\\\Theta(n \\\\log n)$", "$$T(n) = 2T(n/2) + n$$", "$\\\\frac{d}{dx} x^2 = 2x$".
- Include a balanced mix of "mcq", "multi-select", "true-false", and "short-answer" questions.`;

export const TOC_ITEMS: readonly TocItem[] = [
  { href: '#overview', label: '1. Overview' },
  { href: '#course-json', label: '2. Course JSON Format' },
  { href: '#assessment-json', label: '3. Interactive Exams & Assignments JSON' },
  { href: '#progress-json', label: '4. Progress Backup JSON Format' },
  { href: '#examples', label: '5. Full Valid Examples' },
  { href: '#llm-prompt', label: '6. Prompts for an LLM' },
];

export const COURSE_ENVELOPE_ROWS: readonly FieldRow[] = [
  {
    field: 'format',
    type: '"college-course-tree"',
    required: 'Required (envelope)',
    details: 'Constant format identifier for .course.json exports.',
  },
  {
    field: 'version',
    type: '2',
    required: 'Required (envelope)',
    details: 'Schema version integer (currently 2).',
  },
  {
    field: 'exportedAt',
    type: 'string (ISO-8601)',
    required: 'Required (envelope)',
    details: 'UTC timestamp when the export was generated.',
  },
  {
    field: 'course',
    type: 'CourseTree',
    required: 'Required (envelope)',
    details: 'The full course tree definition.',
  },
  {
    field: 'attachments',
    type: 'Attachment[]',
    required: 'Optional',
    details:
      'Included inside course.json when exporting a .course.zip with uploaded files. Each entry has { id, name, mimeType, sizeBytes, path } where path points to "files/<fileId>-<filename>" inside the ZIP archive.',
  },
];

export const COURSE_TREE_ROWS: readonly FieldRow[] = [
  {
    field: 'slug',
    type: 'string',
    required: 'Required',
    details:
      'Lowercase kebab-case URL identifier matching ^[a-z0-9-]+$ (import appends -2, -3 if a slug already exists).',
  },
  {
    field: 'code',
    type: 'string',
    required: 'Required',
    details: 'Course code, minimum 2 characters (e.g. "STAT101").',
  },
  {
    field: 'title',
    type: 'string',
    required: 'Required',
    details: 'Human-readable course title, minimum 2 characters.',
  },
  {
    field: 'department',
    type: 'string',
    required: 'Required',
    details:
      'Department grouping label (min 2 trimmed chars). Lenient import defaults missing/blank values to "Preparatory".',
  },
  {
    field: 'year',
    type: 'number (int 1..10)',
    required: 'Optional',
    details: 'Academic year (1 to 10), or omitted if unscheduled.',
  },
  {
    field: 'semester',
    type: '1 | 2',
    required: 'Optional',
    details: '1 (1st Semester) or 2 (2nd Semester), or omitted if unscheduled.',
  },
  {
    field: 'credits',
    type: 'number (int > 0)',
    required: 'Optional',
    details: 'Positive integer credit hours.',
  },
  {
    field: 'description',
    type: 'string',
    required: 'Required',
    details: 'Non-empty course overview shown in the header and search.',
  },
  {
    field: 'chapters',
    type: 'Chapter[]',
    required: 'Required',
    details: 'At least 1 chapter.',
  },
  {
    field: 'supplements',
    type: 'SpineSupplement[]',
    required: 'Optional',
    details: 'Spine-level Supplements placed before, between, or after chapters.',
  },
];

export const CHAPTER_ROWS: readonly FieldRow[] = [
  {
    field: 'id',
    type: 'string',
    required: 'Required',
    details:
      'Unique item ID starting with "<coursePrefix>-". Canonical form: "<prefix>-ch<order>-<slugified-title>".',
  },
  {
    field: 'order',
    type: 'number (int > 0)',
    required: 'Required',
    details: '1-based display order along the spine (1, 2, 3, ...).',
  },
  {
    field: 'title',
    type: 'string',
    required: 'Required',
    details: 'Non-empty chapter title (e.g. "1. Descriptive Statistics").',
  },
  {
    field: 'weekRange',
    type: 'string',
    required: 'Optional',
    details: 'Schedule hint (e.g. "Week 1" or "Week 1-3").',
  },
  {
    field: 'description',
    type: 'string',
    required: 'Required',
    details: 'Non-empty chapter summary shown in the Chapter Overview drawer.',
  },
  {
    field: 'notes',
    type: 'string',
    required: 'Optional',
    details: 'Additional study notes displayed in the Notes tab.',
  },
  {
    field: 'prerequisites',
    type: 'string[]',
    required: 'Optional',
    details:
      'IDs of prerequisite chapters, lessons, or supplements in the same course. Cannot reference itself.',
  },
  {
    field: 'resources',
    type: 'LessonResource[]',
    required: 'Optional',
    details: 'Chapter-level materials (slides, documents, labs, etc.).',
  },
  {
    field: 'lessons',
    type: 'SubLesson[]',
    required: 'Required',
    details:
      'Sub-lessons belonging to this chapter. Set lessons: [] to create a single-unit milestone chapter.',
  },
  {
    field: 'supplements',
    type: 'Supplement[]',
    required: 'Optional',
    details: 'Child supplements branching off this chapter.',
  },
];

export const SUB_LESSON_ROWS: readonly FieldRow[] = [
  {
    field: 'id',
    type: 'string',
    required: 'Required',
    details:
      'Unique item ID starting with "<coursePrefix>-". Canonical form: "<prefix>-ch<chapterOrder>-l<lessonOrder>-<slugified-title>".',
  },
  {
    field: 'title',
    type: 'string',
    required: 'Required',
    details: 'Non-empty lesson title.',
  },
  {
    field: 'summary',
    type: 'string',
    required: 'Required',
    details: 'Non-empty lesson summary shown in the Lesson drawer.',
  },
  {
    field: 'notes',
    type: 'string',
    required: 'Optional',
    details: 'Optional detailed notes for the Notes tab.',
  },
  {
    field: 'side',
    type: '"left" | "right"',
    required: 'Optional',
    details: 'Branch side on the tree canvas; auto-balanced when omitted.',
  },
  {
    field: 'prerequisites',
    type: 'string[]',
    required: 'Optional',
    details:
      'IDs of prerequisite chapters, lessons, or supplements in the same course. Cannot reference itself.',
  },
  {
    field: 'resources',
    type: 'LessonResource[]',
    required: 'Required',
    details: 'Array of materials (may be [] if none).',
  },
  {
    field: 'supplements',
    type: 'Supplement[]',
    required: 'Optional',
    details: 'Child supplements branching off this sub-lesson.',
  },
];

export const SUPPLEMENT_ROWS: readonly FieldRow[] = [
  {
    field: 'id',
    type: 'string',
    required: 'Required',
    details:
      'Unique ID in "<prefix>-": "<prefix>-s<order>-<slug>" (spine), "<prefix>-s<p>-s<c>-<slug>" (spine child), "<prefix>-ch<c>-s<n>-<slug>" (chapter), or "<prefix>-ch<c>-l<l>-s<n>-<slug>" (lesson).',
  },
  {
    field: 'title',
    type: 'string',
    required: 'Required',
    details: 'Non-empty supplement title.',
  },
  {
    field: 'summary',
    type: 'string',
    required: 'Required',
    details: 'Non-empty summary shown in the Supplement drawer (?supplement=<id>).',
  },
  {
    field: 'notes',
    type: 'string',
    required: 'Optional',
    details: 'Additional study notes displayed in the Notes tab.',
  },
  {
    field: 'weekRange',
    type: 'string',
    required: 'Optional',
    details: 'Schedule hint (e.g. "Week 1" or "Week 1-3").',
  },
  {
    field: 'trackable',
    type: 'boolean',
    required: 'Optional',
    details: 'Defaults to true. Set false for informational-only supplements excluded from progress %.',
  },
  {
    field: 'side',
    type: '"left" | "right" | "up" | "down"',
    required: 'Optional',
    details: 'Branch side (up/down supported on lesson child supplements).',
  },
  {
    field: 'customFields',
    type: 'CustomField[]',
    required: 'Optional',
    details:
      'Typed metadata fields: { label, value, type: "text" | "link" | "badge" | "date" } (DD/MM/YYYY for dates).',
  },
  {
    field: 'prerequisites',
    type: 'string[]',
    required: 'Optional',
    details: 'IDs of prerequisite chapters, lessons, or supplements in the same course.',
  },
  {
    field: 'resources',
    type: 'LessonResource[]',
    required: 'Required',
    details: 'Array of materials (may be [] if none).',
  },
  {
    field: 'afterChapterOrder',
    type: 'number (int >= 0)',
    required: 'Required (SpineSupplement)',
    details: '0 places before Chapter 1; N places after Chapter N.',
  },
  {
    field: 'children',
    type: 'Supplement[]',
    required: 'Optional (SpineSupplement)',
    details: 'Child supplements branching off a spine Supplement.',
  },
];

export const LESSON_RESOURCE_ROWS: readonly FieldRow[] = [
  {
    field: 'title',
    type: 'string',
    required: 'Required',
    details: 'Display label for the material.',
  },
  {
    field: 'kind',
    type: 'ResourceKind',
    required: 'Required',
    details: `One of the ${RESOURCE_KINDS.length} ResourceKind tags listed below.`,
  },
  {
    field: 'recommended',
    type: 'boolean',
    required: 'Optional',
    details: 'When true, pins this material to the top of the list.',
  },
  {
    field: 'url',
    type: 'string (URL)',
    required: 'XOR payload',
    details:
      'Valid external URL (e.g. https://...). Provide EXACTLY ONE of url, file, or assessment.',
  },
  {
    field: 'file',
    type: 'StoredFileRef',
    required: 'XOR payload',
    details:
      'Uploaded IndexedDB file reference. When authoring JSON manually or via an LLM, use url or assessment.',
  },
  {
    field: 'assessment',
    type: 'AssessmentData',
    required: 'XOR payload',
    details:
      'Interactive exam or assignment definition (questions, mode, grading options).',
  },
];

export const STORED_FILE_REF_ROWS: readonly FieldRow[] = [
  {
    field: 'id',
    type: 'string',
    required: 'Required',
    details: 'Format "<coursePrefix>-file-<8 hex>", preserved across title edits.',
  },
  {
    field: 'name',
    type: 'string',
    required: 'Required',
    details: 'Original filename (e.g. "lecture-01.pdf").',
  },
  {
    field: 'mimeType',
    type: 'string',
    required: 'Required',
    details: 'MIME type string (e.g. "application/pdf").',
  },
  {
    field: 'sizeBytes',
    type: 'number (int >= 0)',
    required: 'Required',
    details: 'File size in bytes.',
  },
];

export const ASSESSMENT_ENVELOPE_ROWS: readonly FieldRow[] = [
  {
    field: 'format',
    type: '"college-assessment"',
    required: 'Required (envelope)',
    details: 'Constant format identifier for .assessment.json exports.',
  },
  {
    field: 'version',
    type: '2',
    required: 'Required (envelope)',
    details: 'Schema version integer (currently 2).',
  },
  {
    field: 'exportedAt',
    type: 'string (ISO-8601)',
    required: 'Required (envelope)',
    details: 'UTC timestamp when the assessment was exported.',
  },
  {
    field: 'title',
    type: 'string',
    required: 'Optional',
    details: 'Suggested material title when importing into a course row.',
  },
  {
    field: 'kind',
    type: '"exam" | "assignment"',
    required: 'Optional',
    details: 'Suggested ResourceKind when importing.',
  },
  {
    field: 'assessment',
    type: 'AssessmentData',
    required: 'Required (envelope)',
    details: 'Full interactive assessment configuration and question array.',
  },
  {
    field: 'attachments',
    type: 'Attachment[]',
    required: 'Optional',
    details: 'Base64-encoded image attachments matching question.header.imageFile.id.',
  },
];

export const ASSESSMENT_DATA_ROWS: readonly FieldRow[] = [
  {
    field: 'mode',
    type: '"exam" | "assignment"',
    required: 'Required',
    details:
      'exam provides an optional timer, flagging, and end-of-test review; assignment provides per-question Check Answer and Show Hint controls.',
  },
  {
    field: 'instructions',
    type: 'string',
    required: 'Optional',
    details: 'Introductory prompt rendered with KaTeX LaTeX support.',
  },
  {
    field: 'timeLimitMinutes',
    type: 'number (int > 0)',
    required: 'Optional',
    details: 'Positive integer countdown duration in minutes (typically used with mode: "exam").',
  },
  {
    field: 'passingScorePercent',
    type: 'number (0..100)',
    required: 'Optional',
    details: 'Pass threshold percentage (defaults to 70% if omitted).',
  },
  {
    field: 'shuffleQuestions',
    type: 'boolean',
    required: 'Optional',
    details: 'When true, randomizes question order on each attempt.',
  },
  {
    field: 'questions',
    type: 'AssessmentQuestion[]',
    required: 'Required',
    details: 'Non-empty array of questions with unique id values.',
  },
];

export const ASSESSMENT_QUESTION_ROWS: readonly FieldRow[] = [
  {
    field: 'id',
    type: 'string',
    required: 'Required',
    details: 'Non-empty unique identifier within this assessment.',
  },
  {
    field: 'type',
    type: '"mcq" | "multi-select" | "true-false" | "short-answer"',
    required: 'Required',
    details: 'Question interaction and grading mode.',
  },
  {
    field: 'header',
    type: 'AssessmentQuestionHeader',
    required: 'Required',
    details: 'Prompt text and/or header image (at least one required).',
  },
  {
    field: 'options',
    type: 'string[]',
    required: 'Conditional',
    details:
      'Required (min 2 non-empty choices) for mcq and multi-select; optional 2-label array (defaults to ["True", "False"]) for true-false.',
  },
  {
    field: 'correctIndices',
    type: 'number[]',
    required: 'Conditional',
    details:
      'Required for mcq (exact length 1), multi-select (min 1 unique valid index), and true-false ([0] or [1]).',
  },
  {
    field: 'acceptedAnswers',
    type: 'string[]',
    required: 'Conditional',
    details: 'Required (min 1 non-empty string) for short-answer.',
  },
  {
    field: 'caseSensitive',
    type: 'boolean',
    required: 'Optional',
    details: 'Applies to short-answer comparisons (defaults to false).',
  },
  {
    field: 'points',
    type: 'number (> 0)',
    required: 'Optional',
    details: 'Question weight in total score (defaults to 1).',
  },
  {
    field: 'hint',
    type: 'string',
    required: 'Optional',
    details: 'Shown on demand via Show Hint in Assignment mode (supports LaTeX).',
  },
  {
    field: 'explanation',
    type: 'string',
    required: 'Optional',
    details: 'Shown after checking/submitting (supports LaTeX).',
  },
];

export const ASSESSMENT_HEADER_ROWS: readonly FieldRow[] = [
  {
    field: 'text',
    type: 'string',
    required: 'At least one',
    details: 'Question prompt text supporting inline and display KaTeX LaTeX.',
  },
  {
    field: 'imageUrl',
    type: 'string (http(s)://...)',
    required: 'At least one',
    details: 'External HTTP/HTTPS image URL shown in the question header.',
  },
  {
    field: 'imageFile',
    type: 'StoredFileRef',
    required: 'At least one',
    details: 'Uploaded local image stored in IndexedDB and bundled into attachments on export.',
  },
];

export const PROGRESS_STATE_ROWS: readonly FieldRow[] = [
  {
    field: 'version',
    type: '1',
    required: 'Required',
    details: 'Must be literal integer 1.',
  },
  {
    field: 'statuses',
    type: 'Record<courseSlug, Record<itemId, Status>>',
    required: 'Required',
    details:
      'Status is "todo" | "learning" | "done" | "skipped". itemId can be a lesson ID, a single-unit chapter ID, or a trackable supplement ID.',
  },
  {
    field: 'bookmarks',
    type: 'string[]',
    required: 'Required',
    details: 'Array of bookmarked course slugs.',
  },
  {
    field: 'assessmentScores',
    type: 'Record<courseSlug, Record<scoreKey, AssessmentScoreRecord>>',
    required: 'Optional',
    details:
      'Stores interactive exam/assignment scores keyed by "${itemId}::${resourceTitle}".',
  },
];

export const ASSESSMENT_SCORE_RECORD_ROWS: readonly FieldRow[] = [
  {
    field: 'bestScorePercent',
    type: 'number (0..100)',
    required: 'Required',
    details: 'Highest score achieved across attempts, shown as Best: XX%.',
  },
  {
    field: 'latestScorePercent',
    type: 'number (0..100)',
    required: 'Required',
    details: 'Most recent submitted percentage score.',
  },
  {
    field: 'attempts',
    type: 'number (int >= 1)',
    required: 'Required',
    details: 'Total number of completed submissions.',
  },
  {
    field: 'passed',
    type: 'boolean',
    required: 'Required',
    details: 'True if any attempt met passingScorePercent.',
  },
  {
    field: 'updatedAt',
    type: 'string (ISO-8601)',
    required: 'Required',
    details: 'UTC timestamp of the latest recorded attempt.',
  },
];
