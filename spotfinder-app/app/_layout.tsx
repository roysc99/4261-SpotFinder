import {
  Caveat_700Bold,
} from "@expo-google-fonts/caveat";
import {
  Fraunces_400Regular,
  Fraunces_400Regular_Italic,
  Fraunces_700Bold,
} from "@expo-google-fonts/fraunces";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import "react-native-reanimated";

import { useColorScheme } from "@/components/useColorScheme";
import BusynessPromptOverlay from "@/components/BusynessPromptOverlay";
import Colors from "@/constants/Colors";
import { fonts } from "@/constants/theme";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from "expo-router";

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: "(tabs)",
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
    Fraunces_400Regular,
    Fraunces_400Regular_Italic,
    Fraunces_700Bold,
    Caveat_700Bold,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <AuthProvider>
      <RootLayoutNav />
    </AuthProvider>
  );
}

function RootLayoutNav() {
  const { user, profile, profileError, loading } = useAuth();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const c = isDark ? Colors.dark : Colors.light;
  const base = isDark ? DarkTheme : DefaultTheme;

  const theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: c.tint,
      background: c.background,
      card: c.background,
      text: c.text,
      border: c.border,
    },
  };

  if (loading || (user && !profile && !profileError)) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={c.tint} accessibilityLabel="Loading your account" />
      </View>
    );
  }

  return (
    <ThemeProvider value={theme}>
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: c.background },
            headerTintColor: c.tint,
            headerTitleStyle: { fontFamily: fonts.serif, color: c.text },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: c.background },
          }}
        >
          <Stack.Protected guard={!user}>
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Protected guard={!!user}>
            <Stack.Screen name="account" options={{ title: profile?.username ? 'Edit profile' : 'Choose a username', headerBackTitle: 'Profile' }} />
            <Stack.Protected guard={!!profile?.username}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="place/[id]"
              options={{
                title: "Place details",
                headerBackTitle: "Return",
                headerBackButtonMenuEnabled: false,
              }}
            />
            <Stack.Screen name="review/[id]" options={{ title: "Leave a review", headerBackTitle: "Place" }} />
            <Stack.Screen name="modal" options={{ presentation: "modal" }} />
            <Stack.Screen name="friends" options={{ title: "Friends" }} />
            <Stack.Screen name="manage-friends" options={{ title: "Friends", headerBackTitle: "Profile" }} />
            </Stack.Protected>
          </Stack.Protected>
        </Stack>
        {user && profile?.username && <BusynessPromptOverlay key={user.uid} />}
      </View>
    </ThemeProvider>
  );
}
