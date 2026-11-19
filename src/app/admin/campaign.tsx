import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { type ComponentProps, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import {
  CAMPAIGN_METRICS,
  type CampaignDraft,
  type CampaignQuest,
  campaignEndDay,
  checkCampaignDraft,
  parseCampaigns,
} from '../../domain/campaigns';
import type { QuestMetric } from '../../domain/questBoard';
import { addDays, toLocalDate } from '../../domain/time/localDate';
import type { LocalDate } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import { en, formatDayLong, formatDayShort } from '../../i18n/en';
import { CAMPAIGN_LIMITS, refreshCampaigns } from '../../services/campaignService';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { campaignAdminApi } from '../../services/questBoard/eventQuestApi';
import { AdminOnly } from '../../ui/admin/AdminOnly';
import { campaignDraftErrorText, campaignRequestErrorText } from '../../ui/admin/campaignAdminText';
import { campaignImage } from '../../ui/campaigns/CampaignBanner';
import { WINTER_ARC_QUESTS } from '../../ui/campaigns/winterArcQuests';
import { AppTextInput } from '../../ui/components/AppTextInput';
import { Button } from '../../ui/components/Button';
import { Chip } from '../../ui/components/Chip';
import { DeleteButton } from '../../ui/components/DeleteButton';
import { FeatureScreenHeader } from '../../ui/components/FeatureScreenHeader';
import { ImageChoiceModal } from '../../ui/components/ImageChoice';
import { Panel } from '../../ui/components/Panel';
import { useTheme } from '../../ui/theme/ThemeProvider';
import { panelAlpha, radius, space, type } from '../../ui/theme/tokens';
import { goBackOr } from '../../ui/navigation/goBackOr';

const t = en.campaignAdmin;
const C = PRODUCT.campaigns;
type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** A quest while it is edited: numbers stay text until published. */
interface QuestForm {
  id: string;
  title: string;
  icon: string;
  kind: 'check' | 'metric';
  metric: QuestMetric;
  target: string;
}

const toInt = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : Number.NaN);
/** Matches the server's quest id rule (`[a-z0-9-]{1,32}`). */
const questId = () => newId().replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 12) || 'q';

const blankQuest = (): QuestForm => ({
  id: questId(),
  title: '',
  icon: PRODUCT.habits.iconChoices[0] ?? 'repeat',
  kind: 'check',
  metric: 'focus_minutes',
  target: '25',
});

const toForm = (quest: CampaignQuest): QuestForm => ({
  id: quest.id,
  title: quest.title,
  icon: quest.icon,
  kind: quest.kind,
  metric: quest.kind === 'metric' ? quest.metric : 'focus_minutes',
  target: quest.kind === 'metric' ? String(quest.target) : '25',
});

const toQuest = (form: QuestForm): CampaignQuest =>
  form.kind === 'check'
    ? { id: form.id, title: form.title.trim(), icon: form.icon, kind: 'check' }
    : { id: form.id, title: form.title.trim(), icon: form.icon, kind: 'metric', metric: form.metric, target: toInt(form.target) };

/** Admin only: create or edit one campaign (`?id=` to edit). */
export default function CampaignFormScreenRoute() {
  return (
    <AdminOnly>
      <CampaignFormScreen />
    </AdminOnly>
  );
}

function CampaignFormScreen() {
  const router = useRouter();
  const db = useDb();
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const today = toLocalDate(systemClock.now());

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [picking, setPicking] = useState(false);
  const [color, setColor] = useState<string>(PRODUCT.habits.colorPalette[0] ?? '#4C9BFF');
  const [startDay, setStartDay] = useState<LocalDate>(addDays(today, 1));
  const [days, setDays] = useState(String(C.defaultDays));
  const [dayXp, setDayXp] = useState(String(C.defaultDayXp));
  const [finishXp, setFinishXp] = useState(String(C.defaultFinishXp));
  // A new campaign starts with the Winter Arc's habits (the admin can edit or remove them).
  const [quests, setQuests] = useState<QuestForm[]>(() => WINTER_ARC_QUESTS.map(toForm));
  const [loaded, setLoaded] = useState(!id);
  const [error, setError] = useState<string | null>(null);
  const [busy, run] = useSingleFlight();

  // Editing: there is no single-campaign endpoint, the admin list holds at most a few hundred.
  useEffect(() => {
    if (!id) return;
    campaignAdminApi.list().then(
      (payload) => {
        const campaign = parseCampaigns(payload, CAMPAIGN_LIMITS).find((item) => item.id === id);
        if (!campaign) {
          setError(t.errors.server);
          return;
        }
        setTitle(campaign.title);
        setDescription(campaign.description);
        setImage(campaign.image);
        setColor(campaign.color);
        setStartDay(campaign.startDay);
        setDays(String(campaign.days));
        setDayXp(String(campaign.dayXp));
        setFinishXp(String(campaign.finishXp));
        setQuests(campaign.quests.map(toForm));
        setLoaded(true);
      },
      (err: unknown) => setError(campaignRequestErrorText(err)),
    );
  }, [id]);

  const edit = (index: number, patch: Partial<QuestForm>) => {
    setError(null);
    setQuests((list) => list.map((quest, i) => (i === index ? { ...quest, ...patch } : quest)));
  };
  const move = (index: number) =>
    setQuests((list) => {
      if (index <= 0) return list;
      const next = [...list];
      const [item] = next.splice(index, 1);
      if (item) next.splice(index - 1, 0, item);
      return next;
    });

  const draft = (): CampaignDraft => ({
    title: title.trim(),
    description: description.trim(),
    image: image.trim(),
    color,
    startDay,
    days: toInt(days),
    dayXp: toInt(dayXp),
    finishXp: toInt(finishXp),
    quests: quests.map(toQuest),
  });

  const done = async () => {
    // The admin's own Event tab picks the change up at once.
    await refreshCampaigns(db, systemClock, { force: true });
    goBackOr(router, '/admin/campaigns' as Href);
  };

  const publish = () =>
    run(async () => {
      const next = draft();
      const problem = checkCampaignDraft(next, CAMPAIGN_LIMITS);
      if (problem) {
        setError(campaignDraftErrorText(problem));
        return;
      }
      try {
        if (id) await campaignAdminApi.update(id, next);
        else await campaignAdminApi.create(next);
        await done();
      } catch (err) {
        setError(campaignRequestErrorText(err));
      }
    });

  const remove = () =>
    run(async () => {
      if (!id) return;
      try {
        await campaignAdminApi.remove(id);
        await done();
      } catch (err) {
        setError(campaignRequestErrorText(err));
      }
    });

  const inputStyle = [styles.input, { color: colors.text, borderColor: colors.border }];
  const label = [styles.label, { color: colors.textMuted }];
  const length = toInt(days);
  const urlImage = image.startsWith('https://') ? image : '';

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <FeatureScreenHeader title={id ? t.edit : t.add} subtitle={t.subtitle} showBack />

        {loaded ? (
          <>
            <Panel alpha={panelAlpha.solid} style={styles.panel}>
              <Text style={label}>{t.fields.title}</Text>
              <AppTextInput
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  setError(null);
                }}
                style={inputStyle}
                maxLength={C.maxTitleLength}
                placeholder="Winter Arc"
                placeholderTextColor={colors.textFaint}
                accessibilityLabel={t.fields.title}
              />

              <Text style={label}>{t.fields.description}</Text>
              <AppTextInput
                value={description}
                onChangeText={setDescription}
                style={[inputStyle, styles.multiline]}
                multiline
                maxLength={C.maxDescriptionLength}
                accessibilityLabel={t.fields.description}
              />

              <Text style={label}>{t.fields.image}</Text>
              <Pressable
                onPress={() => setPicking(true)}
                style={[styles.preview, { borderColor: color }]}
                accessibilityRole="button"
                accessibilityLabel={en.imageChoice.choose}
              >
                <Image source={campaignImage({ id: id ?? 'new', image })} style={StyleSheet.absoluteFill} contentFit="cover" />
                <View style={[styles.previewTag, { backgroundColor: colors.abyss }]}>
                  <MaterialCommunityIcons name="image-edit-outline" size={16} color={colors.text} />
                  <Text style={[styles.meta, { color: colors.text }]}>{en.imageChoice.change}</Text>
                </View>
              </Pressable>
              <Text style={label}>{t.fields.imageUrl}</Text>
              <AppTextInput
                value={urlImage}
                onChangeText={(text) => setImage(text.trim())}
                style={inputStyle}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                maxLength={C.maxImageLength}
                placeholder="https://…"
                placeholderTextColor={colors.textFaint}
                accessibilityLabel={t.fields.imageUrl}
              />

              <Text style={label}>{t.fields.color}</Text>
              <View style={styles.wrap}>
                {PRODUCT.habits.colorPalette.map((value) => (
                  <Pressable
                    key={value}
                    onPress={() => setColor(value)}
                    style={[
                      styles.swatch,
                      { backgroundColor: value, borderColor: value === color ? colors.text : 'transparent' },
                    ]}
                    accessibilityRole="button"
                    aria-selected={value === color}
                    accessibilityLabel={value}
                  />
                ))}
              </View>
            </Panel>

            <Panel alpha={panelAlpha.solid} style={styles.panel}>
              <Text style={label}>{t.fields.startDay}</Text>
              <View style={styles.stepper}>
                <Button label="−7" variant="ghost" onPress={() => setStartDay((day) => addDays(day, -7))} />
                <Button label="−1" variant="ghost" onPress={() => setStartDay((day) => addDays(day, -1))} />
                <Text style={[styles.day, { color: colors.text }]} numberOfLines={2}>
                  {`${formatDayLong(startDay)} ${startDay.slice(0, 4)}`}
                </Text>
                <Button label="+1" variant="ghost" onPress={() => setStartDay((day) => addDays(day, 1))} />
                <Button label="+7" variant="ghost" onPress={() => setStartDay((day) => addDays(day, 7))} />
              </View>

              <View style={styles.pair}>
                <View style={styles.third}>
                  <Text style={label}>{t.fields.days}</Text>
                  <AppTextInput value={days} onChangeText={setDays} style={inputStyle} keyboardType="number-pad" maxLength={3} accessibilityLabel={t.fields.days} />
                </View>
                <View style={styles.third}>
                  <Text style={label}>{t.fields.dayXp}</Text>
                  <AppTextInput value={dayXp} onChangeText={setDayXp} style={inputStyle} keyboardType="number-pad" maxLength={3} accessibilityLabel={t.fields.dayXp} />
                </View>
                <View style={styles.third}>
                  <Text style={label}>{t.fields.finishXp}</Text>
                  <AppTextInput value={finishXp} onChangeText={setFinishXp} style={inputStyle} keyboardType="number-pad" maxLength={4} accessibilityLabel={t.fields.finishXp} />
                </View>
              </View>
              {length >= 1 ? (
                <Text style={[styles.meta, { color: colors.textFaint }]}>
                  {`${formatDayShort(startDay)} → ${formatDayShort(campaignEndDay({ startDay, days: length }))}`}
                </Text>
              ) : null}
            </Panel>

            <Text style={[styles.groupTitle, { color: colors.secondary }]} accessibilityRole="header">
              {t.fields.quests}
            </Text>
            {quests.map((quest, index) => (
              <Panel key={quest.id} alpha={panelAlpha.solid} style={styles.panel}>
                <View style={styles.questHead}>
                  <View style={[styles.questIcon, { backgroundColor: color }]}>
                    <MaterialCommunityIcons name={quest.icon as IconName} size={18} color="#FFFFFF" />
                  </View>
                  <AppTextInput
                    value={quest.title}
                    onChangeText={(text) => edit(index, { title: text })}
                    style={[inputStyle, styles.flex]}
                    maxLength={C.maxQuestTitleLength}
                    placeholder={t.fields.questTitle}
                    placeholderTextColor={colors.textFaint}
                    accessibilityLabel={`${t.fields.questTitle} ${index + 1}`}
                  />
                </View>

                <Text style={label}>{t.fields.questKind}</Text>
                <View style={styles.wrap}>
                  <Chip label={t.fields.check} selected={quest.kind === 'check'} onPress={() => edit(index, { kind: 'check' })} />
                  <Chip label={t.fields.metric} selected={quest.kind === 'metric'} onPress={() => edit(index, { kind: 'metric' })} />
                </View>

                {quest.kind === 'metric' ? (
                  <>
                    <Text style={label}>{t.fields.measure}</Text>
                    <View style={styles.wrap}>
                      {CAMPAIGN_METRICS.map((metric) => (
                        <Chip
                          key={metric}
                          label={en.questBoard.metrics[metric]}
                          selected={quest.metric === metric}
                          onPress={() => edit(index, { metric })}
                        />
                      ))}
                    </View>
                    <Text style={label}>{t.fields.target}</Text>
                    <AppTextInput
                      value={quest.target}
                      onChangeText={(text) => edit(index, { target: text })}
                      style={[inputStyle, styles.narrow]}
                      keyboardType="number-pad"
                      maxLength={5}
                      accessibilityLabel={t.fields.target}
                    />
                  </>
                ) : null}

                <Text style={label}>{t.fields.icon}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iconRow}>
                  {PRODUCT.habits.iconChoices.map((icon) => (
                    <Pressable
                      key={icon}
                      onPress={() => edit(index, { icon })}
                      style={[
                        styles.iconChoice,
                        { borderColor: icon === quest.icon ? color : colors.border },
                        icon === quest.icon && { backgroundColor: color },
                      ]}
                      accessibilityRole="button"
                      aria-selected={icon === quest.icon}
                      accessibilityLabel={icon}
                    >
                      <MaterialCommunityIcons
                        name={icon as IconName}
                        size={20}
                        color={icon === quest.icon ? '#FFFFFF' : colors.textMuted}
                      />
                    </Pressable>
                  ))}
                </ScrollView>

                <View style={styles.questActions}>
                  {index > 0 ? <Button label={t.moveUp} icon="arrow-up" variant="ghost" onPress={() => move(index)} /> : null}
                  {quests.length > 1 ? (
                    <Button
                      label={t.removeQuest}
                      icon="close"
                      variant="ghost"
                      onPress={() => setQuests((list) => list.filter((_, i) => i !== index))}
                    />
                  ) : null}
                </View>
              </Panel>
            ))}
            {quests.length < C.maxQuests ? (
              <Button label={t.addQuest} icon="plus" variant="ghost" onPress={() => setQuests((list) => [...list, blankQuest()])} />
            ) : null}

            {error ? <Text style={[styles.label, { color: colors.danger }]}>{error}</Text> : null}
            <Button label={busy ? t.saving : t.save} icon="bullhorn-outline" loading={busy} onPress={publish} />
            {id ? <DeleteButton label={t.delete} body={t.deleteConfirm} onConfirm={remove} /> : null}

            <ImageChoiceModal
              visible={picking}
              value={image.startsWith('lib:') ? image : null}
              allowImport={false}
              onPick={(value) => {
                setImage(value);
                setPicking(false);
              }}
              onClose={() => setPicking(false)}
            />
          </>
        ) : error ? (
          <Text style={[styles.label, { color: colors.danger }]}>{error}</Text>
        ) : (
          <Text style={[styles.label, { color: colors.textFaint }]}>…</Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: space.md, paddingTop: space.xs, paddingBottom: space.xl, gap: space.md },
  panel: { gap: space.md },
  label: { ...type.label },
  meta: { ...type.caption },
  groupTitle: { ...type.h2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pair: { flexDirection: 'row', gap: space.sm },
  third: { flex: 1, gap: space.sm },
  input: { ...type.body, borderWidth: 1, borderRadius: 6, padding: space.md, minHeight: 44 },
  narrow: { width: 120 },
  multiline: { minHeight: 72, textAlignVertical: 'top' },
  preview: {
    height: 120,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: space.sm,
  },
  previewTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  day: { ...type.h2, flex: 1, textAlign: 'center' },
  questHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  questIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  iconRow: { gap: space.sm },
  iconChoice: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questActions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
