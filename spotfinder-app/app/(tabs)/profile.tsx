import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import Avatar from "@/components/Avatar";
import { AccountButton } from "@/components/AccountControls";
import { Text, View } from "@/components/Themed";
import {
  cardShadow,
  fonts,
  radius,
  useTheme,
  type Palette,
} from "@/constants/theme";
import { accountError, useAuth } from "@/contexts/AuthContext";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, profileError, refreshProfile, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  useFocusEffect(
    useCallback(() => {
      void refreshProfile();
    }, [refreshProfile]),
  );

  const handleSignOut = async () => {
    setBusy(true);
    setError(null);
    try {
      await signOut();
    } catch (err) {
      setError(accountError(err));
    } finally {
      setBusy(false);
    }
  };
  const stats = [
    { value: profile?.stats.reviews, label: "Reviews" },
    { value: profile?.stats.bookmarks, label: "Saved spots" },
  ];

  return (
    <ScrollView
      contentContainerStyle={s.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={s.header}>
        <Avatar
          name={profile?.displayName || user?.displayName || "Member"}
          size={96}
        />
        <Text style={s.name}>
          {profile?.displayName || user?.displayName || "Your profile"}
        </Text>
        {!!profile?.username && (
          <Text style={s.username}>@{profile.username}</Text>
        )}
        {!!profile?.bio && <Text style={s.bio}>{profile.bio}</Text>}
      </View>
      {profileError && (
        <View style={s.notice}>
          <Text accessibilityRole="alert" style={s.error}>
            {profileError}
          </Text>
          <AccountButton
            title="Retry loading profile"
            outline
            onPress={() => void refreshProfile()}
          />
        </View>
      )}
      <View style={s.statsRow}>
        {stats.map(({ value, label }) => (
          <View key={label} style={s.stat}>
            <Text style={s.statValue}>{value ?? "—"}</Text>
            <Text style={s.statLabel}>{label}</Text>
          </View>
        ))}
      </View>
      <View style={s.menu}>
        {[
          { label: "Edit profile", icon: "✎", route: "/account" as const },
          { label: "My reviews", icon: "☆", route: "/(tabs)/reviews" as const },
          {
            label: "Saved places",
            icon: "⌑",
            route: "/(tabs)/bookmarks" as const,
          },
          { label: "Friends", icon: "♡", route: "/manage-friends" as const },
        ].map((item, index) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            onPress={() => router.push(item.route)}
            style={({ pressed }) => [
              s.menuItem,
              index === 3 && { borderBottomWidth: 0 },
              pressed && { backgroundColor: c.chip },
            ]}
          >
            <Text style={s.icon}>{item.icon}</Text>
            <Text style={s.menuLabel}>{item.label}</Text>
            <Text style={s.chevron}>›</Text>
          </Pressable>
        ))}
      </View>
      {error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      <AccountButton
        title="Sign out"
        outline
        busy={busy}
        onPress={() => void handleSignOut()}
      />
    </ScrollView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    container: { padding: 20, gap: 20, paddingBottom: 40 },
    header: {
      alignItems: "center",
      marginTop: 12,
      gap: 6,
      backgroundColor: "transparent",
    },
    name: {
      fontFamily: fonts.serif,
      fontSize: 26,
      marginTop: 10,
      textAlign: "center",
    },
    username: { fontSize: 14, color: c.tint, fontWeight: "600" },
    bio: {
      fontFamily: fonts.serifRegular,
      fontSize: 16,
      lineHeight: 23,
      textAlign: "center",
      marginTop: 6,
    },
    member: {
      fontFamily: fonts.hand,
      fontSize: 23,
      color: c.forest,
      marginTop: 8,
    },
    statsRow: {
      flexDirection: "row",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      paddingVertical: 18,
      ...cardShadow,
    },
    stat: {
      flex: 1,
      alignItems: "center",
      backgroundColor: "transparent",
      gap: 4,
    },
    statValue: { fontFamily: fonts.serif, fontSize: 28, color: c.tint },
    statLabel: {
      fontSize: 11,
      textTransform: "uppercase",
      letterSpacing: 0.5,
      color: c.muted,
    },
    menu: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      overflow: "hidden",
    },
    menuItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      gap: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    icon: { color: c.tint, fontSize: 26, width: 32, textAlign: "center" },
    menuLabel: { flex: 1, fontFamily: fonts.serifRegular, fontSize: 17 },
    chevron: { fontSize: 24, color: c.muted },
    notice: { gap: 12, backgroundColor: "transparent" },
    error: { color: c.danger, fontSize: 14, lineHeight: 21 },
  });
