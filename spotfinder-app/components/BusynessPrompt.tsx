import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet } from "react-native";

import { Text, View } from "@/components/Themed";
import { fonts, radius, useTheme, type Palette } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import type { PromptLog, PromptOutcome } from "@/lib/busynessApi";
import { queuePromptLog } from "@/lib/promptLogging";

export type Busyness = "PLENTY" | "FEW" | "FULL";
export const PROMPT_TIMEOUT_MS = 10_000;
const clock = () => globalThis.performance?.now?.() ?? Date.now();

type Props = {
  placeId: string;
  placeName: string;
  onAnswer: (level: Busyness) => Promise<void>;
  onDismiss: () => void;
};

export default function BusynessPrompt({
  placeId,
  placeName,
  onAnswer,
  onDismiss,
}: Props) {
  const [thanked, setThanked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const ownerId = useRef(user?.uid).current;
  const [session] = useState(() => ({
    promptId: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`,
    shownAt: Date.now(),
    startedAt: clock(),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  }));
  const responded = useRef(false);
  const closed = useRef(false);
  const pending = useRef(false);
  const dismiss = useRef(onDismiss);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cleanup = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);

  const record = useCallback(
    (outcome: PromptOutcome) => {
      const unanswered = outcome === "ignored" || outcome === "timed_out";
      if (closed.current || (unanswered && responded.current)) return false;
      if (!unanswered) responded.current = true;
      if (unanswered || outcome === "not_now") closed.current = true;
      if (timeout.current) {
        clearTimeout(timeout.current);
        timeout.current = null;
      }
      const log: PromptLog = {
        promptId: session.promptId,
        outcome,
        shownAt: new Date(session.shownAt).toISOString(),
        endedAt: new Date().toISOString(),
        elapsedMs: Math.max(0, Math.round(clock() - session.startedAt)),
        timeoutMs: PROMPT_TIMEOUT_MS,
        timeZone: session.timeZone,
      };
      if (ownerId)
        void queuePromptLog(ownerId, placeId, log).catch((error) =>
          console.warn("Could not save prompt log for retry.", error),
        );
      return true;
    },
    [ownerId, placeId, session],
  );

  const ignore = useCallback(() => {
    if (closed.current) return;
    record("ignored");
    closed.current = true;
    dismiss.current();
  }, [record]);

  useEffect(() => {
    // Cancel the deferred cleanup when React remounts effects in development.
    if (cleanup.current) {
      clearTimeout(cleanup.current);
      cleanup.current = null;
    }
    if (!responded.current && !closed.current) {
      timeout.current = setTimeout(
        () => {
          if (record("timed_out")) dismiss.current();
        },
        Math.max(
          0,
          Math.ceil(PROMPT_TIMEOUT_MS - (clock() - session.startedAt)),
        ),
      );
    }
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") ignore();
    });
    return () => {
      if (timeout.current) {
        clearTimeout(timeout.current);
        timeout.current = null;
      }
      subscription.remove();
      cleanup.current = setTimeout(ignore, 0);
    };
  }, [ignore, record, session]);

  const c = useTheme();
  const styles = useMemo(() => makeStyles(c), [c]);
  const options: { level: Busyness; color: string }[] = [
    { level: "PLENTY", color: c.forest },
    { level: "FEW", color: c.gold },
    { level: "FULL", color: c.danger },
  ];

  // Close the card shortly after the user answers
  useEffect(() => {
    if (!thanked) return;
    const timer = setTimeout(() => {
      closed.current = true;
      dismiss.current();
    }, 1500);
    return () => clearTimeout(timer);
  }, [thanked]);

  const answer = async (level: Busyness) => {
    if (pending.current || closed.current) return;
    pending.current = true;
    record(level.toLowerCase() as "plenty" | "few" | "full");
    setSubmitting(true);
    setError(null);
    try {
      await onAnswer(level);
      setThanked(true);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not send your report. Please try again.",
      );
    } finally {
      pending.current = false;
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
          <Text style={styles.subtitle}>How much seating is available?</Text>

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
          {error && (
            <Text
              accessibilityRole="alert"
              style={[styles.subtitle, { color: c.danger }]}
            >
              {error}
            </Text>
          )}

          <Pressable
            onPress={() => {
              if (!pending.current && record("not_now")) dismiss.current();
            }}
            hitSlop={8}
            disabled={submitting}
          >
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
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: "#3b2f1e",
      shadowOpacity: 0.18,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: 6,
    },
    title: {
      fontFamily: fonts.serif,
      fontSize: 17,
      textAlign: "center",
      backgroundColor: "transparent",
    },
    subtitle: {
      fontSize: 14,
      color: c.muted,
      marginBottom: 6,
      backgroundColor: "transparent",
    },
    buttons: {
      flexDirection: "row",
      gap: 8,
      alignSelf: "stretch",
      backgroundColor: "transparent",
    },
    button: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: radius.sm,
      alignItems: "center",
    },
    buttonPressed: {
      opacity: 0.7,
    },
    buttonText: {
      color: c.onTint,
      fontWeight: "bold",
      fontSize: 12,
      letterSpacing: 0.8,
    },
    dismiss: {
      fontSize: 13,
      color: c.muted,
      marginTop: 6,
      backgroundColor: "transparent",
    },
    thanks: {
      fontFamily: fonts.serif,
      fontSize: 18,
      paddingVertical: 12,
      backgroundColor: "transparent",
    },
  });
