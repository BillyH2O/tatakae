import { type Href, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useDatabaseMode } from '../../hooks/useDatabaseMode';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { en } from '../../i18n/en';
import { useHomeShellSettings } from '../home/useHomeShellSettings';
import { BrandLogo } from '../components/BrandLogo';
import { AmbienceThumbnail } from '../components/AmbiencePicker';
import { FeatureScreenHeader } from '../components/FeatureScreenHeader';
import { ListGroup, ListRow, ListToggleRow } from '../components/ListRow';
import { SettingsSection } from '../components/SettingsSection';
import { ThemeThumbnail } from '../components/ThemeThumbnail';
import { useDefaultAmbience } from '../audio/useDefaultAmbience';
import { statusLabel } from '../blocker/blockerText';
import { useBlockerOverview } from '../blocker/useBlockerOverview';
import { useTheme } from '../theme/ThemeProvider';
import { space, type } from '../theme/tokens';
import { SettingsProfileSection } from './SettingsProfileSection';
import { AmbienceVolumeSlider } from './AmbienceVolumeSlider';
import { EffectsVolumeSlider } from './EffectsVolumeSlider';
import { useTutorial } from '../tour/useTutorial';
import { openLegalDoc } from '../../services/legalLinks';
import { analyticsAvailable, getAnalyticsConsent, setAnalyticsConsent } from '../../services/analytics';
import { systemClock } from '../../services/clock';
import { useDb } from '../../hooks/useDb';

export function SettingsHome({ showBack = false }: { showBack?: boolean }) {
  const router = useRouter();
  const { colors, themeId } = useTheme();
  const shell = useHomeShellSettings();
  const defaultAmbience = useDefaultAmbience();
  const blocker = useBlockerOverview().data;
  const push = (href: string) => () => router.push(href as Href);
  const tutorial = useTutorial();
  const db = useDb();
  const [analyticsOn, setAnalyticsOn] = useState(false);
  useEffect(() => {
    let alive = true;
    void getAnalyticsConsent(db).then(
      (consent) => {
        if (alive) setAnalyticsOn(consent === 'granted');
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [db]);
  const admin = useIsAdmin() === true;
  const { isDemo } = useDatabaseMode();

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <FeatureScreenHeader title={en.settings.title} showBack={showBack} />

      <View style={styles.sections}>
        <SettingsSection title={en.settings.profileSection}>
          <SettingsProfileSection />
        </SettingsSection>

        <SettingsSection title={en.settings.appearanceSection}>
          <ListGroup>
            <ListRow
              label={en.settings.theme}
              icon="palette"
              value={en.profile.themes[themeId]}
              trailing={<ThemeThumbnail themeId={themeId} />}
              onPress={push('/settings/theme')}
            />
          </ListGroup>
        </SettingsSection>

        <SettingsSection title={en.settings.audioSection}>
          <ListGroup>
            {defaultAmbience.ready ? (
              <ListRow
                label={en.settings.ambientMusic}
                icon="music-circle-outline"
                value={en.ambiences[defaultAmbience.ambienceId]}
                trailing={<AmbienceThumbnail ambienceId={defaultAmbience.ambienceId} />}
                onPress={push('/settings/ambience')}
              />
            ) : null}
            {shell.ready ? (
              <ListToggleRow
                label={en.settings.homeSounds}
                icon="music-note-outline"
                value={shell.soundOn}
                onValueChange={(next) => {
                  if (next !== shell.soundOn) shell.toggleSound();
                }}
                separated={defaultAmbience.ready}
              >
                <AmbienceVolumeSlider soundOn={shell.soundOn} />
              </ListToggleRow>
            ) : null}
            {defaultAmbience.ready ? (
              <ListToggleRow
                label={en.settings.effectsSounds}
                icon="gesture-tap"
                value={defaultAmbience.effectsOn}
                onValueChange={defaultAmbience.setEffectsOn}
                separated
              >
                <EffectsVolumeSlider />
              </ListToggleRow>
            ) : null}
          </ListGroup>
        </SettingsSection>

        <SettingsSection title={en.settings.notificationsSection}>
          <ListGroup>
            <ListRow
              label={en.settings.sessionReminders}
              icon="timer-outline"
              onPress={push('/settings/notifications')}
            />
            <ListRow
              label={en.settings.habitReminders}
              icon="bell-outline"
              separated
              onPress={push('/settings/notifications')}
            />
          </ListGroup>
        </SettingsSection>

        <SettingsSection title={en.settings.focusSection}>
          <ListGroup>
            <ListRow label={en.settings.timer} icon="timer-sand" onPress={push('/settings/timer')} />
            <ListRow label={en.settings.goals} icon="target" separated onPress={push('/settings/goals')} />
            <ListRow
              label={en.settings.categories}
              icon="shape-outline"
              separated
              onPress={push('/settings/categories')}
            />
            <ListRow
              label={en.settings.skillCategories}
              icon="sitemap-outline"
              separated
              onPress={push('/settings/skill-categories')}
            />
            <ListRow
              label={en.blocker.settingsRow}
              icon="shield-lock-outline"
              value={blocker ? statusLabel(blocker.status) : undefined}
              separated
              onPress={push('/settings/blocker')}
            />
          </ListGroup>
        </SettingsSection>

        <SettingsSection title={en.settings.dataSection}>
          <ListGroup>
            <ListRow label={en.cloud.title} icon="cloud-sync-outline" onPress={push('/settings/account')} />
            <ListRow
              label={en.tour.replay}
              icon="map-marker-path"
              separated
              onPress={() => {
                tutorial.replay();
                router.navigate('/');
              }}
            />
            <ListRow
              label={en.support.settingsRow}
              icon="lifebuoy"
              separated
              onPress={push('/support')}
            />
          </ListGroup>
        </SettingsSection>

        <SettingsSection title={en.legal.section}>
          <ListGroup>
            <ListRow label={en.legal.privacy} icon="shield-lock-outline" onPress={() => void openLegalDoc('privacy')} />
            <ListRow
              label={en.legal.terms}
              icon="file-document-outline"
              separated
              onPress={() => void openLegalDoc('terms')}
            />
            {analyticsAvailable() ? (
              <ListToggleRow
                label={en.analytics.settingsRow}
                icon="chart-line"
                value={analyticsOn}
                onValueChange={(next) => {
                  setAnalyticsOn(next);
                  void setAnalyticsConsent(db, systemClock, next).catch(() => undefined);
                }}
                separated
                accessibilityHint={en.analytics.settingsHint}
              />
            ) : null}
          </ListGroup>
        </SettingsSection>

        {isDemo && !admin ? (
          // Demo mode blocks sign-in, so nobody could become admin to find the exit: always show it.
          <SettingsSection title={en.settings.adminSection}>
            <ListGroup>
              <ListRow label={en.settings.data} icon="database-outline" onPress={push('/settings/data')} />
            </ListGroup>
          </SettingsSection>
        ) : null}

        {admin ? (
          <SettingsSection title={en.settings.adminSection}>
            <ListGroup>
              <ListRow label={en.settings.data} icon="database-outline" onPress={push('/settings/data')} />
              <ListRow label={en.settings.playground} icon="palette-swatch-outline" separated onPress={push('/playground')} />
              <ListRow
                label={en.eventQuestAdmin.settingsRow}
                icon="bullhorn-outline"
                separated
                onPress={push('/admin/event-quests')}
              />
              <ListRow
                label={en.campaignAdmin.settingsRow}
                icon="calendar-star"
                separated
                onPress={push('/admin/campaigns')}
              />
              <ListRow
                label={en.leaderboardAdmin.settingsRow}
                icon="flag-outline"
                separated
                onPress={push('/admin/leaderboard-reports')}
              />
            </ListGroup>
          </SettingsSection>
        ) : null}
      </View>

      <View style={styles.brand}>
        <BrandLogo size={72} />
        <Text style={[type.caption, { color: colors.textFaint }]}>{en.app.name.toUpperCase()}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.xl },
  brand: { alignItems: 'center', gap: space.xs, marginTop: space.xl },
  sections: { gap: space.lg, marginTop: space.sm },
});
