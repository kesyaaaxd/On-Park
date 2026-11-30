// app/login.js — Phone-optimized Sign In screen with Admin Contact Notice (Evaluasi 2).
import { useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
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

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [usernameError, setUsernameError] = useState(null);
  const [passwordError, setPasswordError] = useState(null);
  const [serverError, setServerError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordRef = useRef(null);

  async function handleSubmit() {
    if (isSubmitting) return;

    let hasError = false;
    if (!username.trim()) {
      setUsernameError("Username is required.");
      hasError = true;
    }
    if (!password) {
      setPasswordError("Password is required.");
      hasError = true;
    }
    if (hasError) return;

    setServerError(null);
    setIsSubmitting(true);

    try {
      const data = await apiFetch("/api/auth/login", {
        method: "POST",
        body: {
          username: username.trim(),
          password,
        },
      });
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

  const cardStyle = getNeuCardStyle(colors);
  const insetStyle = getNeuInsetStyle(colors);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Stack.Screen options={{ title: "Sign In" }} />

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
              Sign in to reserve slots and pay via QRIS
            </Text>
          </View>

          <View style={styles.fieldBlock}>
            <Text style={[styles.label, { color: colors.text }]}>USERNAME</Text>
            <TextInput
              value={username}
              onChangeText={(text) => {
                setUsername(text);
                setUsernameError(null);
                setServerError(null);
              }}
              placeholder="Enter your username"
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
              onChangeText={(text) => {
                setPassword(text);
                setPasswordError(null);
                setServerError(null);
              }}
              placeholder="Enter your password"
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
              <Text style={styles.submitBtnText}>SIGN IN</Text>
            )}
          </Pressable>

          <Pressable
            hitSlop={12}
            onPress={() =>
              router.push({
                pathname: "/register",
                params: next ? { next } : {},
              })
            }
            style={styles.switchRow}
          >
            <Text style={{ color: colors.textMuted, fontSize: 14 }}>
              Don&apos;t have a client account?{" "}
              <Text style={{ color: colors.accentStrong, fontWeight: "700" }}>
                Create Account
              </Text>
            </Text>
          </Pressable>

          {/* Administrator Contact Notice (Evaluasi 2C) */}
          <View style={[insetStyle, styles.adminNoticeBox]}>
            <Text
              style={[styles.adminNoticeTitle, { color: colors.accentStrong }]}
            >
              🛡️ ADMINISTRATOR ACCESS
            </Text>
            <Text style={[styles.adminNoticeBody, { color: colors.text }]}>
              To be administrator you can contact{" "}
              <Text
                onPress={() =>
                  Linking.openURL("mailto:official.onpark7@gmail.com")
                }
                style={{
                  color: colors.accentStrong,
                  fontWeight: "800",
                  textDecorationLine: "underline",
                }}
              >
                official.onpark7@gmail.com
              </Text>
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, lineHeight: 17 }}>
              Our team verifies administrator requests internally and provides a
              verified account. Once issued, sign in and update your password in
              Profile &amp; Settings.
            </Text>
          </View>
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
    marginBottom: spacing.xs,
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
  adminNoticeBox: {
    padding: spacing.md,
    gap: 5,
    marginTop: 4,
  },
  adminNoticeTitle: {
    fontSize: 11.5,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  adminNoticeBody: {
    fontSize: 13,
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.75,
  },
});
