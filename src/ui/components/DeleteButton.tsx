import { useState } from 'react';

import { en } from '../../i18n/en';
import { Button } from './Button';
import { SessionFocusModal } from './SessionFocusModal';

/**
 * The one way to delete anything in the app: a red button at the end of an edit form, then the same
 * confirmation modal (Delete in red, Cancel in ghost). Never in a header, never without confirmation.
 */
export function DeleteButton({
  label,
  title,
  body,
  onConfirm,
}: {
  /** Button text; also the modal title unless `title` is set. */
  label: string;
  title?: string;
  body: string;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button label={label} icon="trash-can-outline" variant="danger" onPress={() => setOpen(true)} />
      <ConfirmDeleteModal
        visible={open}
        title={title ?? label}
        body={body}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          onConfirm();
        }}
      />
    </>
  );
}

/** Confirmation shared by `DeleteButton` and by forms that are already inside a modal. */
export function ConfirmDeleteModal({
  visible,
  title,
  body,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  body: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <SessionFocusModal
      visible={visible}
      onClose={onCancel}
      badgeIcon="trash-can-outline"
      title={title}
      body={body}
      primary={{ label: en.common.delete, variant: 'danger', onPress: onConfirm }}
      secondary={{ label: en.common.cancel, variant: 'ghost', onPress: onCancel }}
    />
  );
}
