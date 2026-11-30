// app/login.js — Phone-optimized Sign In & Register screen (Week 13 S49).
// Uses autoCapitalize="none", autoCorrect={false}, secureTextEntry, Next -> Go focus chain,
// busy state button, and inline field errors (never pop-up Alerts).
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  getNeuCardStyle,
  getNeuInsetStyle,
  radius,
  spacing,
  touchTarget,
  useTheme,
} from "../lib/theme";

export default function LoginScreen() {
  const { colors } = useTheme();
  const { signIn } = useAuth();
  const { next } = useLocalSearchParams();

  const [isRegister, setIsRegister] = useState(false);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [usernameError, setUsernameError] = useState(null);
  const [passwordError, setPasswordError] = useState(null);
  const [serverError, setServerError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  async function handleSubmit() {
    if (isSubmitting) return;

    let hasError = false;
    if (!username.trim()) {
      setUsernameError("Username is required.");
      hasError = true;
    } else if (isRegister && username.trim().length < 3) {
      setUsernameError("Username must be at least 3 characters.");
      hasError = true;
    }

    if (!password) {
      setPasswordError("Password is required.");
      hasError = true;
    } else if (isRegister && password.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      hasError = true;
    }

    if (hasError) return;

    setServerError(null);
    setIsSubmitting(true);

    try {
      const path = isRegister ? "/api/auth/register" : "/api/auth/login";
      const body = isRegister
        ? {
            username: username.trim(),
            password,
            fullName: fullName.trim() || username.trim(),
          }
        : {
            username: username.trim(),
            password,
          };

      const data = await apiFetch(path, { method: "POST", body });
      await signIn(data.token, data.user);

      const destination =
        typeof next === "string" && next.startsWith("/") ? next : "/";
      router.replace(destination);
    } catch (err) {
      setServerError(err.message || "Could not sign in.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function fillDemoClient() {
    setIsRegister(false);
    setUsername("client01");
    setPassword("client123");
    setUsernameError(null);
    setPasswordError(null);
    setServerError(null);
  }

  const cardStyle = getNeuCardStyle(colors);
  const insetStyle = getNeuInsetStyle(colors);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Stack.Screen
        options={{ title: isRegister ? "Create Account" : "Sign In" }}
      />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scrollPage}
      >
        <View style={[cardStyle, styles.formCard]}>
          <View style={styles.brandCenter}>
            <View
              style={[
                styles.logoBadge,
                { backgroundColor: colors.surfaceInset },
              ]}
            >
              <Text style={{ fontSize: 28 }}>🅿️</Text>
            </View>
            <Text style={[styles.brandTitle, { color: colors.text }]}>
              ON PARK
            </Text>
            <Text style={[styles.brandSub, { color: colors.textMuted }]}>
              {isRegister
                ? "Create your client parking account"
                : "Sign in to reserve and pay on your phone"}
            </Text>
          </View>

          {isRegister && (
            <View style={styles.fieldBlock}>
              <Text style={[styles.label, { color: colors.text }]}>
                FULL NAME
              </Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="e.g. Vanya Ester"
                placeholderTextColor={colors.textSoft}
                returnKeyType="next"
                onSubmitEditing={() => usernameRef.current?.focus()}
                style={[insetStyle, styles.input, { color: colors.text }]}
              />
            </View>
          )}

          <View style={styles.fieldBlock}>
            <Text style={[styles.label, { color: colors.text }]}>USERNAME</Text>
            <TextInput
              ref={usernameRef}
              value={username}
              onChangeText={(text) => {
                setUsername(text);
                setUsernameError(null);
                setServerError(null);
              }}
              placeholder="e.g. client01"
              placeholderTextColor={colors.textSoft}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              style={[
                insetStyle,
                styles.input,
                { color: colors.text },
                usernameError && { borderColor: colors.danger, borderWidth: 1.5 },
              ]}
            />
            {usernameError && (
              <Text style={[styles.fieldError, { color: colors.danger }]}>
                {usernameError}
              </Text>
            )}
          </View>

          <View style={styles.fieldBlock}>
            <Text style={[styles.label, { color: colors.text }]}>PASSWORD</Text>
            <TextInput
              ref={passwordRef}
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setPasswordError(null);
                setServerError(null);
              }}
              placeholder="Enter password"
              placeholderTextColor={colors.textSoft}
              secureTextEntry
              textContentType="password"
              autoComplete="password"
              returnKeyType="go"
              onSubmitEditing={handleSubmit}
              style={[
                insetStyle,
                styles.input,
                { color: colors.text },
                passwordError && { borderColor: colors.danger, borderWidth: 1.5 },
              ]}
            />
            {passwordError && (
              <Text style={[styles.fieldError, { color: colors.danger }]}>
                {passwordError}
              </Text>
            )}
          </View>

          {serverError && (
            <View
              style={[
                styles.serverErrorBox,
                { backgroundColor: colors.dangerSoft },
              ]}
            >
              <Text style={[styles.serverErrorText, { color: colors.danger }]}>
                {serverError}
              </Text>
            </View>
          )}

          {!isRegister && (
            <Pressable
              hitSlop={8}
              onPress={fillDemoClient}
              style={[
                styles.demoChip,
                { backgroundColor: colors.surfaceInset },
              ]}
            >
              <Text style={[styles.demoChipText, { color: colors.textMuted }]}>
                Tap to fill demo client (client01 / client123)
              </Text>
            </Pressable>
          )}

          <Pressable
            disabled={isSubmitting}
            onPress={handleSubmit}
            style={({ pressed }) => [
              styles.submitBtn,
              { backgroundColor: colors.accentStrong },
              (pressed || isSubmitting) && styles.pressed,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitBtnText}>
                {isRegister ? "CREATE ACCOUNT" : "SIGN IN"}
              </Text>
            )}
          </Pressable>

          <Pressable
            hitSlop={12}
            onPress={() => {
              setIsRegister(!isRegister);
              setUsernameError(null);
              setPasswordError(null);
              setServerError(null);
            }}
            style={styles.switchRow}
          >
            <Text style={{ color: colors.textMuted, fontSize: 14 }}>
              {isRegister
                ? "Already have an account? "
                : "Don't have an account? "}
              <Text style={{ color: colors.accentStrong, fontWeight: "700" }}>
                {isRegister ? "Sign In" : "Create Account"}
              </Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollPage: {
    flexGrow: 1,
    justifyContent: "center",
    padding: spacing.md,
  },
  formCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  brandCenter: {
    alignItems: "center",
    marginBottom: spacing.sm,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  brandSub: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
  },
  fieldBlock: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  input: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  fieldError: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  serverErrorBox: {
    padding: spacing.sm + 4,
    borderRadius: radius.sm,
  },
  serverErrorText: {
    fontSize: 13,
    fontWeight: "600",
  },
  demoChip: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    alignItems: "center",
  },
  demoChipText: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  submitBtn: {
    minHeight: touchTarget,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  switchRow: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.75,
  },
});
