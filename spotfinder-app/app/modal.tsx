import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { fonts, radius, useTheme } from '@/constants/theme';

// Replaces the Expo template placeholder (EditScreenInfo) with a simple About card.
// Edit the copy below to whatever you want people to see.
export default function ModalScreen() {
  const c = useTheme();
  return (
    <View style={styles.container}>
      <Text style={styles.title}>About</Text>
      <View style={[styles.rule, { backgroundColor: c.highlight }]} />
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={styles.body}>
          Find out how much seating is available before you go, based on reports
          from people who are there right now.
        </Text>
      </View>

      {/* Use a light status bar on iOS to account for the black space above the modal */}
      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'auto'} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 28,
  },
  rule: {
    height: 3,
    width: 48,
    borderRadius: 2,
    marginVertical: 14,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 20,
    maxWidth: 420,
  },
  body: {
    fontFamily: fonts.serifRegular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
});
