import { deriveFileId } from '@/lib/courseIds';
import { blobToUint8Array } from '@/lib/fileRead';
import { deleteFile, getFile, putFile } from '@/lib/fileStore';
import {
  MAX_IMPORT_FILE_BYTES,
  isAllowedRasterImage,
  validateMaterialFile,
} from '@/lib/materialValidation';
import {
  AssessmentSchema,
  type AssessmentData,
  type AssessmentQuestion,
  type StoredFileRef,
} from '@/types/course';

export const ASSESSMENT_EXPORT_FORMAT = 'college-assessment' as const;
export const ASSESSMENT_EXPORT_VERSION = 1 as const;

export interface AssessmentAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
}

const BASE64_CHUNK_SIZE = 0x8000;

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK_SIZE) {
    const slice = bytes.subarray(i, i + BASE64_CHUNK_SIZE);
    let binary = '';
    for (let j = 0; j < slice.length; j += 1) {
      binary += String.fromCharCode(slice[j]);
    }
    chunks.push(binary);
  }
  return btoa(chunks.join(''));
}

export function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const cleaned = base64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface AssessmentExportEnvelope {
  format: typeof ASSESSMENT_EXPORT_FORMAT;
  version: typeof ASSESSMENT_EXPORT_VERSION;
  exportedAt: string;
  title?: string;
  kind?: 'exam' | 'assignment';
  assessment: AssessmentData;
  attachments?: AssessmentAttachment[];
}

export interface BuildAssessmentExportInput {
  title?: string;
  kind?: 'exam' | 'assignment';
  assessment: AssessmentData;
  attachments?: AssessmentAttachment[];
  includeFiles?: boolean;
  onWarning?: (warning: string) => void;
}

export type AssessmentImportResult =
  | {
      ok: true;
      assessment: AssessmentData;
      title?: string;
      kind?: 'exam' | 'assignment';
      warnings: string[];
    }
  | { ok: false; error: string };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function buildAttachmentMap(rawAttachments: unknown): Map<string, AssessmentAttachment> {
  const map = new Map<string, AssessmentAttachment>();
  if (!Array.isArray(rawAttachments)) return map;

  for (const item of rawAttachments) {
    if (!isPlainRecord(item)) continue;
    if (
      typeof item.id === 'string' &&
      item.id.length > 0 &&
      typeof item.dataBase64 === 'string'
    ) {
      map.set(item.id, {
        id: item.id,
        name: typeof item.name === 'string' ? item.name : 'attachment',
        mimeType:
          typeof item.mimeType === 'string' ? item.mimeType : 'application/octet-stream',
        sizeBytes: typeof item.sizeBytes === 'number' ? item.sizeBytes : 0,
        dataBase64: item.dataBase64,
      });
    }
  }

  return map;
}

export async function buildAssessmentExport(
  input: BuildAssessmentExportInput
): Promise<AssessmentExportEnvelope> {
  const trimmedTitle = input.title?.trim();
  const includeFiles = input.includeFiles !== false;

  const suppliedMap = new Map<string, AssessmentAttachment>();
  if (Array.isArray(input.attachments)) {
    for (const att of input.attachments) {
      suppliedMap.set(att.id, att);
    }
  }

  const collected: AssessmentAttachment[] = [];
  if (includeFiles) {
    const referencedIds = new Set<string>();
    for (const question of input.assessment.questions) {
      const imageId = question.header.imageFile?.id;
      if (imageId) {
        referencedIds.add(imageId);
      }
    }

    for (const fileId of referencedIds) {
      const supplied = suppliedMap.get(fileId);
      if (supplied) {
        collected.push(supplied);
        continue;
      }

      const record = await getFile(fileId);
      if (!record) {
        input.onWarning?.(
          `Missing file attachment "${fileId}" in local storage; exported without image data.`
        );
        continue;
      }

      const bytes = await blobToUint8Array(record.blob);
      collected.push({
        id: record.id,
        name: record.name,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
        dataBase64: uint8ArrayToBase64(bytes),
      });
    }
  }

  return {
    format: ASSESSMENT_EXPORT_FORMAT,
    version: ASSESSMENT_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    ...(trimmedTitle ? { title: trimmedTitle } : {}),
    ...(input.kind ? { kind: input.kind } : {}),
    assessment: input.assessment,
    ...(collected.length > 0 ? { attachments: collected } : {}),
  };
}

export async function parseAssessmentImport(
  jsonText: string,
  courseCode?: string
): Promise<AssessmentImportResult> {
  if (jsonText.length > MAX_IMPORT_FILE_BYTES) {
    return {
      ok: false,
      error: 'Assessment JSON exceeds the 50 MB import size limit.',
    };
  }
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(jsonText);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse JSON.';
    return { ok: false, error: `Invalid JSON: ${message}` };
  }

  if (!isPlainRecord(parsedJson)) {
    return { ok: false, error: 'Assessment JSON must be an object.' };
  }

  let rawAssessment: unknown;
  let rawAttachments: unknown;
  let importedTitle: string | undefined;
  let importedKind: 'exam' | 'assignment' | undefined;

  if ('format' in parsedJson) {
    if (parsedJson.format !== ASSESSMENT_EXPORT_FORMAT) {
      return {
        ok: false,
        error: `Unsupported assessment export format: "${String(parsedJson.format)}".`,
      };
    }

    if (
      parsedJson.version !== undefined &&
      parsedJson.version !== ASSESSMENT_EXPORT_VERSION
    ) {
      return {
        ok: false,
        error: `Unsupported assessment export version: ${String(parsedJson.version)}.`,
      };
    }

    if (!isPlainRecord(parsedJson.assessment)) {
      return {
        ok: false,
        error: 'assessment: Envelope is missing a valid assessment object.',
      };
    }

    if ('kind' in parsedJson && parsedJson.kind !== undefined) {
      if (parsedJson.kind !== 'exam' && parsedJson.kind !== 'assignment') {
        return {
          ok: false,
          error: `kind: Expected "exam" or "assignment", received "${String(parsedJson.kind)}".`,
        };
      }
      importedKind = parsedJson.kind;
    }

    if ('title' in parsedJson && parsedJson.title !== undefined) {
      if (typeof parsedJson.title !== 'string') {
        return { ok: false, error: 'title: Expected a string.' };
      }
      const trimmed = parsedJson.title.trim();
      if (trimmed.length > 0) {
        importedTitle = trimmed;
      }
    }

    rawAssessment = parsedJson.assessment;
    rawAttachments = parsedJson.attachments;
  } else {
    rawAssessment = parsedJson;
  }

  const validated = AssessmentSchema.safeParse(rawAssessment);
  if (!validated.success) {
    const issue = validated.error.issues[0];
    const path = issue?.path?.length ? issue.path.join('.') : 'assessment';
    return {
      ok: false,
      error: `${path}: ${issue?.message ?? 'Invalid assessment schema'}`,
    };
  }

  const warnings: string[] = [];
  const targetCourseCode = courseCode?.trim() || 'COURSE';
  const attachmentMap = buildAttachmentMap(rawAttachments);
  const storedRefsByOldId = new Map<string, StoredFileRef>();
  const createdFileIds: string[] = [];

  async function resolveQuestionImageFile(
    oldFileRef: StoredFileRef,
    contextLabel: string
  ): Promise<StoredFileRef | null> {
    const cached = storedRefsByOldId.get(oldFileRef.id);
    if (cached) {
      return cached;
    }

    const attachment = attachmentMap.get(oldFileRef.id);
    if (!attachment) {
      warnings.push(`${contextLabel}: attachment data is missing.`);
      return null;
    }

    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = base64ToUint8Array(attachment.dataBase64);
    } catch {
      warnings.push(`${contextLabel}: attachment base64 is invalid.`);
      return null;
    }

    const name = attachment.name.trim() || oldFileRef.name;
    const mimeType =
      attachment.mimeType.trim() || oldFileRef.mimeType || 'application/octet-stream';

    const validation = validateMaterialFile({
      name,
      size: bytes.byteLength,
      type: mimeType,
    });
    if (!validation.ok) {
      warnings.push(`${contextLabel}: ${validation.error}`);
      return null;
    }

    if (!isAllowedRasterImage(name, mimeType)) {
      warnings.push(`${contextLabel}: attachment is not a supported image.`);
      return null;
    }

    const newFileId = deriveFileId(targetCourseCode);
    const blob = new Blob([bytes], { type: mimeType });
    await putFile(newFileId, blob, name, mimeType);
    createdFileIds.push(newFileId);

    const newFileRef: StoredFileRef = {
      id: newFileId,
      name,
      mimeType,
      sizeBytes: bytes.byteLength,
    };
    storedRefsByOldId.set(oldFileRef.id, newFileRef);

    return newFileRef;
  }

  const nextQuestions: AssessmentQuestion[] = [];
  try {
    for (let qIdx = 0; qIdx < validated.data.questions.length; qIdx += 1) {
      const question = validated.data.questions[qIdx];
      if (!question.header.imageFile) {
        nextQuestions.push(question);
        continue;
      }

      const nextImageFile = await resolveQuestionImageFile(
        question.header.imageFile,
        `Question ${qIdx + 1} image "${question.header.imageFile.name}"`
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
          `Dropped image-only question ${qIdx + 1}: no text or fallback image URL remains.`
        );
      }
    }
  } catch (err) {
    await Promise.allSettled(createdFileIds.map((id) => deleteFile(id)));
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to store imported image attachments in browser storage.';
    return { ok: false, error: message };
  }

  if (nextQuestions.length === 0) {
    await Promise.allSettled(createdFileIds.map((id) => deleteFile(id)));
    return {
      ok: false,
      error: warnings[0] ?? 'No valid questions remain in assessment.',
    };
  }

  return {
    ok: true,
    assessment: {
      ...validated.data,
      questions: nextQuestions,
    },
    ...(importedTitle ? { title: importedTitle } : {}),
    ...(importedKind ? { kind: importedKind } : {}),
    warnings,
  };
}
