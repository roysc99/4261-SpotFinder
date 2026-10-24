import { useEffect, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';

export type Busyness = 'QUIET' | 'MODERATE' | 'BUSY';

const OPTIONS: { level: Busyness; color: string }[] = [
  { level: 'QUIET', color: '#2ecc71' },
  { level: 'MODERATE', color: '#f5a623' },
  { level: 'BUSY', color: '#e74c3c' },
];

type Props = {
  placeName: string;
  onAnswer: (level: Busyness) => Promise<void>;
  onDismiss: () => void;
};

export default function BusynessPrompt({ placeName, onAnswer, onDismiss }: Props) {
  const [thanked, setThanked] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Close the card shortly after the user answers
  useEffect(() => {
    if (!thanked) return;
    const timer = setTimeout(onDismiss, 1500);
    return () => clearTimeout(timer);
  }, [thanked, onDismiss]);

  const answer = async (level: Busyness) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onAnswer(level);
      setThanked(true);
    } catch (error) {
      console.warn('Busyness report failed:', error);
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
            {OPTIONS.map(({ level, color }) => (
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

          <Pressable onPress={onDismiss} hitSlop={8} disabled={submitting}>
            <Text style={styles.dismiss}>Not now</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(136,136,136,0.4)',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    opacity: 0.7,
    marginBottom: 6,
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
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonPressed: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  dismiss: {
    fontSize: 13,
    opacity: 0.6,
    marginTop: 6,
  },
  thanks: {
    fontSize: 18,
    fontWeight: 'bold',
    paddingVertical: 12,
  },
});
