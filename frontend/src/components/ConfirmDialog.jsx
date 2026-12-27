import { useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Modal } from './ui';

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  busy = false,
  onConfirm,
  onClose,
}) {
  const cancelRef = useRef(null);

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      dismissible={!busy}
      role="alertdialog"
      titleId="confirm-dialog-title"
      descriptionId="confirm-dialog-description"
      initialFocusRef={cancelRef}
    >
      <div className="flex items-start gap-4">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${destructive ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-accent'}`}>
          <AlertTriangle size={19} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 id="confirm-dialog-title" className="text-base font-semibold tracking-tight text-ink">{title}</h2>
          <p id="confirm-dialog-description" className="mt-1.5 text-sm leading-6 text-muted">{description}</p>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button ref={cancelRef} variant="secondary" disabled={busy} onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button variant={destructive ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>
          {busy ? 'Please wait…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
