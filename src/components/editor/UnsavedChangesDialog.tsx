import { AlertTriangle, Save } from 'lucide-react';
import { ModalShell } from '@/components/ModalShell';
import { Button } from '@/components/ui/Button';
import { DangerButton } from '@/components/ui/DangerButton';

interface UnsavedChangesDialogProps {
  open: boolean;
  courseCode: string;
  onKeepEditing: () => void;
  onDiscardEdits: () => void;
  onSaveAndLeave: () => void;
}

export function UnsavedChangesDialog({
  open,
  courseCode,
  onKeepEditing,
  onDiscardEdits,
  onSaveAndLeave,
}: UnsavedChangesDialogProps) {
  return (
    <ModalShell
      open={open}
      onClose={onKeepEditing}
      ariaLabel="Unsaved changes"
      maxWidthClass="max-w-md"
      backdropClassName="backdrop-blur-xs"
      panelClassName="p-6 shadow-xl"
    >
      <div className="mb-3 flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          Unsaved changes
        </h2>
      </div>

      <p className="mb-6 text-sm text-[var(--text-secondary)]">
        You have unsaved edits to{' '}
        <strong className="font-semibold text-[var(--text-primary)]">
          {courseCode || 'this course'}
        </strong>
        . Would you like to save your changes or discard them before leaving?
      </p>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="secondary"
          size="md"
          onClick={onKeepEditing}
          className="h-9 text-xs sm:text-sm"
        >
          Keep Editing
        </Button>
        <DangerButton
          size="md"
          onClick={onDiscardEdits}
          className="h-9 rounded-md text-xs sm:text-sm"
        >
          Discard Edits
        </DangerButton>
        <Button
          variant="primary"
          size="md"
          onClick={onSaveAndLeave}
          className="h-9 text-xs font-semibold sm:text-sm"
        >
          <Save className="h-3.5 w-3.5" />
          Save &amp; Leave
        </Button>
      </div>
    </ModalShell>
  );
}
