import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { en } from '../../i18n/en';
import { playUiEffect } from '../audio/playUiEffect';
import { withAlpha } from '../theme/color';
import { useTheme } from '../theme/ThemeProvider';
import { border, panelFromTheme, radius, rpgFont, space, type } from '../theme/tokens';
import { Button } from './Button';
import { HolographicGameButton } from './HolographicGameButton';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export type FocusModalAction = {
  label: string;
  variant?: 'primary' | 'ghost' | 'danger';
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
};

type ActionProps =
  | { primary: FocusModalAction; secondary: FocusModalAction; actions?: never }
  | { actions: FocusModalAction[]; primary?: never; secondary?: never };

export type SessionFocusModalProps = {
  visible: boolean;
  onClose?: () => void;
  badgeIcon: IconName;
  title: string;
  subtitle?: string;
  body?: string;
  timeLabel?: string;
  caption?: string;
  note?: string;
  children?: ReactNode;
  /** Default 320; use for forms and pickers. */
  wide?: boolean;
  /** Pomodoro pause / confirm: hex holographic CTAs instead of `Button`. */
  holographicActions?: boolean;
  /** Play the popup open effect when `visible` becomes true (default true). */
  playOpenEffect?: boolean;
} & ActionProps;

/** Centered focus-session modal: badge, copy, optional content, stacked actions. */
export function SessionFocusModal({
  visible,
  onClose,
  badgeIcon,
  title,
  subtitle,
  body,
  timeLabel,
  caption,
  note,
  children,
  wide,
  holographicActions,
  playOpenEffect = true,
  primary,
  secondary,
  actions,
}: SessionFocusModalProps) {
  const { colors: theme } = useTheme();
  const buttons = actions ?? (primary && secondary ? [primary, secondary] : []);
  const requestClose = onClose ?? buttons.find((a) => a.variant === 'danger')?.onPress;
  const wasVisible = useRef(false);

  useEffect(() => {
    if (!playOpenEffect) return;
    if (visible && !wasVisible.current) playUiEffect('popup');
    wasVisible.current = visible;
  }, [playOpenEffect, visible]);

  const holographicTone = (variant: FocusModalAction['variant']) =>
    variant === 'danger' ? 'danger' : variant === 'ghost' ? 'background' : 'active';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={requestClose}>
      <View style={[styles.backdrop, { backgroundColor: withAlpha(theme.bg, 0.72) }]}>
        {onClose ? (
          <Pressable style={styles.dismiss} onPress={onClose} accessibilityLabel={en.common.cancel} />
        ) : null}
        <View
          style={[
            styles.card,
            wide ? styles.cardWide : null,
            {
              backgroundColor: panelFromTheme(theme, 1),
              borderColor: theme.border,
            },
          ]}
          accessibilityViewIsModal
        >
          <View style={[styles.badge, { backgroundColor: theme.nightRaised, borderColor: theme.border }]}>
            <MaterialCommunityIcons name={badgeIcon} size={22} color={theme.secondary} />
          </View>
          <Text style={[styles.title, { color: theme.text }]} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={[styles.subtitle, { color: theme.textMuted }]}>{subtitle}</Text> : null}
          {body ? <Text style={[styles.body, { color: theme.textMuted }]}>{body}</Text> : null}
          {timeLabel ? (
            <Text
              style={[styles.time, { color: theme.text }]}
              accessibilityLabel={en.focus.running.timerA11y(timeLabel)}
            >
              {timeLabel}
            </Text>
          ) : null}
          {caption ? <Text style={[styles.caption, { color: theme.textMuted }]}>{caption}</Text> : null}
          {note ? <Text style={[styles.note, { color: theme.textFaint }]}>{note}</Text> : null}
          {children ? <View style={styles.content}>{children}</View> : null}

          <View style={[styles.actions, holographicActions ? styles.actionsHolo : null]}>
            {buttons.map((action) =>
              holographicActions ? (
                <HolographicGameButton
                  key={action.label}
                  fullWidth
                  tone={holographicTone(action.variant)}
                  label={action.label}
                  disabled={action.disabled}
                  loading={action.loading}
                  onPress={action.onPress}
                  accessibilityLabel={action.accessibilityLabel ?? action.label}
                />
              ) : (
                <Button
                  key={action.label}
                  label={action.label}
                  variant={action.variant ?? 'primary'}
                  disabled={action.disabled}
                  loading={action.loading}
                  onPress={action.onPress}
                  accessibilityLabel={action.accessibilityLabel ?? action.label}
                />
              ),
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
  },
  dismiss: { ...StyleSheet.absoluteFill },
  card: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    paddingTop: 36,
    paddingBottom: space.lg,
    paddingHorizontal: space.lg,
    borderWidth: border.thin,
    borderRadius: radius.lg,
    gap: space.xs,
  },
  cardWide: { maxWidth: 420, alignItems: 'stretch' },
  badge: {
    position: 'absolute',
    top: -22,
    alignSelf: 'center',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: border.thin,
  },
  title: { ...type.title, textAlign: 'center' },
  subtitle: { ...type.body, textAlign: 'center', marginBottom: space.sm },
  body: { ...type.body, textAlign: 'center', marginBottom: space.sm },
  time: {
    fontSize: 48,
    lineHeight: 54,
    fontWeight: '700',
    fontFamily: rpgFont.hud,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  caption: { ...type.caption, textAlign: 'center', marginBottom: space.sm },
  note: { ...type.caption, textAlign: 'center', marginBottom: space.sm },
  content: { alignSelf: 'stretch', gap: space.md, marginTop: space.xs },
  actions: { alignSelf: 'stretch', gap: space.sm, marginTop: space.sm },
  actionsHolo: { gap: space.md },
});
