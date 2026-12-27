import { useState } from 'react';
import { apiFetch } from '../lib/api';
import { useToast } from './Toast';
import { Button, Field, Input, Modal } from './ui';

export default function JoinGroupModal({ group, onClose, onJoined }) {
  const showToast = useToast();
  const [introNote, setIntroNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const note = introNote.trim();
    if (!note) {
      setError('Please write a 1-line intro note.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await apiFetch(`/api/groups/${group._id}/join`, {
        method: 'POST',
        body: { introNote: note },
      });
      onJoined(group._id);
      showToast('Join request sent.', 'success');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={Boolean(group)}
      onClose={onClose}
      titleId="join-group-title"
      showCloseButton
      className="pb-safe"
    >
      <h2 id="join-group-title" className="text-lg font-bold tracking-tight text-ink">Say hello</h2>
      <p className="mt-1 text-sm text-muted">{group?.title}</p>
      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <Field label="1-line intro note (required)" error={error} htmlFor="join-intro-note">
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              invalid={invalid}
              type="text"
              maxLength={300}
              value={introNote}
              onChange={(e) => setIntroNote(e.target.value)}
              placeholder="e.g., Full-stack dev shipping AI tools, can own the MVP backend."
              autoFocus
            />
          )}
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={submitting}>{submitting ? 'Sending…' : 'Send request'}</Button>
        </div>
      </form>
    </Modal>
  );
}
