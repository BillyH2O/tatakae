import type { ComponentProps } from 'react';
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { SessionFocusModal } from '../components/SessionFocusModal';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Two-choice confirmation (works on web too, unlike `Alert`). The safe choice comes first. */
export function ConfirmDialog({
  visible,
  icon,
  title,
  body,
  keepLabel,
  confirmLabel,
  busy,
  onKeep,
  onConfirm,
}: {
  visible: boolean;
  icon: IconName;
  title: string;
  body: string;
  keepLabel: string;
  confirmLabel: string;
  busy?: boolean;
  onKeep: () => void;
  onConfirm: () => void;
}) {
  return (
    <SessionFocusModal
      visible={visible}
      onClose={onKeep}
      badgeIcon={icon}
      title={title}
      body={body}
      actions={[
        { label: keepLabel, variant: 'primary', onPress: onKeep, disabled: busy },
        { label: confirmLabel, variant: 'danger', onPress: onConfirm, loading: busy, disabled: busy },
      ]}
    />
  );
}
