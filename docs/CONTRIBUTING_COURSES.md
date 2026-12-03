# Contributing a New College Course Tree

Adding a new course takes just a few minutes and requires no manual SVG coordinate placement—the layout engine automatically arranges chapters along the spine and balances sub-lessons on the left and right branches.

You can author a course in two ways:
1. **In the app (recommended for users & LLM workflows):** Click **+ New Course** (`/editor/new`) to build visually or click **Import Course** to load a `.course.json` file (or bare `CourseTree` JSON). See the built-in schema reference, valid examples, and ready-to-paste LLM authoring prompts at **`/docs/data-formats`**.
2. **As a built-in TypeScript module (for contributors):** Follow the steps below to add a bundled seed course under `src/data/courses/`.

## 1. Create a Course File
Create a new TypeScript file under `src/data/courses/`, e.g. `src/data/courses/math201-linear-algebra.ts`:

```ts
import type { CourseTree } from '@/types/course';

export const math201LinearAlgebra: CourseTree = {
  slug: 'math201-linear-algebra',
  code: 'MATH201',
  title: 'Linear Algebra',
  department: 'Preparatory', // Defaults to 'Preparatory'; homepage catalog groups by department
  year: 2, // Optional integer 1..10
  semester: 1, // Optional: 1 (1st Semester) | 2 (2nd Semester)
  credits: 3,
  description: 'Vector spaces, linear transformations, eigenvalues, and SVD.',
  chapters: [
    {
      id: 'math201-ch1-vectors-matrices',
      order: 1,
      title: '1. Vectors & Matrices',
      weekRange: 'Week 1-3',
      description: 'Linear combinations, Gaussian elimination, and matrix inverses.',
      notes: 'Focus on geometric intuition alongside row-reduction mechanics.',
      lessons: [
        {
          id: 'math201-ch1-l1-vectors-dot-products',
          title: 'Vectors & Dot Products',
          summary: 'Geometric intuition for linear combinations, norms, and orthogonality.',
          notes: 'Verify Cauchy-Schwarz on concrete 2D and 3D examples.',
          side: 'left', // optional: 'left' | 'right' (auto-balanced if omitted)
          resources: [
            {
              title: 'Lecture 01 Slides: Vectors & Linear Combinations',
              url: 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/',
              kind: 'slides', // slides | video | audio | playlist | lab | document | textbook | course | official | exam | assignment
              recommended: true, // optional: pins material to the top of the drawer list
            },
          ],
        },
      ],
    },
    {
      id: 'math201-ch2-capstone-project',
      order: 2,
      title: '2. SVD Image Compression Capstone',
      weekRange: 'Week 4',
      description: 'Milestone chapter tracked directly without sub-lessons.',
      notes: 'Chapters with lessons: [] support notes, prerequisites, and materials.',
      prerequisites: ['math201-ch1-l1-vectors-dot-products'],
      resources: [
        {
          title: 'Capstone Lab Handout',
          url: 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/',
          kind: 'lab',
        },
      ],
      lessons: [],
    },
  ],
};
```

### Schema Rules & Options
Use the following invariant summaries while authoring; [`DATA_MODEL.md`](./DATA_MODEL.md) is the owner for complete schema and invariant definitions:
- `department` is required in strict course data; optional `year` and `semester` use `1..10` and `1 | 2`.
- Direct milestone chapters use `lessons: []`; supplements use the code's spine, chapter, or lesson placement and `trackable` rules.
- Chapter, sub-lesson, and supplement IDs share one course namespace; prerequisites must reference a distinct item in the same course.
- Resources use exactly one payload (`url`, `file`, or `assessment`) and belong to the resource kinds listed in the example above.
- See [`DATA_MODEL.md`](./DATA_MODEL.md) for ID derivation, upload validation, assessments, import/export envelopes, and IndexedDB/storage identifiers.

## 2. Register the Course
Register it in `src/data/courses/index.ts` alongside the bundled seed courses (`guide101QuickStart` and `demo201FeatureShowcase`). The current registration is:

```ts
import { demo201FeatureShowcase } from '@/data/courses/demo201-feature-showcase';
import { guide101QuickStart } from '@/data/courses/guide101-quick-start';

export const COURSES: CourseTree[] = [
  guide101QuickStart,
  demo201FeatureShowcase,
].map(parseCourseTree);
```

When adding the example course above, also import `math201LinearAlgebra` and append it to `COURSES`.

## 3. Uploaded Materials, Interactive Assessments & Import/Export
- **In the editor:** add an external URL, upload a local file, or create an interactive exam/assignment for `exam` / `assignment` resources. Upload validation and viewer behavior are summarized in [`DATA_MODEL.md`](./DATA_MODEL.md).
- **Assessments:** build `exam` or `assignment` modes with the visual editor, or import/export `.assessment.json`. Use the `/docs/data-formats` page for the complete envelope and question examples.
- **Courses:** use **Export Course** to download `<slug>.course.json`, and **Import Course** on `/editor/new` for an envelope or bare `CourseTree`. The immutable format and size limits are owned by [`DATA_MODEL.md`](./DATA_MODEL.md).

## 4. Validate Before Committing
Run the automated checks to verify schema compliance, unique IDs, valid prerequisite links, and zero SVG node overlaps:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
