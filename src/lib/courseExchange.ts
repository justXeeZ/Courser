import {
  deriveFileId,
  rekeyCourseContentIdsWithMap,
  validateRawCourseReferences,
  type RekeyableChapter,
  type RekeyableCourse,
  type RekeyableSpineSupplement,
} from '@/lib/courseIds';
import {
  buildZipAttachmentPath,
  createCourseZipBlob,
  isSafeZipAttachmentPath,
  openCourseZipArchive,
  type ZipAttachmentInput,
} from '@/lib/courseZip';
import { collectReferencedFileIds, deleteFile, getFile, putFile } from '@/lib/fileStore';
import {
  MAX_IMPORT_FILE_BYTES,
  isAllowedRasterImage,
  validateMaterialFile,
} from '@/lib/materialValidation';
import {
  CourseTreeSchema,
  type AssessmentQuestion,
  type CourseTree,
  type LessonResource,
  type StoredFileRef,
} from '@/types/course';

export const COURSE_EXPORT_FORMAT = 'college-course-tree' as const;
export const COURSE_EXPORT_VERSION = 2 as const;

export interface CourseAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  path: string;
}

export interface CourseExportEnvelope {
  format: typeof COURSE_EXPORT_FORMAT;
  version: typeof COURSE_EXPORT_VERSION;
  exportedAt: string;
  course: CourseTree;
  attachments?: CourseAttachment[];
}

export type CourseExportPackage =
  | { kind: 'json'; filename: string; blob: Blob; attachmentCount: number }
  | { kind: 'zip'; filename: string; blob: Blob; attachmentCount: number };

function buildCourseEnvelopeJson(
  course: CourseTree,
  attachments?: CourseAttachment[]
): string {
  const envelope: CourseExportEnvelope = {
    format: COURSE_EXPORT_FORMAT,
    version: COURSE_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    course,
    ...(attachments && attachments.length > 0 ? { attachments } : {}),
  };
  return JSON.stringify(envelope, null, 2);
}

export function buildCourseJsonExport(course: CourseTree): string {
  return buildCourseEnvelopeJson(course);
}

export async function buildCoursePackageExport(
  course: CourseTree,
  options?: { includeFiles?: boolean }
): Promise<CourseExportPackage> {
  const includeFiles = options?.includeFiles !== false;

  if (includeFiles) {
    const referencedIds = collectReferencedFileIds([course]);
    const attachments: CourseAttachment[] = [];
    const zipInputs: ZipAttachmentInput[] = [];

    for (const fileId of referencedIds) {
      const record = await getFile(fileId);
      if (!record) continue;
      const path = buildZipAttachmentPath(record.id, record.name);
      attachments.push({
        id: record.id,
        name: record.name,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
        path,
      });
      zipInputs.push({ path, blob: record.blob });
    }

    if (attachments.length > 0) {
      const courseJsonText = buildCourseEnvelopeJson(course, attachments);
      const zipBlob = await createCourseZipBlob(courseJsonText, zipInputs);
      return {
        kind: 'zip',
        filename: `${course.slug}.course.zip`,
        blob: zipBlob,
        attachmentCount: attachments.length,
      };
    }
  }

  const courseJsonText = buildCourseJsonExport(course);
  return {
    kind: 'json',
    filename: `${course.slug}.course.json`,
    blob: new Blob([courseJsonText], { type: 'application/json' }),
    attachmentCount: 0,
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function prepassSupplementList(
  rawNodes: unknown,
  prefix: string
): unknown {
  if (!Array.isArray(rawNodes)) return rawNodes;
  return rawNodes.map((rawNode, nIdx) => {
    if (!isPlainRecord(rawNode)) return rawNode;
    const nodeId =
      typeof rawNode.id === 'string' && rawNode.id.trim().length > 0
        ? rawNode.id
        : `${prefix}_s_${nIdx + 1}`;
    const resources =
      rawNode.resources === undefined || rawNode.resources === null ? [] : rawNode.resources;
    const children = Array.isArray(rawNode.children)
      ? prepassSupplementList(rawNode.children, `${prefix}_s_${nIdx + 1}`)
      : rawNode.children;
    return {
      ...rawNode,
      id: nodeId,
      resources,
      ...(children !== undefined ? { children } : {}),
    };
  });
}

function applyLenientPrepass(rawCourse: Record<string, unknown>): Record<string, unknown> {
  const rawDepartment = rawCourse.department;
  const department =
    typeof rawDepartment === 'string' && rawDepartment.trim().length > 0
      ? rawDepartment.trim()
      : 'Preparatory';

  let chapters: unknown = rawCourse.chapters;
  if (Array.isArray(rawCourse.chapters)) {
    chapters = rawCourse.chapters.map((rawChapter, cIdx) => {
      if (!isPlainRecord(rawChapter)) return rawChapter;

      const chapterId =
        typeof rawChapter.id === 'string' && rawChapter.id.trim().length > 0
          ? rawChapter.id
          : `__tmp_ch_${cIdx + 1}`;

      const order =
        rawChapter.order === undefined || rawChapter.order === null
          ? cIdx + 1
          : rawChapter.order;

      const chapterResources =
        rawChapter.resources === undefined || rawChapter.resources === null
          ? []
          : rawChapter.resources;

      let lessons: unknown = rawChapter.lessons;
      if (Array.isArray(rawChapter.lessons)) {
        lessons = rawChapter.lessons.map((rawLesson, lIdx) => {
          if (!isPlainRecord(rawLesson)) return rawLesson;

          const lessonId =
            typeof rawLesson.id === 'string' && rawLesson.id.trim().length > 0
              ? rawLesson.id
              : `__tmp_ch_${cIdx + 1}_l_${lIdx + 1}`;

          const lessonResources =
            rawLesson.resources === undefined || rawLesson.resources === null
              ? []
              : rawLesson.resources;

          const lessonSupplements = prepassSupplementList(
            rawLesson.supplements,
            `__tmp_ch_${cIdx + 1}_l_${lIdx + 1}`
          );

          return {
            ...rawLesson,
            id: lessonId,
            resources: lessonResources,
            ...(lessonSupplements !== undefined ? { supplements: lessonSupplements } : {}),
          };
        });
      }

      const chapterSupplements = prepassSupplementList(
        rawChapter.supplements,
        `__tmp_ch_${cIdx + 1}`
      );

      return {
        ...rawChapter,
        id: chapterId,
        order,
        resources: chapterResources,
        lessons,
        ...(chapterSupplements !== undefined ? { supplements: chapterSupplements } : {}),
      };
    });
  }

  const spineSupplements = prepassSupplementList(rawCourse.supplements, '__tmp_spine');

  return {
    ...rawCourse,
    department,
    chapters,
    ...(spineSupplements !== undefined ? { supplements: spineSupplements } : {}),
  };
}

function isOptionalStringArray(value: unknown): value is string[] | undefined {
  return (
    value === undefined ||
    (Array.isArray(value) && value.every((item) => typeof item === 'string'))
  );
}

function canRekeySupplements(rawNodes: unknown): rawNodes is RekeyableSpineSupplement[] | undefined {
  if (rawNodes === undefined) return true;
  if (!Array.isArray(rawNodes)) return false;
  return rawNodes.every(
    (node): node is RekeyableSpineSupplement =>
      isPlainRecord(node) &&
      typeof node.id === 'string' &&
      typeof node.title === 'string' &&
      isOptionalStringArray(node.prerequisites) &&
      canRekeySupplements(node.children)
  );
}

function canRekeyLesson(rawLesson: unknown): rawLesson is RekeyableChapter['lessons'][number] {
  return (
    isPlainRecord(rawLesson) &&
    typeof rawLesson.id === 'string' &&
    typeof rawLesson.title === 'string' &&
    isOptionalStringArray(rawLesson.prerequisites) &&
    canRekeySupplements(rawLesson.supplements)
  );
}

function canRekeyChapter(rawChapter: unknown): rawChapter is RekeyableChapter {
  return (
    isPlainRecord(rawChapter) &&
    typeof rawChapter.id === 'string' &&
    typeof rawChapter.title === 'string' &&
    isOptionalStringArray(rawChapter.prerequisites) &&
    canRekeySupplements(rawChapter.supplements) &&
    Array.isArray(rawChapter.lessons) &&
    rawChapter.lessons.every(canRekeyLesson)
  );
}

function canRekeyCourseStructure(
  candidate: Record<string, unknown>
): candidate is Record<string, unknown> & RekeyableCourse {
  if (typeof candidate.code !== 'string' || candidate.code.trim().length === 0) {
    return false;
  }
  if (!Array.isArray(candidate.chapters) || candidate.chapters.length === 0) {
    return false;
  }
  if (!canRekeySupplements(candidate.supplements)) {
    return false;
  }
  return candidate.chapters.every(canRekeyChapter);
}

type AttachmentMapResult =
  | { ok: true; map: Map<string, CourseAttachment> }
  | { ok: false; error: string };

function buildAttachmentMap(rawAttachments: unknown): AttachmentMapResult {
  const map = new Map<string, CourseAttachment>();
  if (!Array.isArray(rawAttachments)) {
    return { ok: true, map };
  }

  for (const item of rawAttachments) {
    if (!isPlainRecord(item)) continue;
    if (
      typeof item.id === 'string' &&
      item.id.length > 0 &&
      typeof item.path === 'string'
    ) {
      if (!isSafeZipAttachmentPath(item.path)) {
        return {
          ok: false,
          error: `Invalid attachment path "${item.path}": paths must stay inside "files/".`,
        };
      }
      map.set(item.id, {
        id: item.id,
        name: typeof item.name === 'string' ? item.name : 'attachment',
        mimeType: typeof item.mimeType === 'string' ? item.mimeType : 'application/octet-stream',
        sizeBytes: typeof item.sizeBytes === 'number' ? item.sizeBytes : 0,
        path: item.path,
      });
    }
  }

  return { ok: true, map };
}

export type CourseImportResult =
  | { ok: true; course: CourseTree; warnings: string[] }
  | { ok: false; error: string };

type ReadAttachmentBlobFn = (path: string, mimeType: string) => Promise<Blob | null>;

async function parseCourseEnvelopeAndResolve(
  text: string,
  existingSlugs: Iterable<string>,
  readAttachmentBlob?: ReadAttachmentBlobFn
): Promise<CourseImportResult> {
  if (text.length > MAX_IMPORT_FILE_BYTES) {
    return {
      ok: false,
      error: 'Course JSON exceeds the 50 MB import size limit.',
    };
  }
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse JSON.';
    return { ok: false, error: `Invalid JSON: ${message}` };
  }

  if (!isPlainRecord(parsedJson)) {
    return { ok: false, error: 'Course JSON must be an object.' };
  }

  let rawCourseInput: Record<string, unknown>;
  let rawAttachments: unknown;

  if ('format' in parsedJson) {
    if (parsedJson.format !== COURSE_EXPORT_FORMAT) {
      return {
        ok: false,
        error: `Unsupported course export format: "${String(parsedJson.format)}".`,
      };
    }
    if (parsedJson.version !== undefined && parsedJson.version !== COURSE_EXPORT_VERSION) {
      return {
        ok: false,
        error: `Unsupported course export version: ${String(parsedJson.version)}.`,
      };
    }
    if (!isPlainRecord(parsedJson.course)) {
      return { ok: false, error: 'course: Envelope is missing a valid course object.' };
    }
    rawCourseInput = parsedJson.course;
    rawAttachments = parsedJson.attachments;
  } else {
    rawCourseInput = parsedJson;
  }

  const rawRefError = validateRawCourseReferences(rawCourseInput);
  if (rawRefError) {
    return {
      ok: false,
      error: rawRefError,
    };
  }

  const prepassed = applyLenientPrepass(rawCourseInput);
  const candidate = canRekeyCourseStructure(prepassed)
    ? rekeyCourseContentIdsWithMap(prepassed).course
    : prepassed;

  const validated = CourseTreeSchema.safeParse(candidate);
  if (!validated.success) {
    const issue = validated.error.issues[0];
    const path = issue?.path?.length ? issue.path.join('.') : 'course';
    return {
      ok: false,
      error: `${path}: ${issue?.message ?? 'Invalid course schema'}`,
    };
  }

  const warnings: string[] = [];
  let course = validated.data;

  // Resolve slug conflicts against existingSlugs
  const existingSet = new Set(Array.from(existingSlugs, (s) => s.toLowerCase()));
  if (existingSet.has(course.slug.toLowerCase())) {
    let suffix = 2;
    while (existingSet.has(`${course.slug}-${suffix}`.toLowerCase())) {
      suffix += 1;
    }
    const nextSlug = `${course.slug}-${suffix}`;
    warnings.push(
      `Course slug "${course.slug}" already exists; renamed to "${nextSlug}".`
    );
    course = { ...course, slug: nextSlug };
  }

  // Store attachments and remap file IDs; drop missing file resources with warnings
  const attachmentMapResult = buildAttachmentMap(rawAttachments);
  if (!attachmentMapResult.ok) {
    return { ok: false, error: attachmentMapResult.error };
  }
  const attachmentMap = attachmentMapResult.map;
  const storedRefsByOldId = new Map<string, StoredFileRef>();
  const createdFileIds: string[] = [];

  async function resolveStoredFileRef(
    oldFileRef: StoredFileRef,
    contextLabel: string,
    options?: { requireImage?: boolean }
  ): Promise<StoredFileRef | null> {
    const cached = storedRefsByOldId.get(oldFileRef.id);
    if (cached) {
      if (options?.requireImage && !isAllowedRasterImage(cached.name, cached.mimeType)) {
        warnings.push(`${contextLabel}: attachment is not a supported image.`);
        return null;
      }
      return cached;
    }

    const attachment = attachmentMap.get(oldFileRef.id);
    if (!attachment) {
      warnings.push(`${contextLabel}: attachment data is missing.`);
      return null;
    }

    if (!readAttachmentBlob) {
      warnings.push(
        `${contextLabel}: attachment data is missing (import a .course.zip archive to include uploaded files).`
      );
      return null;
    }

    const name = attachment.name.trim() || oldFileRef.name;
    const mimeType =
      attachment.mimeType.trim() || oldFileRef.mimeType || 'application/octet-stream';

    const blob = await readAttachmentBlob(attachment.path, mimeType);
    if (!blob) {
      warnings.push(
        `${contextLabel}: attachment file "${attachment.path}" is missing from archive.`
      );
      return null;
    }

    const validation = validateMaterialFile({
      name,
      size: blob.size,
      type: mimeType,
    });
    if (!validation.ok) {
      warnings.push(`${contextLabel}: ${validation.error}`);
      return null;
    }

    if (options?.requireImage && !isAllowedRasterImage(name, mimeType)) {
      warnings.push(`${contextLabel}: attachment is not a supported image.`);
      return null;
    }

    const newFileId = deriveFileId(course.code);

    await putFile(newFileId, blob, name, mimeType);
    createdFileIds.push(newFileId);

    const newFileRef: StoredFileRef = {
      id: newFileId,
      name,
      mimeType,
      sizeBytes: blob.size,
    };
    storedRefsByOldId.set(oldFileRef.id, newFileRef);

    return newFileRef;
  }

  async function resolveResource(resource: LessonResource): Promise<LessonResource | null> {
    if (resource.file) {
      const nextFile = await resolveStoredFileRef(
        resource.file,
        `Dropped file resource "${resource.title}" (${resource.file.name})`
      );
      if (!nextFile) return null;
      return { ...resource, file: nextFile };
    }

    if (resource.assessment) {
      const nextQuestions: AssessmentQuestion[] = [];
      for (let qIdx = 0; qIdx < resource.assessment.questions.length; qIdx += 1) {
        const question = resource.assessment.questions[qIdx];
        if (!question.header.imageFile) {
          nextQuestions.push(question);
          continue;
        }

        const nextImageFile = await resolveStoredFileRef(
          question.header.imageFile,
          `Question ${qIdx + 1} image "${question.header.imageFile.name}" in "${resource.title}"`,
          { requireImage: true }
        );

        if (nextImageFile) {
          nextQuestions.push({
            ...question,
            header: {
              ...question.header,
              imageFile: nextImageFile,
            },
          });
          continue;
        }

        const hasFallbackHeader =
          Boolean(question.header.text && question.header.text.trim().length > 0) ||
          Boolean(question.header.imageUrl);

        if (hasFallbackHeader) {
          const { imageFile: _droppedImageFile, ...restHeader } = question.header;
          nextQuestions.push({
            ...question,
            header: restHeader,
          });
        } else {
          warnings.push(
            `Dropped image-only question ${qIdx + 1} in "${resource.title}": no text or fallback image URL remains.`
          );
        }
      }

      if (nextQuestions.length === 0) {
        warnings.push(
          `Dropped assessment "${resource.title}": no valid questions remain.`
        );
        return null;
      }

      return {
        ...resource,
        assessment: {
          ...resource.assessment,
          questions: nextQuestions,
        },
      };
    }

    return resource;
  }

  async function resolveResources(resources: LessonResource[]): Promise<LessonResource[]> {
    const resolved: LessonResource[] = [];
    for (const resource of resources) {
      const next = await resolveResource(resource);
      if (next) resolved.push(next);
    }
    return resolved;
  }

  async function resolveSupplements<T extends NonNullable<CourseTree['supplements']>[number] | NonNullable<CourseTree['chapters'][number]['supplements']>[number]>(
    nodes: T[]
  ): Promise<T[]> {
    const resolved: T[] = [];
    for (const node of nodes) {
      const nextResources = await resolveResources(node.resources);
      const maybeChildren = 'children' in node && Array.isArray(node.children)
        ? await resolveSupplements(node.children)
        : undefined;
      resolved.push({
        ...node,
        resources: nextResources,
        ...(maybeChildren !== undefined ? { children: maybeChildren } : {}),
      });
    }
    return resolved;
  }

  try {
    const nextChapters: CourseTree['chapters'] = [];
    for (const chapter of course.chapters) {
      const nextChapterResources = chapter.resources
        ? await resolveResources(chapter.resources)
        : undefined;

      const nextLessons: typeof chapter.lessons = [];
      for (const lesson of chapter.lessons) {
        const nextLessonResources = await resolveResources(lesson.resources);
        const nextLessonSupplements = lesson.supplements
          ? await resolveSupplements(lesson.supplements)
          : undefined;
        nextLessons.push({
          ...lesson,
          resources: nextLessonResources,
          ...(nextLessonSupplements !== undefined ? { supplements: nextLessonSupplements } : {}),
        });
      }

      const nextChapterSupplements = chapter.supplements
        ? await resolveSupplements(chapter.supplements)
        : undefined;

      nextChapters.push({
        ...chapter,
        ...(nextChapterResources !== undefined ? { resources: nextChapterResources } : {}),
        lessons: nextLessons,
        ...(nextChapterSupplements !== undefined ? { supplements: nextChapterSupplements } : {}),
      });
    }

    const nextSpineSupplements = course.supplements
      ? await resolveSupplements(course.supplements)
      : undefined;

    return {
      ok: true,
      course: {
        ...course,
        chapters: nextChapters,
        ...(nextSpineSupplements !== undefined ? { supplements: nextSpineSupplements } : {}),
      },
      warnings,
    };
  } catch (err) {
    await Promise.allSettled(createdFileIds.map((id) => deleteFile(id)));
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to store imported attachments in browser storage.';
    return { ok: false, error: message };
  }
}

export async function parseCourseImport(
  text: string,
  existingSlugs: Iterable<string>
): Promise<CourseImportResult> {
  return parseCourseEnvelopeAndResolve(text, existingSlugs, undefined);
}

export async function parseCourseZipImport(
  zipBlob: Blob,
  existingSlugs: Iterable<string>
): Promise<CourseImportResult> {
  const opened = await openCourseZipArchive(zipBlob, MAX_IMPORT_FILE_BYTES);
  if (!opened.ok) {
    return { ok: false, error: opened.error };
  }

  try {
    return await parseCourseEnvelopeAndResolve(
      opened.archive.courseJsonText,
      existingSlugs,
      opened.archive.readAttachmentBlob
    );
  } finally {
    await opened.archive.close();
  }
}
