import { buildAssessmentExport } from '@/lib/assessmentExchange';
import { downloadBlob } from '@/lib/browserDownload';
import { deriveFileId, slugify } from '@/lib/courseIds';
import { readBlobAsText } from '@/lib/fileRead';
import { putFile } from '@/lib/fileStore';
import {
  MAX_IMPORT_FILE_BYTES,
  extractExtension,
  isAllowedRasterImage,
  validateMaterialFile,
} from '@/lib/materialValidation';
import type {
  AssessmentData,
  AssessmentQuestion,
  AssessmentQuestionType,
  StoredFileRef,
} from '@/types/course';

export const QUESTION_TYPE_LABELS: Record<AssessmentQuestionType, string> = {
  mcq: 'MCQ',
  'multi-select': 'Multi',
  'true-false': 'T/F',
  'short-answer': 'Short',
};

export function generateQuestionId(existingQuestions: AssessmentQuestion[]): string {
  const used = new Set(existingQuestions.map((q) => q.id));
  let counter = existingQuestions.length + 1;
  while (used.has(`q-${counter}`)) {
    counter += 1;
  }
  return `q-${counter}`;
}

export function cloneAssessmentQuestion(
  source: AssessmentQuestion,
  nextId = source.id
): AssessmentQuestion {
  return {
    ...source,
    id: nextId,
    header: { ...source.header },
    ...(source.options ? { options: [...source.options] } : {}),
    ...(source.correctIndices ? { correctIndices: [...source.correctIndices] } : {}),
    ...(source.acceptedAnswers ? { acceptedAnswers: [...source.acceptedAnswers] } : {}),
  };
}

export function createDefaultQuestion(
  existingQuestions: AssessmentQuestion[]
): AssessmentQuestion {
  return {
    id: generateQuestionId(existingQuestions),
    type: 'mcq',
    header: { text: '' },
    options: ['Option A', 'Option B'],
    correctIndices: [0],
  };
}

export function createInitialDraft(
  initialAssessment: AssessmentData | undefined,
  initialKind: 'exam' | 'assignment' | undefined
): AssessmentData {
  if (initialAssessment) {
    return {
      ...initialAssessment,
      questions: initialAssessment.questions.map((q) => cloneAssessmentQuestion(q)),
    };
  }

  return {
    mode: initialKind ?? 'exam',
    questions: [createDefaultQuestion([])],
  };
}

export function normalizeAssessmentDraft(draft: AssessmentData): AssessmentData {
  const trimmedInstructions = draft.instructions?.trim();
  const timeLimitMinutes =
    typeof draft.timeLimitMinutes === 'number' && Number.isFinite(draft.timeLimitMinutes)
      ? Math.round(draft.timeLimitMinutes)
      : undefined;
  const passingScorePercent =
    typeof draft.passingScorePercent === 'number' &&
    Number.isFinite(draft.passingScorePercent)
      ? draft.passingScorePercent
      : undefined;

  const questions: AssessmentQuestion[] = draft.questions.map((q) => {
    const trimmedText = q.header.text?.trim();
    const trimmedImageUrl = q.header.imageUrl?.trim();
    const header: AssessmentQuestion['header'] = {
      ...(trimmedText ? { text: trimmedText } : {}),
      ...(trimmedImageUrl ? { imageUrl: trimmedImageUrl } : {}),
      ...(q.header.imageFile ? { imageFile: q.header.imageFile } : {}),
    };

    const trimmedHint = q.hint?.trim();
    const trimmedExplanation = q.explanation?.trim();
    const points =
      typeof q.points === 'number' && Number.isFinite(q.points) ? q.points : undefined;

    const base = {
      id: q.id.trim() || 'q-1',
      type: q.type,
      header,
      ...(points !== undefined ? { points } : {}),
      ...(trimmedHint ? { hint: trimmedHint } : {}),
      ...(trimmedExplanation ? { explanation: trimmedExplanation } : {}),
    };

    if (q.type === 'mcq' || q.type === 'multi-select') {
      return {
        ...base,
        options: (q.options ?? []).map((opt) => opt.trim()),
        correctIndices: [...(q.correctIndices ?? [])].sort((a, b) => a - b),
      };
    }

    if (q.type === 'true-false') {
      const tfOptions =
        q.options && q.options.length === 2
          ? q.options.map((opt) => opt.trim())
          : ['True', 'False'];
      return {
        ...base,
        options: tfOptions,
        correctIndices: [q.correctIndices?.[0] === 1 ? 1 : 0],
      };
    }

    return {
      ...base,
      acceptedAnswers: (q.acceptedAnswers ?? []).map((ans) => ans.trim()),
      ...(q.caseSensitive ? { caseSensitive: true } : {}),
    };
  });

  return {
    mode: draft.mode,
    ...(trimmedInstructions ? { instructions: trimmedInstructions } : {}),
    ...(timeLimitMinutes !== undefined ? { timeLimitMinutes } : {}),
    ...(passingScorePercent !== undefined ? { passingScorePercent } : {}),
    ...(draft.shuffleQuestions ? { shuffleQuestions: true } : {}),
    questions,
  };
}

export function formatZodIssuePath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return 'Assessment';
  if (path[0] === 'questions' && typeof path[1] === 'number') {
    const qNum = `Question ${path[1] + 1}`;
    const field = path.slice(2).map(String).join('.');
    const labels: Record<string, string> = {
      'header.text': 'Prompt',
      'header.imageUrl': 'Image URL',
      options: 'Options',
      correctIndices: 'Correct Answer',
      acceptedAnswers: 'Accepted Answers',
      points: 'Points',
    };
    return field ? `${qNum} (${labels[field] ?? field})` : qNum;
  }
  const topLabels: Record<string, string> = {
    timeLimitMinutes: 'Time Limit',
    passingScorePercent: 'Passing Score',
    instructions: 'Instructions',
  };
  const key = String(path[0]);
  return topLabels[key] ?? key;
}

export function convertQuestionType(
  prev: AssessmentQuestion,
  nextType: AssessmentQuestionType
): AssessmentQuestion {
  if (prev.type === nextType) return prev;

  const base: AssessmentQuestion = {
    id: prev.id,
    type: nextType,
    header: prev.header,
    ...(prev.points !== undefined ? { points: prev.points } : {}),
    ...(prev.hint !== undefined ? { hint: prev.hint } : {}),
    ...(prev.explanation !== undefined ? { explanation: prev.explanation } : {}),
  };

  if (nextType === 'mcq') {
    const opts =
      prev.options && prev.options.length >= 2 ? prev.options : ['Option A', 'Option B'];
    const firstValid = prev.correctIndices?.find((i) => i >= 0 && i < opts.length) ?? 0;
    return { ...base, options: opts, correctIndices: [firstValid] };
  }

  if (nextType === 'multi-select') {
    const opts =
      prev.options && prev.options.length >= 2 ? prev.options : ['Option A', 'Option B'];
    const valid = (prev.correctIndices ?? []).filter((i) => i >= 0 && i < opts.length);
    return {
      ...base,
      options: opts,
      correctIndices: valid.length > 0 ? Array.from(new Set(valid)) : [0],
    };
  }

  if (nextType === 'true-false') {
    const tfIdx = prev.correctIndices?.[0] === 1 ? 1 : 0;
    return {
      ...base,
      options: ['True', 'False'],
      correctIndices: [tfIdx],
    };
  }

  return {
    ...base,
    acceptedAnswers:
      prev.acceptedAnswers && prev.acceptedAnswers.length > 0
        ? prev.acceptedAnswers
        : [''],
    caseSensitive: prev.caseSensitive ?? false,
  };
}

export async function storeAssessmentHeaderImage(
  file: File,
  courseCode: string
): Promise<{ ok: true; ref: StoredFileRef } | { ok: false; error: string }> {
  const validation = validateMaterialFile(file);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const normalizedMime = (file.type || '').split(';')[0].trim().toLowerCase();
  const ext = extractExtension(file.name);

  if (!isAllowedRasterImage(file.name, file.type)) {
    return {
      ok: false,
      error:
        'Header images must be raster image files (.png, .jpg, .jpeg, .webp, .gif, .bmp, .avif).',
    };
  }

  const resolvedMime =
    normalizedMime || (ext ? `image/${ext.slice(1).replace('jpg', 'jpeg')}` : 'image/png');
  const fileId = deriveFileId(courseCode || 'COURSE');

  try {
    await putFile(fileId, file, file.name, resolvedMime);
    return {
      ok: true,
      ref: {
        id: fileId,
        name: file.name,
        mimeType: resolvedMime,
        sizeBytes: file.size,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not store uploaded image.',
    };
  }
}

export async function exportAssessmentJsonFile(
  assessment: AssessmentData,
  draftTitle: string
): Promise<{ ok: true; warning: string | null } | { ok: false; error: string }> {
  const warnings: string[] = [];
  let envelope;
  try {
    envelope = await buildAssessmentExport({
      title: draftTitle.trim() || undefined,
      kind: assessment.mode,
      assessment,
      onWarning: (msg) => warnings.push(msg),
    });
  } catch {
    return { ok: false, error: 'Failed to export assessment JSON.' };
  }

  const json = JSON.stringify(envelope, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const baseName = slugify(draftTitle || assessment.mode) || 'assessment';
  downloadBlob(blob, `${baseName}.assessment.json`);

  return {
    ok: true,
    warning: warnings.length > 0 ? warnings.join(' ') : null,
  };
}

export async function readAssessmentImportFile(
  file: File
): Promise<{ ok: true; content: string } | { ok: false; error: string }> {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    return {
      ok: false,
      error: 'Assessment JSON file exceeds the 50 MB import size limit.',
    };
  }
  try {
    return { ok: true, content: await readBlobAsText(file) };
  } catch {
    return { ok: false, error: 'Could not read the selected JSON file.' };
  }
}

export function addQuestionToDraft(prev: AssessmentData): {
  draft: AssessmentData;
  nextIndex: number;
} {
  const next = [...prev.questions, createDefaultQuestion(prev.questions)];
  return { draft: { ...prev, questions: next }, nextIndex: next.length - 1 };
}

export function duplicateQuestionInDraft(
  prev: AssessmentData,
  idx: number
): { draft: AssessmentData; nextIndex: number } | null {
  const source = prev.questions[idx];
  if (!source) return null;
  const clone = cloneAssessmentQuestion(source, generateQuestionId(prev.questions));
  const next = [
    ...prev.questions.slice(0, idx + 1),
    clone,
    ...prev.questions.slice(idx + 1),
  ];
  return { draft: { ...prev, questions: next }, nextIndex: idx + 1 };
}

export function moveQuestionInDraft(
  prev: AssessmentData,
  idx: number,
  direction: -1 | 1
): AssessmentData {
  const target = idx + direction;
  if (target < 0 || target >= prev.questions.length) return prev;
  const next = [...prev.questions];
  const [moved] = next.splice(idx, 1);
  next.splice(target, 0, moved);
  return { ...prev, questions: next };
}

export function deleteQuestionFromDraft(
  prev: AssessmentData,
  idx: number
): AssessmentData {
  if (prev.questions.length <= 1) return prev;
  return { ...prev, questions: prev.questions.filter((_, i) => i !== idx) };
}
