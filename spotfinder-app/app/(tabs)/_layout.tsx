import { SymbolView } from 'expo-symbols';
import { Link, Tabs } from 'expo-router';
import { Pressable } from 'react-native';
import type { ComponentProps } from 'react';

import { useColorScheme } from '@/components/useColorScheme';
import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { fonts, useTheme } from '@/constants/theme';

function tabIcon(ios: string, material: string) {
  return function TabIcon({ color }: { color: ComponentProps<typeof SymbolView>['tintColor'] }) {
    return (
      <SymbolView
        name={{ ios: ios as any, android: material as any, web: material as any }}
        tintColor={color}
        size={26}
      />
    );
  };
}

export default function TabLayout() {
  useColorScheme(); // re-render on theme change
  const c = useTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.tint,
        tabBarInactiveTintColor: c.tabIconDefault,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border },
        tabBarLabelStyle: { fontFamily: fonts.serif, fontSize: 11, },
        headerStyle: { backgroundColor: c.background },
        headerTitleStyle: { fontFamily: fonts.serif, fontSize: 20, color: c.text },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: c.background },
        // Disable the static render of the header on web
        // to prevent a hydration error in React Navigation v6.
        headerShown: useClientOnlyValue(false, true),
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: tabIcon('house', 'home'),
          headerRight: () => (
            <Link href="/modal" asChild>
              <Pressable style={{ marginRight: 15 }}>
                {({ pressed }) => (
                  <SymbolView
                    name={{ ios: 'info.circle', android: 'info', web: 'info' }}
                    size={24}
                    tintColor={c.tint}
                    style={{ opacity: pressed ? 0.5 : 1 }}
                  />
                )}
              </Pressable>
            </Link>
          ),
        }}
      />
      <Tabs.Screen name="map" options={{ title: 'Map', tabBarIcon: tabIcon('map', 'map') }} />
      <Tabs.Screen name="reviews" options={{ title: 'Reviews', tabBarIcon: tabIcon('star', 'star') }} />
      <Tabs.Screen
        name="bookmarks"
        options={{ title: 'Bookmarks', tabBarIcon: tabIcon('bookmark', 'bookmark') }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('person', 'person') }} />
      <Tabs.Screen name="friends" options={{ href: null }} />
    </Tabs>
  );
}
