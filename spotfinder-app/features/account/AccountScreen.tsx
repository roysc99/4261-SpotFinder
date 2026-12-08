import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { AccountButton, AccountField } from '@/components/AccountControls';
import { Text } from '@/components/Themed';
import { fonts, useTheme } from '@/constants/theme';
import { accountError } from '@/lib/errors';
import { useAuth } from '@/features/auth/AuthContext';
import { saveProfile } from '@/features/account/api';

export default function AccountScreen() {
  const { profile, profileError, refreshProfile } = useAuth();
  const c = useTheme();
  if (!profile) {
    return (
      <ScrollView contentContainerStyle={s.container}>
        <Text style={{ color: c.muted }}>
          {profileError || "Loading your profile…"}
        </Text>
        <AccountButton
          title="Load profile"
          outline
          onPress={() => void refreshProfile()}
        />
      </ScrollView>
    );
  }
  return <EditProfileForm />;
}

function EditProfileForm() {
  const {
    user,
    profile,
    profileError,
    usernameSetup,
    refreshProfile,
    signOut,
  } = useAuth();
  const router = useRouter();
  const c = useTheme();
  const [isSetup] = useState(!profile?.username);
  const [name, setName] = useState(
    usernameSetup?.displayName ||
      profile?.displayName ||
      user?.displayName ||
      "",
  );
  const [username, setUsername] = useState(
    profile?.username || usernameSetup?.username || "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    usernameSetup?.error ?? null,
  );
  const [saved, setSaved] = useState(false);

  const save = async () => {
    if (!name.trim()) return setError("Enter your name.");
    if (
      !/^[a-z0-9_]{3,20}$/.test(username.trim().toLowerCase().replace(/^@/, ""))
    )
      return setError(
        "Username must be 3–20 characters using letters, numbers, or underscores.",
      );
    setBusy(true);
    setError(null);
    try {
      await saveProfile(name.trim(), username.trim());
      await refreshProfile();
      if (isSetup) setSaved(true);
      else router.back();
    } catch (err) {
      setError(accountError(err));
    } finally {
      setBusy(false);
    }
  };

  if (saved && profile?.username) return <Redirect href="/(tabs)" />;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={s.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[s.heading, { color: c.text }]}>
          {isSetup ? "Choose a username" : "A little about you"}
        </Text>
        <Text style={{ color: c.muted, lineHeight: 21 }}>
          Your name appears on reviews. Friends can find you by your username.
        </Text>
        <AccountField
          label="Your name"
          value={name}
          onChangeText={setName}
          maxLength={60}
          autoComplete="name"
          editable={!busy}
        />
        <AccountField
          label="Username"
          value={username}
          onChangeText={setUsername}
          maxLength={21}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          editable={!busy}
          placeholder="your_username"
        />
        <Text style={{ color: c.muted, fontSize: 12 }}>
          3–20 letters, numbers, or underscores.
        </Text>
        <AccountField
          label="Email"
          value={user?.email || ""}
          editable={false}
        />
        {(error || profileError) && (
          <Text accessibilityRole="alert" style={{ color: c.danger }}>
            {error || profileError}
          </Text>
        )}
        <AccountButton
          title={isSetup ? "Save and continue" : "Save changes"}
          busy={busy}
          onPress={() => void save()}
        />
        {isSetup && (
          <AccountButton
            title="Sign out"
            outline
            disabled={busy}
            onPress={() => {
              void signOut().catch((err) => setError(accountError(err)));
            }}
          />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { padding: 24, gap: 18, paddingBottom: 48 },
  heading: { fontFamily: fonts.serif, fontSize: 28 },
});
