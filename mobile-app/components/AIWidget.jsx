// components/AIWidget.jsx — Floating small corner AI Assistant for Mobile (Evaluasi 1D).
// Positioned safely above bottom action bars so it never blocks primary touch targets.
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthError, apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  getNeuCardStyle,
  getNeuInsetStyle,
  radius,
  spacing,
  touchTarget,
  useTheme,
} from "../lib/theme";

const QUICK_PROMPTS = [
  "Best & cheapest spot for 2 hours",
  "Interesting places & food near Central Mall Parking",
  "Available motor & mobil slots right now",
];

export default function AIWidget() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { token, signOut } = useAuth();

  const [isOpen, setIsOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! Ask me for the best parking spot (Mobil/Motor) or fun places & dining near any On-Park location!",
      isAi: false,
    },
  ]);

  // Hide on auth screens so keyboard forms remain uncluttered
  if (pathname === "/login" || pathname === "/register") {
    return null;
  }

  // Lift higher on screens that have a sticky bottom bar (/location/[id] and /book/[id])
  const hasStickyBottomBar =
    pathname.startsWith("/location/") || pathname.startsWith("/book/");
  const fabBottom = (hasStickyBottomBar ? 92 : 20) + insets.bottom;

  async function sendQuestion(questionText) {
    const clean = String(questionText || "").trim();
    if (!clean || isSending) return;

    if (!token) {
      setIsOpen(false);
      router.push("/login");
      return;
    }

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: clean },
    ]);
    setPrompt("");
    setIsSending(true);

    try {
      const data = await apiFetch("/api/ai/suggest-spot", {
        method: "POST",
        token,
        body: {
          preference: clean,
          duration_hours: 2,
        },
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text:
            data.suggestion ||
            "No recommendation returned right now. Please try again.",
          isAi: true,
        },
      ]);
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        setIsOpen(false);
        router.push("/login");
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "error",
          text:
            err.message ||
            "AI assistant is temporarily unavailable. Please try again.",
          retry: clean,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  }

  const cardStyle = getNeuCardStyle(colors);
  const insetStyle = getNeuInsetStyle(colors);

  return (
    <>
      <Pressable
        hitSlop={10}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          cardStyle,
          styles.fab,
          {
            bottom: fabBottom,
            backgroundColor: colors.accent,
          },
          pressed && styles.pressed,
        ]}
      >
        <Text style={{ fontSize: 18 }}>✨</Text>
        <Text style={[styles.fabText, { color: colors.accentText }]}>AI</Text>
      </Pressable>

      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalBackdrop}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIsOpen(false)}
          />

          <View
            style={[
              cardStyle,
              styles.sheet,
              {
                backgroundColor: colors.surface,
                marginBottom: Math.max(spacing.md, insets.bottom),
              },
            ]}
          >
            <View
              style={[
                styles.header,
                { borderBottomColor: colors.borderSubtle },
              ]}
            >
              <View style={{ flex: 1 }}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, { color: colors.text }]}>
                    ✨ On-Park AI
                  </Text>
                  <View
                    style={[
                      styles.aiBadge,
                      { backgroundColor: colors.aiSoft },
                    ]}
                  >
                    <Text
                      style={[styles.aiBadgeText, { color: colors.aiAccent }]}
                    >
                      AI-generated
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 11.5, color: colors.success }}>
                  Online · Smart Parking &amp; Nearby Places
                </Text>
              </View>

              <Pressable
                hitSlop={12}
                onPress={() => setIsOpen(false)}
                style={[
                  styles.closeBtn,
                  { backgroundColor: colors.surfaceInset },
                ]}
              >
                <Text style={{ fontWeight: "800", color: colors.text }}>✕</Text>
              </Pressable>
            </View>

            <ScrollView
              style={styles.messagesScroll}
              contentContainerStyle={{ gap: spacing.sm, padding: spacing.md }}
              keyboardShouldPersistTaps="handled"
            >
              {messages.map((m) => {
                if (m.role === "user") {
                  return (
                    <View
                      key={m.id}
                      style={[
                        styles.userBubble,
                        { backgroundColor: colors.accent },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 13.5,
                          color: colors.accentText,
                          fontWeight: "600",
                        }}
                      >
                        {m.text}
                      </Text>
                    </View>
                  );
                }

                if (m.role === "error") {
                  return (
                    <View
                      key={m.id}
                      style={[
                        styles.errorBubble,
                        { backgroundColor: colors.dangerSoft },
                      ]}
                    >
                      <Text style={{ fontSize: 13, color: colors.danger }}>
                        {m.text}
                      </Text>
                      {m.retry && (
                        <Pressable
                          onPress={() => sendQuestion(m.retry)}
                          style={styles.retryLink}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "800",
                              color: colors.danger,
                            }}
                          >
                            Tap to Retry
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  );
                }

                return (
                  <View key={m.id} style={[insetStyle, styles.botBubble]}>
                    <View style={styles.botMetaRow}>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "800",
                          color: colors.accentStrong,
                        }}
                      >
                        On-Park AI
                      </Text>
                      {m.isAi && (
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: "700",
                            color: colors.aiAccent,
                          }}
                        >
                          AI-generated
                        </Text>
                      )}
                    </View>
                    <Text
                      style={{
                        fontSize: 13.5,
                        lineHeight: 19,
                        color: colors.text,
                      }}
                    >
                      {m.text}
                    </Text>
                  </View>
                );
              })}

              {messages.length === 1 && !isSending && (
                <View style={{ gap: 6, marginTop: 4 }}>
                  {QUICK_PROMPTS.map((q) => (
                    <Pressable
                      key={q}
                      onPress={() => sendQuestion(q)}
                      style={[
                        styles.quickChip,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.borderSubtle,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: "600",
                          color: colors.text,
                        }}
                      >
                        ✨ {q}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {isSending && (
                <View style={[insetStyle, styles.botBubble]}>
                  <ActivityIndicator
                    size="small"
                    color={colors.accentStrong}
                  />
                </View>
              )}
            </ScrollView>

            <View
              style={[
                styles.composerRow,
                { borderTopColor: colors.borderSubtle },
              ]}
            >
              <TextInput
                value={prompt}
                onChangeText={setPrompt}
                placeholder={
                  token
                    ? "Ask spots or places nearby…"
                    : "Sign in to ask On-Park AI…"
                }
                placeholderTextColor={colors.textSoft}
                returnKeyType="send"
                onSubmitEditing={() => sendQuestion(prompt)}
                style={[
                  insetStyle,
                  styles.composerInput,
                  { color: colors.text },
                ]}
              />
              <Pressable
                disabled={isSending || (!prompt.trim() && Boolean(token))}
                onPress={() =>
                  token ? sendQuestion(prompt) : router.push("/login")
                }
                style={[
                  styles.sendBtn,
                  { backgroundColor: colors.accentStrong },
                ]}
              >
                <Text style={{ color: "#FFFFFF", fontWeight: "800" }}>
                  {token ? "Send" : "Login"}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: spacing.md,
    minWidth: 64,
    height: touchTarget,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    zIndex: 50,
  },
  fabText: {
    fontSize: 13,
    fontWeight: "800",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.38)",
    justifyContent: "flex-end",
    padding: spacing.md,
  },
  sheet: {
    maxHeight: "76%",
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 15.5,
    fontWeight: "800",
  },
  aiBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  aiBadgeText: {
    fontSize: 10.5,
    fontWeight: "700",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  messagesScroll: {
    maxHeight: 310,
  },
  botBubble: {
    padding: spacing.sm + 4,
    gap: 4,
  },
  botMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  userBubble: {
    alignSelf: "flex-end",
    maxWidth: "85%",
    padding: spacing.sm + 4,
    borderRadius: radius.sm,
  },
  errorBubble: {
    padding: spacing.sm + 4,
    borderRadius: radius.sm,
    gap: 4,
  },
  retryLink: {
    paddingVertical: 4,
  },
  quickChip: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
  },
  composerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.sm + 4,
    borderTopWidth: 1,
  },
  composerInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  sendBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.75,
  },
});
