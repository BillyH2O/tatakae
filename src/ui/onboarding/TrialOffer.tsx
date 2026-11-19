import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRODUCT } from '../../config/product';
import { savingsPercent, subscriptionPlans, type PremiumPlan, type PremiumPlanId } from '../../domain/premium';
import { en } from '../../i18n/en';
import { premiumPlans } from '../../services/purchaseService';
import { playUiEffect } from '../audio/playUiEffect';
import { HolographicGameButton } from '../components/HolographicGameButton';
import { LegalLinks } from '../components/LegalLinks';
import { withAlpha } from '../theme/color';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type } from '../theme/tokens';

const t = en.onboardingV3.offer;
const tp = en.onboarding.pass;

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en', { style: 'currency', currency: PRODUCT.premium.currency }).format(cents / 100);
}

/** The price as it is billed: "€29.99 / year" or "€4.99 / month". */
function billedPrice(plan: PremiumPlan): string {
  const price = formatPrice(plan.priceCents);
  return plan.periodMonths === 12 ? tp.perYear(price) : tp.perMonth(price);
}

interface Props {
  heroName: string;
  busy: boolean;
  /** Said under the button when the store could not take the purchase. */
  error: string | null;
  onPurchase: (planId: PremiumPlanId) => void;
  onRestore: () => void;
  onSkip: () => void;
}

/**
 * The trial offer of the hero run, on one screen: what is unlocked today and when the plan starts,
 * the two subscriptions, one button, and the way out. Only shown once the store is open
 * (`isStoreOpen`); the price billed is always written next to the button.
 */
export function TrialOffer({ heroName, busy, error, onPurchase, onRestore, onSkip }: Props) {
  const { colors, palette } = useTheme();
  const plans = subscriptionPlans(premiumPlans());
  const monthly = plans.find((plan) => plan.id === 'monthly');
  const [selected, setSelected] = useState<PremiumPlanId>(
    plans.some((plan) => plan.id === PRODUCT.premium.highlightedPlanId) ? PRODUCT.premium.highlightedPlanId : (plans[0]?.id ?? 'yearly'),
  );
  const current = plans.find((plan) => plan.id === selected);
  const gold = colors.crystal;
  if (!current) return null;
  const trial = current.trialDays > 0;
  const billed = billedPrice(current);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={[styles.kicker, { color: gold }]}>{tp.title.toUpperCase()}</Text>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {t.title(heroName)}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>{trial ? t.subtitleTrial(current.trialDays) : t.subtitle}</Text>
      </View>

      <View style={styles.timeline}>
        <TimelineRow icon="lock-open-variant-outline" title={t.today.title} body={t.today.body} last={!trial} lit />
        {trial ? <TimelineRow icon="star-four-points-outline" title={t.end.title(current.trialDays)} body={t.end.body(billed)} last /> : null}
      </View>

      <View style={styles.plans} accessibilityRole="radiogroup">
        {plans.map((plan) => {
          const picked = plan.id === selected;
          const saving = monthly ? savingsPercent(plan, monthly) : null;
          const accent = picked ? palette.secondary : colors.border;
          return (
            <Pressable
              key={plan.id}
              onPress={() => {
                playUiEffect('filterSmall');
                setSelected(plan.id);
              }}
              accessibilityRole="radio"
              aria-checked={picked}
              style={[
                styles.plan,
                {
                  borderColor: accent,
                  borderWidth: picked ? 2 : 1,
                  backgroundColor: picked ? withAlpha(palette.secondary, 0.16) : withAlpha(colors.nightRaised, 0.88),
                },
              ]}
            >
              {saving ? (
                <View style={[styles.ribbon, { backgroundColor: gold }]}>
                  <Text style={[styles.ribbonText, { color: colors.bg }]}>{tp.save(saving).toUpperCase()}</Text>
                </View>
              ) : null}
              <View style={styles.planCopy}>
                <Text style={[styles.planName, { color: colors.text }]}>{tp.plans[plan.id]}</Text>
                {plan.trialDays > 0 ? <Text style={[styles.planDetail, { color: palette.secondary }]}>{tp.trial(plan.trialDays)}</Text> : null}
              </View>
              <Text style={[styles.planPrice, { color: picked ? colors.text : colors.textMuted }]}>{billedPrice(plan)}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.action}>
        <HolographicGameButton
          label={trial ? tp.ctaTrial(current.trialDays) : tp.cta}
          onPress={() => onPurchase(selected)}
          loading={busy}
          disabled={busy}
          fullWidth
          tone="active"
          scheme="deep"
          edgeLight
        />
        <Text style={[styles.trust, { color: colors.text }]}>{trial ? `${t.noPayment} · ${t.then(billed)}` : t.billedToday(billed)}</Text>
        {error ? <Text style={[styles.trust, { color: colors.danger }]}>{error}</Text> : null}
      </View>

      <View style={styles.links}>
        <Pressable onPress={onSkip} disabled={busy} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.link, { color: colors.textMuted }]}>{tp.skip}</Text>
        </Pressable>
        <Pressable onPress={onRestore} disabled={busy} hitSlop={8} accessibilityRole="button">
          <Text style={[styles.linkSmall, { color: colors.textFaint }]}>{tp.restore}</Text>
        </Pressable>
        <Text style={[styles.legalNote, { color: colors.textFaint }]}>{en.legal.autoRenew}</Text>
        <LegalLinks disabled={busy} />
      </View>
    </View>
  );
}

/** One step of the trial: a round glyph on the line, the day in bold, what happens then. */
function TimelineRow({ icon, title, body, last, lit }: { icon: IconName; title: string; body: string; last: boolean; lit?: boolean }) {
  const { colors, palette } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.rail}>
        <View
          style={[
            styles.dot,
            lit
              ? { backgroundColor: palette.secondary, borderColor: palette.secondary }
              : { backgroundColor: withAlpha(colors.night, 0.8), borderColor: withAlpha(colors.text, 0.3) },
          ]}
        >
          <MaterialCommunityIcons name={icon} size={18} color={lit ? colors.bg : colors.text} />
        </View>
        {last ? null : <View style={[styles.line, { backgroundColor: withAlpha(colors.text, 0.25) }]} />}
      </View>
      <View style={styles.rowCopy}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.rowBody, { color: colors.textMuted }]}>{body}</Text>
      </View>
    </View>
  );
}

const DOT = 36;

const styles = StyleSheet.create({
  root: { gap: space.lg },
  header: { alignItems: 'center', gap: space.xs },
  kicker: { fontFamily: font.button, fontSize: 12, letterSpacing: 3 },
  title: { fontFamily: font.title, fontSize: 32, lineHeight: 36, textAlign: 'center' },
  subtitle: { fontFamily: font.titleMedium, fontSize: 18, lineHeight: 24, textAlign: 'center' },
  timeline: { paddingHorizontal: space.sm },
  row: { flexDirection: 'row', gap: space.md },
  rail: { alignItems: 'center', width: DOT },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, width: 2, minHeight: space.md },
  rowCopy: { flex: 1, gap: 2, paddingBottom: space.md },
  rowTitle: { fontFamily: font.titleMedium, fontSize: 19, lineHeight: 24 },
  rowBody: { ...type.body, fontSize: 15, lineHeight: 20 },
  plans: { gap: space.md },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    minHeight: 60,
  },
  ribbon: { position: 'absolute', top: -10, right: space.lg, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.sm },
  ribbonText: { fontFamily: font.button, fontSize: 10, letterSpacing: 1.2 },
  planCopy: { flex: 1, gap: 2 },
  planName: { ...type.label, fontSize: 16 },
  planDetail: { ...type.caption },
  planPrice: { ...type.h2, fontSize: 15 },
  action: { gap: space.sm },
  trust: { ...type.caption, textAlign: 'center' },
  links: { alignItems: 'center', gap: space.md },
  link: { ...type.label, textDecorationLine: 'underline' },
  linkSmall: { ...type.caption },
  legalNote: { ...type.caption, fontSize: 11, lineHeight: 15, textAlign: 'center' },
});
