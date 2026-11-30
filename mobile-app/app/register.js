// app/register.js — Client Self-Registration screen (Evaluasi 2B).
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

export default function RegisterScreen() {
  const { colors } = useTheme();
  const { signIn } = useAuth();
  const { next } = useLocalSearchParams();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [nameError, setNameError] = useState(null);
  const [usernameError, setUsernameError] = useState(null);
  const [passwordError, setPasswordError] = useState(null);
  const [serverError, setServerError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailRef = useRef(null);
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  async function handleRegister() {
    if (isSubmitting) return;

    let hasError = false;
    if (!fullName.trim()) {
      setNameError("Full name is required.");
      hasError = true;
    }
    if (username.trim().length < 3) {
      setUsernameError("Username must be at least 3 characters.");
      hasError = true;
    }
    if (password.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      hasError = true;
    }
    if (hasError) return;

    setServerError(null);
    setIsSubmitting(true);

    try {
      const data = await apiFetch("/api/auth/register", {
        method: "POST",
        body: {
          fullName: fullName.trim(),
          email: email.trim(),
          username: username.trim(),
          password,
        },
      });

      await signIn(data.token, data.user);
      const destination =
        typeof next === "string" && next.startsWith("/") ? next : "/";
      router.replace(destination);
    } catch (err) {
      setServerError(err.message || "Could not create client account.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const cardStyle = getNeuCardStyle(colors);
  const insetStyle = getNeuInsetStyle(colors);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Stack.Screen options={{ title: "Create Client Account" }} />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scrollPage}
      >
        <View style={[cardStyle, styles.formCard]}>
          <View style={styles.headerCenter}>
            <Text style={[styles.title, { color: colors.text }]}>
              Create Client Account
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              Register as a driver to book Mobil or Motor parking slots.
            </Text>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={[styles.label, { color: colors.text }]}>
              FULL NAME
            </Text>
            <TextInput
              value={fullName}
              onChangeText={(t) => {
                setFullName(t);
                setNameError(null);
              }}
              placeholder="Enter your full name"
              placeholderTextColor={colors.textSoft}
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
              style={[
                insetStyle,
                styles.input,
                { color: colors.text },
                nameError && { borderColor: colors.danger, borderWidth: 1.5 },
              ]}
            />
            {nameError && (
              <Text style={[styles.fieldError, { color: colors.danger }]}>
                {nameError}
              </Text>
            )}
          </View>

          <View style={styles.fieldBlock}>
            <Text style={[styles.label, { color: colors.text }]}>
              EMAIL (OPTIONAL)
            </Text>
            <TextInput
              ref={emailRef}
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.textSoft}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => usernameRef.current?.focus()}
              style={[insetStyle, styles.input, { color: colors.text }]}
            />
          </View>

          <View style={styles.fieldBlock}>
            <Text style={[styles.label, { color: colors.text }]}>USERNAME</Text>
            <TextInput
              ref={usernameRef}
              value={username}
              onChangeText={(t) => {
                setUsername(t);
                setUsernameError(null);
                setServerError(null);
              }}
              placeholder="Choose a username (min. 3 chars)"
              placeholderTextColor={colors.textSoft}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              style={[
                insetStyle,
                styles.input,
                { color: colors.text },
                usernameError && {
                  borderColor: colors.danger,
                  borderWidth: 1.5,
                },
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
              onChangeText={(t) => {
                setPassword(t);
                setPasswordError(null);
                setServerError(null);
              }}
              placeholder="At least 6 characters"
              placeholderTextColor={colors.textSoft}
              secureTextEntry
              returnKeyType="go"
              onSubmitEditing={handleRegister}
              style={[
                insetStyle,
                styles.input,
                { color: colors.text },
                passwordError && {
                  borderColor: colors.danger,
                  borderWidth: 1.5,
                },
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

          <Pressable
            disabled={isSubmitting}
            onPress={handleRegister}
            style={({ pressed }) => [
              styles.submitBtn,
              { backgroundColor: colors.accentStrong },
              (pressed || isSubmitting) && styles.pressed,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitBtnText}>REGISTER AS CLIENT</Text>
            )}
          </Pressable>

          <Pressable
            hitSlop={12}
            onPress={() => router.back()}
            style={styles.switchRow}
          >
            <Text style={{ color: colors.textMuted, fontSize: 14 }}>
              Already have an account?{" "}
              <Text style={{ color: colors.accentStrong, fontWeight: "700" }}>
                Sign In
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
  headerCenter: {
    alignItems: "center",
    gap: 4,
  },
  title: {
    fontSize: 21,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 13,
    textAlign: "center",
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
