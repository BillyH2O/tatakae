import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { monthlyEquivalentCents, savingsPercent, type PremiumPlan, type PremiumPlanId } from '../../domain/premium';
import { en } from '../../i18n/en';
import { isStoreOpen, premiumPlans } from '../../services/purchaseService';
import { playUiEffect } from '../audio/playUiEffect';
import { Avatar } from '../components/Avatar';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { LegalLinks } from '../components/LegalLinks';
import { Panel } from '../components/Panel';
import { ProfileAvatarFrame } from '../components/ProfileAvatarFrame';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

const t = en.onboarding.pass;

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en', { style: 'currency', currency: PRODUCT.premium.currency }).format(cents / 100);
}

interface Props {
  heroName: string;
  avatarUri: string | null;
  busy: boolean;
  onPurchase: (planId: PremiumPlanId) => void;
  onRestore: () => void;
  onSkip: () => void;
}

/**
 * Onboarding offer: the hero card, what the pass unlocks, Free vs Legend, then the plans.
 * While the store is closed it only announces the pass: no prices, no trial, no locks, no buy button.
 */
export function LegendPassOffer({ heroName, avatarUri, busy, onPurchase, onRestore, onSkip }: Props) {
  const { colors, palette } = useTheme();
  const plans = premiumPlans();
  const [selected, setSelected] = useState<PremiumPlanId>(PRODUCT.premium.highlightedPlanId);
  const monthly = plans.find((plan) => plan.id === 'monthly');
  const current = plans.find((plan) => plan.id === selected);
  const gold = colors.crystal;

  if (!isStoreOpen()) {
    return (
      <View style={styles.closed}>
        <Text style={[styles.closedTitle, { color: colors.text }]} accessibilityRole="header">
          {t.title}
        </Text>
        <Text style={[styles.closedBody, { color: colors.text }]}>{t.closedBody}</Text>
        <Text style={[styles.closedPerks, { color: colors.textMuted }]}>
          {`${t.closedPerksTitle}: ${t.perks.map((perk) => perk.title.toLowerCase()).join(', ')}.`}
        </Text>
      </View>
    );
  }

  const cta = current && current.trialDays > 0 ? t.ctaTrial(current.trialDays) : t.cta;

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: gold }]}>{t.kicker.toUpperCase()}</Text>
        <Text style={[styles.title, { color: colors.text, textShadowColor: withAlpha(gold, 0.7) }]} accessibilityRole="header">
          {t.title}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t.subtitle(heroName)}</Text>
      </View>

      <LinearGradient
        colors={[withAlpha(palette.secondary, 0.28), withAlpha(colors.nightRaised, 0.92)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.heroCard, { borderColor: withAlpha(gold, 0.6) }]}
      >
        <ProfileAvatarFrame size={64} accent={gold}>
          <Avatar uri={avatarUri} size={64} />
        </ProfileAvatarFrame>
        <View style={styles.heroCopy}>
          <Text style={[styles.heroName, { color: colors.text }]} numberOfLines={1}>
            {heroName}
          </Text>
          <Text style={[styles.heroLevel, { color: colors.textMuted }]}>{t.heroLevel}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: withAlpha(gold, 0.18), borderColor: gold }]}>
          <MaterialCommunityIcons name="crown" size={14} color={gold} />
          <Text style={[styles.badgeText, { color: gold }]}>{t.passLabel.toUpperCase()}</Text>
        </View>
      </LinearGradient>

      <Panel style={styles.panel}>
        <Text style={[styles.section, { color: colors.text }]}>{t.perksTitle}</Text>
        {t.perks.map((perk) => (
          <View key={perk.title} style={styles.perk}>
            <View style={[styles.perkIcon, { backgroundColor: withAlpha(palette.secondary, 0.16), borderColor: withAlpha(palette.secondary, 0.5) }]}>
              <MaterialCommunityIcons name={perk.icon as IconName} size={20} color={palette.secondary} />
            </View>
            <View style={styles.perkCopy}>
              <Text style={[styles.perkTitle, { color: colors.text }]}>{perk.title}</Text>
              <Text style={[styles.perkBody, { color: colors.textMuted }]}>{perk.body}</Text>
            </View>
          </View>
        ))}
      </Panel>

      <Panel style={styles.panel}>
        <View style={styles.compareRow}>
          <View style={styles.compareLabel} />
          <Text style={[styles.compareHead, { color: colors.textMuted }]}>{t.freeLabel}</Text>
          <Text style={[styles.compareHead, { color: gold }]}>{t.passLabel}</Text>
        </View>
        {t.compare.map((row) => (
          <View key={row.label} style={[styles.compareRow, { borderTopColor: colors.divider }, styles.compareLine]}>
            <Text style={[styles.compareLabel, { color: colors.text }]}>{row.label}</Text>
            <View style={styles.compareCell}>
              <MaterialCommunityIcons
                name={row.free ? 'check' : 'lock-outline'}
                size={18}
                color={row.free ? colors.textMuted : colors.textFaint}
              />
            </View>
            <View style={styles.compareCell}>
              <MaterialCommunityIcons name="check-decagram" size={18} color={gold} />
            </View>
          </View>
        ))}
      </Panel>

      <View style={styles.plans} accessibilityRole="radiogroup">
        {plans.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            monthly={monthly}
            selected={plan.id === selected}
            highlighted={plan.id === PRODUCT.premium.highlightedPlanId}
            onPress={() => {
              playUiEffect('filterSmall');
              setSelected(plan.id);
            }}
          />
        ))}
      </View>

      <HolographicGameButton
        label={cta}
        onPress={() => onPurchase(selected)}
        loading={busy}
        disabled={busy}
        fullWidth
        tone="active"
        scheme="deep"
        edgeLight
      />
      <Text style={[styles.trust, { color: colors.textMuted }]}>{t.trust}</Text>

      <View style={styles.links}>
        <Pressable onPress={onSkip} disabled={busy} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.link, { color: colors.textMuted }]}>{t.skip}</Text>
        </Pressable>
        <Pressable onPress={onRestore} disabled={busy} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.linkSmall, { color: colors.textFaint }]}>{t.restore}</Text>
        </Pressable>
        {current?.periodMonths != null ? (
          <Text style={[styles.legalNote, { color: colors.textFaint }]}>{en.legal.autoRenew}</Text>
        ) : null}
        <LegalLinks disabled={busy} />
      </View>
    </View>
  );
}

function PlanCard({
  plan,
  monthly,
  selected,
  highlighted,
  onPress,
}: {
  plan: PremiumPlan;
  monthly: PremiumPlan | undefined;
  selected: boolean;
  highlighted: boolean;
  onPress: () => void;
}) {
  const { colors, palette } = useTheme();
  const gold = colors.crystal;
  const perMonth = monthlyEquivalentCents(plan);
  const saving = useMemo(() => (monthly ? savingsPercent(plan, monthly) : null), [plan, monthly]);
  const price = formatPrice(plan.priceCents);
  const detail =
    plan.periodMonths === null
      ? t.oneTime
      : plan.periodMonths === 12
        ? t.perYear(price)
        : t.perMonth(price);
  const headline = plan.periodMonths !== null && plan.periodMonths > 1 && perMonth !== null ? t.perMonth(formatPrice(perMonth)) : price;
  const accent = selected ? palette.secondary : colors.border;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      aria-checked={selected}
      style={[
        styles.plan,
        {
          borderColor: accent,
          borderWidth: selected ? 2 : 1,
          backgroundColor: selected ? withAlpha(palette.secondary, 0.16) : withAlpha(colors.nightRaised, 0.88),
        },
      ]}
    >
      {highlighted ? (
        <View style={[styles.ribbon, { backgroundColor: gold }]}>
          <Text style={[styles.ribbonText, { color: colors.bg }]}>
            {(saving ? `${t.bestValue} · ${t.save(saving)}` : t.bestValue).toUpperCase()}
          </Text>
        </View>
      ) : null}
      <View style={[styles.radio, { borderColor: accent }]}>
        {selected ? <View style={[styles.radioDot, { backgroundColor: palette.secondary }]} /> : null}
      </View>
      <View style={styles.planCopy}>
        <Text style={[styles.planName, { color: colors.text }]}>{t.plans[plan.id]}</Text>
        <Text style={[styles.planDetail, { color: colors.textMuted }]}>
          {plan.trialDays > 0 ? `${t.trial(plan.trialDays)} · ${detail}` : detail}
        </Text>
      </View>
      <Text style={[styles.planPrice, { color: selected ? colors.text : colors.textMuted }]}>{headline}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  header: { alignItems: 'center', gap: space.xs },
  kicker: { fontFamily: font.button, fontSize: 12, letterSpacing: 3 },
  title: {
    fontFamily: font.button,
    fontSize: 34,
    lineHeight: 42,
    letterSpacing: 3,
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 16,
  },
  subtitle: { ...type.body, fontFamily: font.titleMedium, fontSize: 18, lineHeight: 24, textAlign: 'center' },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  heroCopy: { flex: 1, gap: 2 },
  heroName: { ...type.title, fontSize: 22, lineHeight: 26 },
  heroLevel: { ...type.caption },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  badgeText: { fontFamily: font.button, fontSize: 11, letterSpacing: 1.5 },
  panel: { gap: space.md },
  section: { ...type.h2, fontSize: 15 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  perkIcon: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  perkCopy: { flex: 1, gap: 1 },
  perkTitle: { ...type.label, fontSize: 14 },
  perkBody: { ...type.caption },
  compareRow: { flexDirection: 'row', alignItems: 'center' },
  compareLine: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  compareLabel: { ...type.body, flex: 1 },
  compareHead: { width: 64, textAlign: 'center', fontFamily: font.button, fontSize: 11, letterSpacing: 1.5 },
  compareCell: { width: 64, alignItems: 'center' },
  plans: { gap: space.md },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md + 2,
    borderRadius: radius.lg,
    minHeight: 64,
  },
  ribbon: {
    position: 'absolute',
    top: -10,
    right: space.lg,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  ribbonText: { fontFamily: font.button, fontSize: 10, letterSpacing: 1.2 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  planCopy: { flex: 1, gap: 2 },
  planName: { ...type.label, fontSize: 15 },
  planDetail: { ...type.caption },
  planPrice: { ...type.h2, fontSize: 15 },
  trust: { ...type.caption, textAlign: 'center', marginTop: -space.sm },
  closed: { gap: space.lg },
  closedTitle: { fontFamily: font.title, fontSize: 38, lineHeight: 42 },
  closedBody: { fontFamily: font.titleMedium, fontSize: 22, lineHeight: 28 },
  closedPerks: { ...type.body, fontSize: 15 },
  links: { alignItems: 'center', gap: space.md },
  link: { ...type.label, textDecorationLine: 'underline' },
  linkSmall: { ...type.caption },
  legalNote: { ...type.caption, fontSize: 11, lineHeight: 15, textAlign: 'center' },
});
