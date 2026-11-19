import { SessionFocusModal } from '../components/SessionFocusModal';
import { en } from '../../i18n/en';
import type { AmbienceId } from '../focus/prepare/ambiences';

type Props = {
  visible: boolean;
  ambienceId: AmbienceId;
  onConfirm: () => void;
  onDismiss: () => void;
};

export function AmbienceConfirmDialog({ visible, ambienceId, onConfirm, onDismiss }: Props) {
  const name = en.ambiences[ambienceId];
  return (
    <SessionFocusModal
      visible={visible}
      onClose={onDismiss}
      badgeIcon="music-note"
      title={en.settings.ambientConfirmTitle}
      subtitle={en.settings.ambientConfirmBody(name)}
      actions={[
        { label: en.settings.ambientConfirmApply, variant: 'primary', onPress: onConfirm },
        { label: en.common.cancel, variant: 'ghost', onPress: onDismiss },
      ]}
    />
  );
}
