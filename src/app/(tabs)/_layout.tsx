import { Tabs } from 'expo-router';

import { en } from '../../i18n/en';
import { ScreenActivity } from '../../ui/components/ScreenActivity';

/** The bar itself is drawn once in the root layout, so pushed screens keep it too. */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={() => null}
      // Background tabs stay mounted: pause their queries and clocks until they are shown again.
      screenLayout={({ children }) => <ScreenActivity>{children}</ScreenActivity>}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
    >
      <Tabs.Screen name="index" options={{ title: en.tabs.home }} />
      <Tabs.Screen name="stats" options={{ title: en.tabs.stats }} />
      <Tabs.Screen name="training" options={{ title: en.tabs.training }} />
      <Tabs.Screen name="quests" options={{ title: en.tabs.quests }} />
      <Tabs.Screen name="leaderboard" options={{ title: en.tabs.leaderboard }} />
      <Tabs.Screen name="profile" options={{ title: en.settings.title }} />
    </Tabs>
  );
}
