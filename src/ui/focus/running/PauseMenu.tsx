import { en } from '../../../i18n/en';
import { SessionFocusModal } from '../../components/SessionFocusModal';
import { SessionAmbiencePanel } from './SessionAmbiencePanel';

interface PauseProps {
  visible: boolean;
  timeLabel: string;
  caption: string;
  tooShort: boolean;
  busy: boolean;
  onResume: () => void;
  onAbandon: () => void;
  onClose: () => void;
}

/** Session menu (the session is paused while it is open): backdrop and sound, resume or abandon. */
export function PauseMenu({
  visible,
  timeLabel,
  caption,
  tooShort,
  busy,
  onResume,
  onAbandon,
  onClose,
}: PauseProps) {
  return (
    <SessionFocusModal
      visible={visible}
      onClose={onClose}
      playOpenEffect={false}
      holographicActions
      wide
      badgeIcon="timer-sand"
      title={en.focus.running.pausedTitle}
      subtitle={en.focus.running.pausedSubtitle}
      timeLabel={timeLabel}
      caption={caption}
      note={tooShort ? en.focus.running.tooShort : undefined}
      primary={{
        label: en.focus.running.resume,
        variant: 'primary',
        onPress: onResume,
        disabled: busy,
      }}
      secondary={{
        label: en.focus.running.abandon,
        variant: 'danger',
        onPress: onAbandon,
        disabled: busy,
      }}
    >
      <SessionAmbiencePanel />
    </SessionFocusModal>
  );
}

interface ConfirmProps {
  visible: boolean;
  tooShort: boolean;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Second step after Abandon: confirm discard or save partial focus. */
export function ConfirmSessionMenu({ visible, tooShort, busy, onConfirm, onCancel }: ConfirmProps) {
  return (
    <SessionFocusModal
      visible={visible}
      onClose={onCancel}
      holographicActions
      badgeIcon="alert-circle-outline"
      title={tooShort ? en.focus.running.discardTitle : en.focus.running.abandonTitle}
      body={tooShort ? en.focus.running.discardBody : en.focus.running.abandonBody}
      primary={{
        label: tooShort ? en.focus.running.confirmDiscard : en.focus.running.confirmAbandon,
        variant: 'danger',
        onPress: onConfirm,
        disabled: busy,
        loading: busy,
      }}
      secondary={{
        label: en.focus.running.keepGoing,
        variant: 'primary',
        onPress: onCancel,
        disabled: busy,
      }}
    />
  );
}
