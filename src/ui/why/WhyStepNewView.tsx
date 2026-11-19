import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { WhyDomain, WhyObjective } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { createWhyStep, InvalidWhyLabelError } from '../../services/whyService';
import { EditSaveDock } from '../components/EditSaveDock';
import { QuestDetailHeader } from '../components/QuestDetailHeader';
import { useSettingsScreenStyles } from '../settings/useSettingsScreenStyles';
import { useTheme } from '../theme/ThemeProvider';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { radius, space } from '../theme/tokens';
import {
  emptyStepDraft,
  isStepDraftValid,
  type StepDraft,
  WhyStepDraftFields,
  WhyStepTitleField,
} from './WhyStepDraftFields';
import { whyFailure } from './whyForm';

/** Full-page form to add a roadmap step: title, description, resources and sub-tasks. */
export function WhyStepNewView({ domain, objective }: { domain: WhyDomain; objective: WhyObjective }) {
  const db = useDb();
  const router = useRouter();
  const field = useFormFieldStyles();
  const page = useSettingsScreenStyles();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<StepDraft | null>(emptyStepDraft);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useSingleFlight();

  const canSave = useMemo(() => (draft ? isStepDraftValid(draft) : false), [draft]);

  const create = () =>
    run(async () => {
      if (!draft || !canSave) return;
      try {
        await createWhyStep(db, systemClock, newId, objective.id, draft);
        router.back();
      } catch (caught) {
        if (caught instanceof InvalidWhyLabelError) setError(en.monPourquoi.saveFailed);
        else setError(whyFailure(caught));
      }
    });

  if (!draft) return null;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.screen} contentContainerStyle={page.featurePage} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <QuestDetailHeader
          title={draft.title.trim() || en.monPourquoi.newStepTitle}
          editing
          onCancel={() => router.back()}
        />
        {error ? <Text style={field.error}>{error}</Text> : null}

        <View style={[styles.hero, { backgroundColor: colors.cell, borderColor: colors.border }]}>
          <View style={styles.heroCopy}>
            <WhyStepTitleField draft={draft} setDraft={setDraft} color={domain.color} />
          </View>
        </View>

        <WhyStepDraftFields draft={draft} setDraft={setDraft} />
      </ScrollView>
      <EditSaveDock label={en.common.create} onSave={() => void create()} disabled={!canSave || busy} loading={busy} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hero: { padding: space.md, borderRadius: radius.lg, borderWidth: 1 },
  heroCopy: { gap: space.xs },
});
