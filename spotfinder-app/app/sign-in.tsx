import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
} from "react-native";
import { AccountButton, AccountField } from "@/components/AccountControls";
import { Text, View } from "@/components/Themed";
import {
  cardShadow,
  fonts,
  radius,
  useTheme,
  type Palette,
} from "@/constants/theme";
import { accountError, useAuth } from "@/contexts/AuthContext";

type Mode = "sign-in" | "sign-up" | "reset";

export default function SignInScreen() {
  const { signIn, signUp, resetPassword, setupError } = useAuth();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setMessage(null);
    setPassword("");
    setConfirmPassword("");
  };
  const submit = async () => {
    if (busy) return;
    setError(null);
    setMessage(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return setError("Enter a valid email address.");
    if (mode === "sign-up") {
      if (!name.trim() || name.trim().length > 60)
        return setError("Enter a name between 1 and 60 characters.");
      if (!/^[a-z0-9_]{3,20}$/.test(username.trim().toLowerCase().replace(/^@/, '')))
        return setError("Username must be 3–20 characters using letters, numbers, or underscores.");
      if (password.length < 8)
        return setError("Use at least 8 characters for your password.");
      if (password !== confirmPassword)
        return setError("Your passwords do not match.");
    }
    if (mode === "sign-in" && !password)
      return setError("Enter your password.");
    setBusy(true);
    try {
      if (mode === "reset") {
        await resetPassword(email);
        setMessage(
          "If an account exists for this email, you’ll receive a password reset link.",
        );
      } else if (mode === "sign-up") {
        await signUp(name, username, email, password);
      } else {
        await signIn(email, password);
      }
    } catch (err) {
      setError(accountError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={s.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={s.brand}>
          <Text style={s.wordmark}>SpotFinder</Text>
          <View style={s.rule} />
        </View>
        <View style={s.card}>
          <Text style={s.title}>
            {mode === "sign-up"
              ? "Join the neighborhood"
              : mode === "reset"
                ? "A fresh start"
                : "Welcome back"}
          </Text>
          <Text style={s.caption}>
            {mode === "sign-up"
              ? "Save your favorite spots and share what you find."
              : mode === "reset"
                ? "We’ll send a link to reset your password."
                : "Your favorite spots and field notes are waiting."}
          </Text>
          {mode === "sign-up" && (
            <>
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
              autoComplete="username-new"
              placeholder="your_username"
              editable={!busy}
            />
            <Text style={s.hint}>3–20 letters, numbers, or underscores.</Text>
            </>
          )}
          <AccountField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            editable={!busy}
          />
          {mode !== "reset" && (
            <AccountField
              label="Password"
              value={password}
              onChangeText={setPassword}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              autoComplete={
                mode === "sign-up" ? "new-password" : "current-password"
              }
              editable={!busy}
            />
          )}
          {mode === "sign-up" && (
            <>
              <Text style={s.hint}>At least 8 characters.</Text>
              <AccountField
                label="Confirm password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                autoComplete="new-password"
                editable={!busy}
              />
            </>
          )}
          {(error || setupError) && (
            <Text accessibilityRole="alert" style={s.error}>
              {error || setupError}
            </Text>
          )}
          {message && (
            <Text accessibilityLiveRegion="polite" style={s.success}>
              {message}
            </Text>
          )}
          <AccountButton
            title={
              mode === "sign-up"
                ? "Create account"
                : mode === "reset"
                  ? "Send reset link"
                  : "Sign in"
            }
            busy={busy}
            disabled={!!setupError}
            onPress={() => void submit()}
          />
          {mode === "sign-in" && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => switchMode("reset")}
            >
              <Text style={s.link}>Forgot your password?</Text>
            </Pressable>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => switchMode(mode === "sign-in" ? "sign-up" : "sign-in")}
        >
          <Text style={s.footer}>
            {mode === "sign-in"
              ? "New around here? "
              : "Already have an account? "}
            <Text style={s.footerLink}>
              {mode === "sign-in" ? "Create an account" : "Sign in"}
            </Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    container: {
      flexGrow: 1,
      justifyContent: "center",
      padding: 24,
      paddingTop: 64,
      paddingBottom: 48,
      gap: 24,
      width: "100%",
      maxWidth: 500,
      alignSelf: "center",
    },
    brand: { alignItems: "center", gap: 8, backgroundColor: "transparent" },
    eyebrow: { fontFamily: fonts.hand, fontSize: 24, color: c.forest },
    wordmark: { fontFamily: fonts.serif, fontSize: 44, color: c.tint },
    rule: {
      height: 4,
      width: 58,
      borderRadius: 2,
      backgroundColor: c.highlight,
      marginVertical: 4,
    },
    tagline: {
      fontFamily: fonts.serifItalic,
      fontSize: 16,
      color: c.muted,
      textAlign: "center",
    },
    card: {
      padding: 22,
      gap: 16,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      backgroundColor: c.surface,
      ...cardShadow,
    },
    title: { fontFamily: fonts.serif, fontSize: 25 },
    caption: { color: c.muted, fontSize: 14, lineHeight: 21, marginBottom: 4 },
    hint: { color: c.muted, fontSize: 12, marginTop: -8 },
    error: { color: c.danger, fontSize: 14, lineHeight: 21 },
    success: { color: c.forest, fontSize: 14, lineHeight: 21 },
    link: { color: c.tint, fontSize: 14, textAlign: "center", padding: 4 },
    footer: {
      color: c.muted,
      fontSize: 14,
      textAlign: "center",
      lineHeight: 22,
    },
    footerLink: { color: c.tint, fontWeight: "700" },
  });
