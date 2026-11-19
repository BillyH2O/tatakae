import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { WhyDomain, WhyObjective, WhyStep, WhyStepResourceKind } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { playCheckHaptic } from '../../services/feedback';
import {
  InvalidWhyLabelError,
  removeWhyStep,
  saveWhyStepContent,
  toggleWhyStep,
  toggleWhySubtask,
} from '../../services/whyService';
import type { IconName } from '../components/Button';
import { playUiEffect } from '../audio/playUiEffect';
import { ListGroup, ListRow } from '../components/ListRow';
import { DeleteButton } from '../components/DeleteButton';
import { EditSaveDock } from '../components/EditSaveDock';
import { QuestDetailEditAction, QuestDetailHeader } from '../components/QuestDetailHeader';
import { SettingsSection } from '../components/SettingsSection';
import { useSettingsScreenStyles } from '../settings/useSettingsScreenStyles';
import { useTheme } from '../theme/ThemeProvider';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { questCard, questCheckTone, radius, space, type } from '../theme/tokens';
import { isStepDraftValid, toStepDraft, type StepDraft, WhyStepDraftFields, WhyStepTitleField } from './WhyStepDraftFields';
import { whyFailure } from './whyForm';

function resourceIcon(kind: WhyStepResourceKind): IconName {
  if (kind === 'video') return 'youtube';
  if (kind === 'document') return 'file-document-outline';
  if (kind === 'audio') return 'headphones';
  return 'open-in-new';
}

function StepMark({ color, done }: { color: string; done: boolean }) {
  const { colors: theme } = useTheme();
  const paint = questCheckTone(color, done ? 'done' : 'idle', theme);
  return (
    <View style={[styles.mark, { borderColor: paint.border, backgroundColor: paint.fill, boxShadow: paint.glow }]}>
      {done ? <MaterialCommunityIcons name="check-bold" size={questCard.shared.checkIcon} color={paint.icon} /> : null}
    </View>
  );
}

export function WhyStepDetailView({
  domain,
  objective,
  step,
}: {
  domain: WhyDomain;
  objective: WhyObjective;
  step: WhyStep;
}) {
  const db = useDb();
  const router = useRouter();
  const field = useFormFieldStyles();
  const page = useSettingsScreenStyles();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<StepDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useSingleFlight();

  const canSave = useMemo(() => (draft ? isStepDraftValid(draft) : false), [draft]);

  const toggleStepDone = () => {
    playCheckHaptic();
    playUiEffect(step.done ? 'button' : 'unlock');
    void toggleWhyStep(db, systemClock, step.id, !step.done).catch((caught: unknown) => setError(whyFailure(caught)));
  };

  const toggleSubtask = (subtaskId: string, done: boolean) => {
    playCheckHaptic();
    playUiEffect('filterSmall');
    void toggleWhySubtask(db, systemClock, subtaskId, done).catch((caught: unknown) => setError(whyFailure(caught)));
  };

  const saveEdits = () =>
    run(async () => {
      if (!draft || !canSave) return;
      try {
        await saveWhyStepContent(db, systemClock, step.id, draft);
        setDraft(null);
        setError(null);
      } catch (caught) {
        if (caught instanceof InvalidWhyLabelError) setError(en.monPourquoi.saveFailed);
        else setError(whyFailure(caught));
      }
    });

  const openResource = (url: string) => {
    const target = url.trim();
    if (!target) return;
    void Linking.openURL(target.startsWith('http') ? target : `https://${target}`);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={page.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <QuestDetailHeader
          title={draft?.title.trim() || step.title}
          editing={draft !== null}
          onCancel={() => {
            setDraft(null);
            setError(null);
          }}
          actions={<QuestDetailEditAction onPress={() => setDraft(toStepDraft(step))} />}
        />
        {error ? <Text style={field.error}>{error}</Text> : null}

        <View style={[styles.hero, draft ? styles.heroEdit : null, { backgroundColor: colors.cell, borderColor: colors.border }]}>
          {draft ? null : (
            <Pressable onPress={toggleStepDone} accessibilityRole="checkbox" aria-checked={step.done}>
              <StepMark color={domain.color} done={step.done} />
            </Pressable>
          )}
          <View style={styles.heroCopy}>
            {draft ? (
              <WhyStepTitleField draft={draft} setDraft={setDraft} color={domain.color} />
            ) : (
              <Text style={[styles.heroTitle, { color: colors.text }]}>{step.title}</Text>
            )}
            {!draft && step.detail.trim() ? (
              <Text style={[styles.heroDetail, { color: colors.textMuted }]}>{step.detail}</Text>
            ) : null}
          </View>
        </View>

        {draft ? (
          <>
            <WhyStepDraftFields draft={draft} setDraft={setDraft} />
            <DeleteButton
              label={en.monPourquoi.deleteStep}
              body={en.monPourquoi.deleteStepBody(step.title)}
              onConfirm={() =>
                void removeWhyStep(db, step.id).then(
                  () => router.back(),
                  (caught: unknown) => setError(whyFailure(caught)),
                )
              }
            />
          </>
        ) : (
          <>
            <SettingsSection title={en.monPourquoi.stepDescription}>
              <ListGroup>
                <View style={styles.block}>
                  <Text style={step.detail.trim() ? page.body : page.note}>
                    {step.detail.trim() || en.monPourquoi.stepDescriptionPlaceholder}
                  </Text>
                </View>
              </ListGroup>
            </SettingsSection>

            <SettingsSection title={en.monPourquoi.stepSubtasks}>
              {step.subtasks.length === 0 ? (
                <Text style={[page.note, styles.emptyHint]}>{en.monPourquoi.addSubtask}</Text>
              ) : (
                <ListGroup>
                  {step.subtasks.map((subtask) => {
                    const paint = questCheckTone(domain.color, subtask.done ? 'done' : 'idle', colors);
                    return (
                      <Pressable
                        key={subtask.id}
                        onPress={() => toggleSubtask(subtask.id, !subtask.done)}
                        style={({ pressed }) => [styles.subtaskRow, pressed && styles.pressed]}
                        accessibilityRole="checkbox"
                        aria-checked={subtask.done}
                        accessibilityLabel={en.monPourquoi.subtaskA11y(subtask.title, subtask.done)}
                      >
                        <View style={[styles.subtaskMark, { borderColor: paint.border, backgroundColor: paint.fill }]}>
                          {subtask.done ? <MaterialCommunityIcons name="check-bold" size={14} color={paint.icon} /> : null}
                        </View>
                        <Text style={[styles.subtaskTitle, { color: subtask.done ? colors.textMuted : colors.text }]}>
                          {subtask.title}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ListGroup>
              )}
            </SettingsSection>

      <SettingsSection title={en.monPourquoi.stepResources}>
              {step.resources.length === 0 ? (
                <Text style={[page.note, styles.emptyHint]}>{en.monPourquoi.addResource}</Text>
              ) : (
                <ListGroup>
                  {step.resources.map((resource) => (
                    <ListRow
                      key={resource.id}
                      icon={resourceIcon(resource.kind)}
                      label={resource.label}
                      showChevron
                      onPress={() => openResource(resource.url)}
                      accessibilityLabel={en.monPourquoi.openResource(resource.label)}
                    />
                  ))}
                </ListGroup>
              )}
            </SettingsSection>

            
          </>
        )}
      </ScrollView>
      {draft ? (
        <EditSaveDock label={en.monPourquoi.save} onSave={() => void saveEdits()} disabled={!canSave || busy} loading={busy} />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hero: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  heroEdit: { flexDirection: 'column' },
  heroCopy: { flex: 1, minWidth: 0, gap: space.xs, alignSelf: 'stretch' },
  heroTitle: { ...type.title, fontSize: 20, lineHeight: 26 },
  heroDetail: { ...type.body },
  mark: {
    width: questCard.shared.check,
    height: questCard.shared.check,
    borderRadius: questCard.shared.checkRadius,
    borderWidth: questCard.shared.checkBorderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  block: { padding: space.md },
  emptyHint: { paddingHorizontal: space.xs },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
  },
  subtaskMark: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtaskTitle: { ...type.body, flex: 1 },
  pressed: { opacity: 0.84 },
});
