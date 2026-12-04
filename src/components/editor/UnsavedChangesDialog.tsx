import { AlertTriangle, Save } from 'lucide-react';
import { ModalShell } from '@/components/ModalShell';
import { Button } from '@/components/ui/Button';
import { DangerButton } from '@/components/ui/DangerButton';
import { DialogHeader } from '@/components/ui/DialogHeader';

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
      panelClassName="p-4 shadow-xl sm:p-6"
    >
      <DialogHeader
        icon={<AlertTriangle className="h-5 w-5" />}
        tone="warning"
        title="Unsaved changes"
      />

      <p className="mb-6 text-sm text-[var(--text-secondary)]">
        You have unsaved edits to{' '}
        <strong className="font-semibold text-[var(--text-primary)]">
          {courseCode || 'this course'}
        </strong>
        . Would you like to save your changes or discard them before leaving?
      </p>

      <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
        <Button variant="secondary" size="md" onClick={onKeepEditing}>
          Keep Editing
        </Button>
        <DangerButton size="md" onClick={onDiscardEdits}>
          Discard Edits
        </DangerButton>
        <Button
          variant="primary"
          size="md"
          aria-label="Save and leave"
          onClick={onSaveAndLeave}
        >
          <Save className="hidden h-3.5 w-3.5 shrink-0 sm:inline-block" />
          <span>
            Save<span className="hidden sm:inline"> &amp; Leave</span>
          </span>
        </Button>
      </div>
    </ModalShell>
  );
}
