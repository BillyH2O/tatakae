import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type Href, useRouter } from 'expo-router';
import { type ComponentProps, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { listWhyDomains } from '../../db/repositories';
import {
  SKILL_TEMPLATE_DOMAINS,
  SKILL_TREE_TEMPLATES,
  skillTemplateDomain,
  type SkillTreeTemplate,
} from '../../domain/skillTreeTemplates';
import type { WhyDomain } from '../../domain/types';
import { useDb } from '../../hooks/useDb';
import { useQuery } from '../../hooks/useQuery';
import { en } from '../../i18n/en';
import { systemClock } from '../../services/clock';
import { newId } from '../../services/ids';
import { applySkillTreeTemplate } from '../../services/whyService';
import { playUiEffect } from '../audio/playUiEffect';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { FeatureScreenHeader } from '../components/FeatureScreenHeader';
import { HorizontalChipScroller } from '../components/HorizontalChipScroller';
import { QuestCardGlow } from '../components/QuestCardGlow';
import { QuestIconGlyph } from '../components/QuestIconGlyph';
import { QuestIcon } from '../components/QuestJournalParts';
import { SettingsSection } from '../components/SettingsSection';
import { useTheme } from '../theme/ThemeProvider';
import { useFormFieldStyles } from '../theme/useFormFieldStyles';
import { questCard, space, type } from '../theme/tokens';
import { whyFailure } from './whyForm';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const key = (value: string) => value.trim().normalize('NFC').toLocaleLowerCase('fr');

/** True when a category with the template's category name already holds its title. */
function inUse(template: SkillTreeTemplate, domains: readonly WhyDomain[]): boolean {
  const name = skillTemplateDomain(template.domainId)?.name ?? '';
  return domains.some(
    (domain) =>
      key(domain.name) === key(name) &&
      domain.objectives.some((objective) => key(objective.title) === key(template.title)),
  );
}

function TemplateCard({
  template,
  open,
  used,
  busy,
  error,
  onToggle,
  onUse,
}: {
  template: SkillTreeTemplate;
  open: boolean;
  used: boolean;
  busy: boolean;
  error: string | null;
  onToggle: () => void;
  onUse: () => void;
}) {
  const { colors } = useTheme();
  const field = useFormFieldStyles();
  const domain = skillTemplateDomain(template.domainId);
  const color = domain?.color ?? colors.secondary;
  const icon = domain?.icon ?? 'shape-outline';

  return (
    <View style={styles.cardWrap}>
      <QuestCardGlow color={color} paint={colors} done={false} effect="off" edge="left">
        <View style={styles.cardBody}>
          <Pressable
            onPress={() => {
              playUiEffect('button');
              onToggle();
            }}
            style={({ pressed }) => [styles.cardMain, pressed && styles.pressed]}
            accessibilityRole="button"
            aria-expanded={open}
            accessibilityLabel={en.monPourquoi.templateCardA11y(
              template.title,
              domain?.name ?? '',
              template.steps.length,
              open,
            )}
          >
            <QuestIcon
              icon={icon}
              color={color}
              phase="idle"
              flat
              colorMode="parts"
              renderGlyph={(_glyph, size) => (
                <QuestIconGlyph icon={icon} base="#FFFFFF" light={color} effect="none" size={size} />
              )}
            />
            <View style={styles.cardCopy}>
              <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
                {template.title}
              </Text>
              <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={open ? undefined : 1}>
                {template.summary}
              </Text>
              <Text style={[styles.meta, { color }]}>
                {used
                  ? `${en.monPourquoi.templateSteps(template.steps.length)} · ${en.monPourquoi.templateInUse}`
                  : en.monPourquoi.templateSteps(template.steps.length)}
              </Text>
            </View>
            <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={22} color={colors.textMuted} />
          </Pressable>
          {open ? (
            <View style={styles.preview}>
              {template.steps.map((step, index) => (
                <View key={step.title} style={styles.stepRow}>
                  <MaterialCommunityIcons name={step.icon as IconName} size={18} color={color} />
                  <View style={styles.stepCopy}>
                    <Text style={[styles.stepTitle, { color: colors.text }]}>{`${index + 1}. ${step.title}`}</Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>{step.detail}</Text>
                  </View>
                </View>
              ))}
              {error ? <Text style={field.error}>{error}</Text> : null}
              <Button label={en.monPourquoi.useTemplate} icon="plus" loading={busy} disabled={busy} onPress={onUse} />
            </View>
          ) : null}
        </View>
      </QuestCardGlow>
    </View>
  );
}

/** Ready-made skill trees, filtered by category. Using one opens the new objective's roadmap. */
export function SkillTemplateGallery() {
  const router = useRouter();
  const db = useDb();
  const { colors } = useTheme();
  const query = useQuery(['why'], listWhyDomains);
  const domains = query.data ?? [];
  const [filter, setFilter] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const templates = SKILL_TREE_TEMPLATES.filter((template) => filter === 'all' || template.domainId === filter);

  const use = async (template: SkillTreeTemplate) => {
    if (busyId) return;
    setBusyId(template.id);
    setError(null);
    try {
      const id = await applySkillTreeTemplate(db, systemClock, newId, template);
      router.replace({
        pathname: '/mon-pourquoi/objective/[id]',
        params: { id },
      } as Href);
    } catch (caught) {
      setError(whyFailure(caught));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <FeatureScreenHeader title={en.monPourquoi.templatesTitle} showBack />
      <SettingsSection title={en.monPourquoi.templates}>
        <Text style={[styles.meta, { color: colors.textMuted }]}>{en.monPourquoi.templatesIntro}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={en.monPourquoi.filtersA11y}>
          <HorizontalChipScroller>
            <Chip label={en.monPourquoi.allDomains} selected={filter === 'all'} onPress={() => setFilter('all')} />
            {SKILL_TEMPLATE_DOMAINS.map((domain) => (
              <Chip
                key={domain.id}
                label={domain.name}
                selected={filter === domain.id}
                onPress={() => setFilter(domain.id)}
              />
            ))}
          </HorizontalChipScroller>
        </View>
        <View>
          {templates.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              open={openId === template.id}
              used={inUse(template, domains)}
              busy={busyId === template.id}
              error={openId === template.id ? error : null}
              onToggle={() => {
                setError(null);
                setOpenId((current) => (current === template.id ? null : template.id));
              }}
              onUse={() => void use(template)}
            />
          ))}
        </View>
      </SettingsSection>
    </>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    paddingHorizontal: questCard.shared.glowPad,
    paddingVertical: questCard.shared.glowPad,
    overflow: 'hidden',
  },
  cardBody: {
    flex: 1,
    paddingLeft: questCard.shared.padLeft,
    paddingRight: questCard.shared.padRight,
    paddingVertical: questCard.shared.padY,
    gap: space.sm,
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: questCard.shared.gap,
    minWidth: 0,
  },
  cardCopy: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: {
    fontFamily: questCard.shared.titleFamily,
    fontSize: questCard.shared.titleSize,
    lineHeight: questCard.shared.titleLine,
    fontWeight: questCard.shared.titleWeight,
  },
  preview: { gap: space.sm, paddingTop: space.xs },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  stepCopy: { flex: 1, minWidth: 0 },
  stepTitle: { ...type.label },
  meta: { ...type.caption },
  pressed: { opacity: questCard.shared.pressOpacity },
});
