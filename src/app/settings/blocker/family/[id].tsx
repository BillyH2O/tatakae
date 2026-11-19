import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../../../config/product';
import { useDb } from '../../../../hooks/useDb';
import { useNow } from '../../../../hooks/useNow';
import { useSingleFlight } from '../../../../hooks/useSingleFlight';
import { en, formatDurationCompact } from '../../../../i18n/en';
import {
  createFamily,
  deleteFamily,
  endManualBlock,
  pickAppSelection,
  renameFamily,
  setFamilyIcon,
  setFamilyPomodoro,
  setFamilySchedulesEnabled,
  type BlockerFamilyView,
  skipFamilyOccurrences,
  type StartBlockError,
  startManualBlock,
} from '../../../../services/blockerService';
import { systemClock } from '../../../../services/clock';
import { newId } from '../../../../services/ids';
import { ConfirmDialog } from '../../../../ui/blocker/ConfirmDialog';
import { FamilyApps } from '../../../../ui/blocker/FamilyApps';
import { SealToggle, sealActionOf } from '../../../../ui/blocker/FamilyCard';
import { describeSchedule, familyProgress, familyStatus } from '../../../../ui/blocker/familyText';
import { SealMedallion, sealIconOf } from '../../../../ui/blocker/SealMedallion';
import { canShowSelectionTokens, SelectionTokens } from '../../../../ui/blocker/SelectionTokens';
import { useBlockerOverview } from '../../../../ui/blocker/useBlockerOverview';
import { Button } from '../../../../ui/components/Button';
import { FeatureScreenHeader } from '../../../../ui/components/FeatureScreenHeader';
import { NameLookRow } from '../../../../ui/components/FormSection';
import { IconCatalogModal } from '../../../../ui/components/IconCatalogModal';
import { ListGroup, ListRow, ListToggleRow } from '../../../../ui/components/ListRow';
import { SettingsSection } from '../../../../ui/components/SettingsSection';
import { useSettingsScreenStyles } from '../../../../ui/settings/useSettingsScreenStyles';
import { font } from '../../../../ui/theme/fonts';
import { useTheme } from '../../../../ui/theme/ThemeProvider';
import { space, type } from '../../../../ui/theme/tokens';

/** `/settings/blocker/family/new` names a new family; `/family/<id>` is one family's screen. */
export default function BlockerFamilyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return id === 'new' ? <NewFamily /> : <FamilyDetail id={id ?? ''} />;
}

function NewFamily() {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const [busy, run] = useSingleFlight();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>(PRODUCT.blocker.defaultSealIcon);
  const [error, setError] = useState<string | null>(null);
  const create = () =>
    void run(async () => {
      const result = await createFamily(db, systemClock, newId, name, icon);
      if (!result.ok) {
        setError(en.blocker.families.errors[result.error]);
        return;
      }
      router.replace(`/settings/blocker/family/${result.id}` as Href);
    });
  return (
    <ScrollView contentContainerStyle={styles.featurePage} keyboardShouldPersistTaps="handled">
      <FeatureScreenHeader title={en.blocker.families.newTitle} showBack />
      <View style={local.preview}>
        <SealMedallion size={96} progress={null} icon={icon} dimmed={false} />
      </View>
      <SealNameField name={name} onName={setName} icon={icon} onIcon={setIcon} autoFocus onSubmit={create} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label={en.blocker.families.create} large disabled={busy} onPress={create} />
    </ScrollView>
  );
}

/**
 * The seal's name with its icon on the same line, as in the quest forms: the badge opens the icon
 * catalog (seal icons first, then the apps people seal most).
 */
function SealNameField({
  name,
  onName,
  icon,
  onIcon,
  autoFocus,
  onSubmit,
  onEndEditing,
}: {
  name: string;
  onName: (name: string) => void;
  icon: string;
  onIcon: (icon: string) => void;
  autoFocus?: boolean;
  onSubmit?: () => void;
  onEndEditing?: () => void;
}) {
  const { palette } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <SettingsSection title={en.blocker.families.rename}>
      <NameLookRow
        name={name}
        onName={onName}
        icon={icon}
        color={palette.secondary}
        onEditLook={() => setOpen(true)}
        placeholder={en.blocker.families.namePlaceholder}
        maxLength={PRODUCT.blocker.maxScheduleNameLength}
        autoFocus={autoFocus}
        onSubmit={onSubmit}
        onEndEditing={onEndEditing}
      />
      <IconCatalogModal
        visible={open}
        color={palette.secondary}
        icon={icon}
        palette={[palette.secondary]}
        icons={PRODUCT.blocker.sealIconChoices}
        onColorChange={() => undefined}
        onIconChange={onIcon}
        onClose={() => setOpen(false)}
        part="icon"
      />
    </SettingsSection>
  );
}

/**
 * One seal, laid out like the other settings screens: what it does now (with its lock), what it
 * seals, when it seals, its name.
 */
function FamilyDetail({ id }: { id: string }) {
  const styles = useSettingsScreenStyles();
  const overview = useBlockerOverview().data;
  const family = overview?.families.find((item) => item.id === id) ?? null;

  if (!overview || !family) {
    return (
      <ScrollView contentContainerStyle={styles.featurePage}>
        <FeatureScreenHeader title={en.blocker.title} showBack />
        <Text style={styles.muted}>…</Text>
      </ScrollView>
    );
  }

  const { capabilities, config, authorization } = overview;
  const ready = capabilities.available && config.enabled && authorization.missing.length === 0;
  const otherRunning = overview.manual !== null && overview.manual.selectionId !== id;
  const blockedReason = !ready
    ? en.blocker.start.errors[!capabilities.available ? 'unavailable' : !config.enabled ? 'disabled' : 'permission']
    : family.count === 0
      ? en.blocker.hub.noApps
      : otherRunning
        ? en.blocker.start.errors.alreadyActive
        : null;

  return (
    <ScrollView contentContainerStyle={styles.featurePage} keyboardShouldPersistTaps="handled">
      <FeatureScreenHeader title={family.name} showBack />
      <SealSummary
        family={family}
        scheduleActive={family.schedules.some((schedule) => overview.activeScheduleIds.includes(schedule.id))}
        blockedReason={blockedReason}
        enforced={overview.manualEnforced}
      />
      <FamilyAppsSection family={family} />
      <WhenItSeals family={family} />
      {/* Keyed by the stored name: a rename elsewhere resets the field. */}
      <FamilyName key={family.name} family={family} />
      {!family.isMain ? <DeleteFamily family={family} /> : null}
    </ScrollView>
  );
}

/**
 * What the seal does right now, in one panel: its medallion (ringed while it blocks), the state,
 * the next step, and the same padlock as on the seal list: it seals until opened, no countdown.
 */
function SealSummary({
  family,
  scheduleActive,
  blockedReason,
  enforced,
}: {
  family: BlockerFamilyView;
  scheduleActive: boolean;
  blockedReason: string | null;
  enforced: boolean;
}) {
  const db = useDb();
  const styles = useSettingsScreenStyles();
  const { colors, palette } = useTheme();
  const now = useNow(family.manual ? 1000 : 30_000);
  const [busy, run] = useSingleFlight();
  const [error, setError] = useState<StartBlockError | null>(null);
  const [stopOpen, setStopOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const active = family.activeUntil !== null;
  const progress = familyProgress(family, now);
  const action = sealActionOf(family, scheduleActive);

  const toggle = () => {
    if (action === 'stop') return setStopOpen(true);
    if (action === 'release') return setReleaseOpen(true);
    void run(async () => {
      setError(null);
      if (action === 'open' && family.manual) {
        await endManualBlock(db, systemClock, newId, family.manual.id);
        return;
      }
      const result = await startManualBlock(db, systemClock, newId, { kind: 'untilOpened' }, family.id);
      if (!result.ok) setError(result.error);
    });
  };

  const hint = family.manual && !enforced
    ? en.blocker.statusDetail.notEnforced
    : !active && !family.manual
      ? (blockedReason ?? en.blocker.families.sealHint)
      : null;

  return (
    <View style={local.summaryWrap}>
      <ListGroup>
        <View style={local.summary}>
          <SealMedallion size={64} progress={progress} icon={sealIconOf(family)} dimmed={!active} />
          <View style={local.summaryText}>
            <Text style={[local.state, { color: active ? palette.secondary : colors.text }]}>
              {active ? en.blocker.families.sealed : en.blocker.families.open}
            </Text>
            <Text style={[local.status, { color: colors.textMuted }]} numberOfLines={2}>
              {familyStatus(family, now)}
            </Text>
          </View>
          {action ? (
            <SealToggle action={action} disabled={busy || (action === 'seal' && blockedReason !== null)} onPress={toggle} />
          ) : null}
        </View>
      </ListGroup>
      {hint ? <Text style={styles.note}>{hint}</Text> : null}
      {error ? <Text style={styles.error}>{en.blocker.start.errors[error]}</Text> : null}
      <ConfirmDialog
        visible={stopOpen}
        icon="shield-off-outline"
        title={en.blocker.session.endTitle}
        body={en.blocker.session.endBody}
        keepLabel={en.blocker.session.keep}
        confirmLabel={en.blocker.session.endConfirm}
        busy={busy}
        onKeep={() => setStopOpen(false)}
        onConfirm={() =>
          void run(async () => {
            if (family.manual) await endManualBlock(db, systemClock, newId, family.manual.id);
            setStopOpen(false);
          })
        }
      />
      <ConfirmDialog
        visible={releaseOpen}
        icon="pause-circle-outline"
        title={en.blocker.schedules.skipTitle}
        body={en.blocker.schedules.skipBody}
        keepLabel={en.blocker.session.keep}
        confirmLabel={en.blocker.schedules.skip}
        busy={busy}
        onKeep={() => setReleaseOpen(false)}
        onConfirm={() =>
          void run(async () => {
            await skipFamilyOccurrences(db, systemClock, family.id);
            setReleaseOpen(false);
          })
        }
      />
    </View>
  );
}

/** iOS: the real apps, grouped and each with its lock. Android: icons and the app list. */
function FamilyAppsSection({ family }: { family: BlockerFamilyView }) {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const [busy, run] = useSingleFlight();
  const [revision, setRevision] = useState(0);
  const pick = () =>
    void run(async () => {
      await pickAppSelection(db, systemClock, family.id);
      setRevision((current) => current + 1);
    });

  if (canShowSelectionTokens) {
    return (
      <SettingsSection title={en.blocker.families.apps}>
        <ListGroup>
          <View style={local.tokens}>
            <SelectionTokens selectionId={family.id} mode="list" revision={revision} />
          </View>
          <ListRow
            icon="plus"
            label={en.blocker.apps.iosEdit}
            separated={family.count > 0}
            showChevron={false}
            onPress={() => !busy && pick()}
          />
        </ListGroup>
        {family.count === 0 ? <Text style={styles.note}>{en.blocker.apps.iosEmpty}</Text> : null}
      </SettingsSection>
    );
  }
  return (
    <SettingsSection title={en.blocker.families.apps}>
      <ListGroup>
        {family.count > 0 ? (
          <View style={local.icons}>
            <FamilyApps selectionId={family.id} selection={family.selection} />
          </View>
        ) : null}
        <ListRow
          icon="apps"
          label={en.blocker.general.apps}
          value={en.blocker.general.appsValue(family.count)}
          separated={family.count > 0}
          onPress={() => router.push(`/settings/blocker/apps?selection=${family.id}` as Href)}
        />
      </ListGroup>
    </SettingsSection>
  );
}

/**
 * When the seal blocks, besides its lock: during Pomodoro focus, on its schedules, or both. The
 * schedules only set a period; the apps are the seal's own.
 */
function WhenItSeals({ family }: { family: BlockerFamilyView }) {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const scheduled = family.schedules.some((schedule) => schedule.enabled);
  const push = (href: string) => router.push(href as Href);

  return (
    <SettingsSection title={en.blocker.families.schedules}>
      <ListGroup>
        <ListToggleRow
          icon="timer-outline"
          label={en.blocker.families.duringPomodoro}
          value={family.duringPomodoro}
          onValueChange={(on) => void setFamilyPomodoro(db, systemClock, family.id, on)}
        />
        <ListToggleRow
          icon="calendar-clock"
          label={en.blocker.families.onSchedule}
          value={scheduled}
          separated
          onValueChange={(on) => {
            // Nothing to switch on yet: the first schedule is created instead.
            if (on && family.schedules.length === 0) push(`/settings/blocker/schedule?family=${family.id}`);
            else void setFamilySchedulesEnabled(db, systemClock, family.id, on);
          }}
        />
        {scheduled
          ? family.schedules.map((schedule) => (
              <ListRow
                key={schedule.id}
                separated
                icon="calendar-blank-outline"
                label={schedule.name}
                subtitle={describeSchedule(schedule)}
                value={schedule.enabled ? undefined : en.blocker.status.disabled}
                onPress={() => push(`/settings/blocker/schedule?id=${schedule.id}`)}
              />
            ))
          : null}
        {scheduled ? (
          <ListRow
            icon="plus"
            label={en.blocker.families.addSchedule}
            separated
            showChevron={false}
            onPress={() => push(`/settings/blocker/schedule?family=${family.id}`)}
          />
        ) : null}
        {family.limit ? (
          <ListRow
            icon="timer-sand"
            label={en.blocker.families.dailyLimit}
            value={en.blocker.families.limit(formatDurationCompact(family.limit.limitMin * 60))}
            separated
            onPress={() => push('/settings/blocker/limits')}
          />
        ) : null}
      </ListGroup>
      {!family.duringPomodoro && !scheduled ? <Text style={styles.note}>{en.blocker.families.noSchedule}</Text> : null}
    </SettingsSection>
  );
}

/** The name and icon in place: the icon saves at once, the name when editing ends. */
function FamilyName({ family }: { family: BlockerFamilyView }) {
  const db = useDb();
  const styles = useSettingsScreenStyles();
  const [name, setName] = useState(family.name);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (name.trim() === family.name) return;
    const result = await renameFamily(db, systemClock, family.id, name);
    setError(result.ok ? null : en.blocker.families.errors[result.error]);
    if (!result.ok) setName(family.name);
  };
  return (
    <View style={local.nameWrap}>
      <SealNameField
        name={name}
        onName={setName}
        icon={sealIconOf(family)}
        onIcon={(icon) => void setFamilyIcon(db, systemClock, family.id, icon)}
        onEndEditing={() => void save()}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function DeleteFamily({ family }: { family: BlockerFamilyView }) {
  const db = useDb();
  const router = useRouter();
  const styles = useSettingsScreenStyles();
  const [busy, run] = useSingleFlight();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={local.delete}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label={en.blocker.families.delete} variant="danger" disabled={busy} onPress={() => setOpen(true)} />
      <ConfirmDialog
        visible={open}
        icon="delete-outline"
        title={en.blocker.families.deleteTitle}
        body={en.blocker.families.deleteBody}
        keepLabel={en.common.cancel}
        confirmLabel={en.blocker.families.deleteConfirm}
        busy={busy}
        onKeep={() => setOpen(false)}
        onConfirm={() =>
          void run(async () => {
            const result = await deleteFamily(db, systemClock, family.id);
            setOpen(false);
            if (!result.ok) {
              setError(en.blocker.families.errors[result.error]);
              return;
            }
            if (router.canGoBack()) router.back();
          })
        }
      />
    </View>
  );
}

const local = StyleSheet.create({
  summaryWrap: { gap: space.xs },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  summaryText: { flex: 1, gap: 2 },
  state: { fontFamily: font.title, fontSize: 24, lineHeight: 28 },
  status: { ...type.body, fontSize: 15, fontVariant: ['tabular-nums'] },
  // The native rows carry ListRow's own padding and hairlines.
  tokens: { alignSelf: 'stretch' },
  icons: { paddingHorizontal: space.md, paddingVertical: space.sm },
  delete: { gap: space.xs },
  preview: { alignItems: 'center', paddingVertical: space.sm },
  nameWrap: { gap: space.xs },
});
