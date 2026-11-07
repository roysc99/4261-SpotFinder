import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { fonts, radius, useTheme, type Palette } from '@/constants/theme';

export type Busyness = 'QUIET' | 'MODERATE' | 'BUSY';

type Props = {
  placeName: string;
  onAnswer: (level: Busyness) => Promise<void>;
  onDismiss: () => void;
};

export default function BusynessPrompt({ placeName, onAnswer, onDismiss }: Props) {
  const [thanked, setThanked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const c = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const options: { level: Busyness; color: string }[] = [
    { level: 'QUIET', color: c.forest },
    { level: 'MODERATE', color: c.gold },
    { level: 'BUSY', color: c.danger },
  ];

  // Close the card shortly after the user answers
  useEffect(() => {
    if (!thanked) return;
    const timer = setTimeout(onDismiss, 1500);
    return () => clearTimeout(timer);
  }, [thanked, onDismiss]);

  const answer = async (level: Busyness) => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onAnswer(level);
      setThanked(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not send your report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.card}>
      {thanked ? (
        <Text style={styles.thanks}>Thanks! 🙌</Text>
      ) : (
        <>
          <Text style={styles.title}>You're at {placeName}</Text>
          <Text style={styles.subtitle}>How busy is it right now?</Text>

          <View style={styles.buttons}>
            {options.map(({ level, color }) => (
              <Pressable
                key={level}
                disabled={submitting}
                onPress={() => void answer(level)}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: color },
                  (pressed || submitting) && styles.buttonPressed,
                ]}
              >
                <Text style={styles.buttonText}>{level}</Text>
              </Pressable>
            ))}
          </View>

          {submitting && <Text style={styles.subtitle}>Sending report...</Text>}
          {error && <Text accessibilityRole="alert" style={[styles.subtitle, { color: c.danger }]}>{error}</Text>}

          <Pressable onPress={onDismiss} hitSlop={8} disabled={submitting}>
            <Text style={styles.dismiss}>Not now</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.surface,
      borderRadius: radius.lg,
      padding: 16,
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: '#3b2f1e',
      shadowOpacity: 0.18,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: 6,
    },
    title: {
      fontFamily: fonts.serif,
      fontSize: 17,
      textAlign: 'center',
      backgroundColor: 'transparent',
    },
    subtitle: {
      fontSize: 14,
      color: c.muted,
      marginBottom: 6,
      backgroundColor: 'transparent',
    },
    buttons: {
      flexDirection: 'row',
      gap: 8,
      alignSelf: 'stretch',
      backgroundColor: 'transparent',
    },
    button: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: radius.sm,
      alignItems: 'center',
    },
    buttonPressed: {
      opacity: 0.7,
    },
    buttonText: {
      color: c.onTint,
      fontWeight: 'bold',
      fontSize: 12,
      letterSpacing: 0.8,
    },
    dismiss: {
      fontSize: 13,
      color: c.muted,
      marginTop: 6,
      backgroundColor: 'transparent',
    },
    thanks: {
      fontFamily: fonts.serif,
      fontSize: 18,
      paddingVertical: 12,
      backgroundColor: 'transparent',
    },
  });
