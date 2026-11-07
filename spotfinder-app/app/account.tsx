import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { AccountButton, AccountField } from '@/components/AccountControls';
import { Text } from '@/components/Themed';
import { fonts, useTheme } from '@/constants/theme';
import { accountError, useAuth } from '@/contexts/AuthContext';
import { saveProfile } from '@/lib/accountApi';

export default function EditProfileScreen() {
  const { profile, profileError, refreshProfile } = useAuth();
  const c = useTheme();
  if (!profile) {
    return <ScrollView contentContainerStyle={s.container}>
      <Text style={{ color: c.muted }}>{profileError || 'Loading your profile…'}</Text>
      <AccountButton title="Load profile" outline onPress={() => void refreshProfile()} />
    </ScrollView>;
  }
  return <EditProfileForm />;
}

function EditProfileForm() {
  const { user, profile, refreshProfile } = useAuth();
  const router = useRouter();
  const c = useTheme();
  const [name, setName] = useState(profile?.displayName || user?.displayName || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!name.trim()) return setError('Enter your name.');
    setBusy(true); setError(null);
    try {
      await saveProfile(name.trim(), bio.trim());
      await refreshProfile();
      router.back();
    } catch (err) { setError(accountError(err)); }
    finally { setBusy(false); }
  };

  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <Text style={[s.heading, { color: c.text }]}>A little about you</Text>
      <Text style={{ color: c.muted, lineHeight: 21 }}>Your name appears alongside your reviews.</Text>
      <AccountField label="Name" value={name} onChangeText={setName} maxLength={60} autoComplete="name" editable={!busy} />
      <AccountField label="Bio" value={bio} onChangeText={setBio} maxLength={280} multiline textAlignVertical="top" style={{ minHeight: 120 }} editable={!busy} placeholder="Favorite study spot, go-to coffee order…" />
      <Text style={{ color: c.muted, fontSize: 12 }}>{bio.length}/280</Text>
      <AccountField label="Email" value={user?.email || ''} editable={false} />
      {error && <Text accessibilityRole="alert" style={{ color: c.danger }}>{error}</Text>}
      <AccountButton title="Save changes" busy={busy} onPress={() => void save()} />
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s = StyleSheet.create({ container: { padding: 24, gap: 18, paddingBottom: 48 }, heading: { fontFamily: fonts.serif, fontSize: 28 } });
