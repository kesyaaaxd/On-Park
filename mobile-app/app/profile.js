// app/profile.js — Account Personalization: Photo Upload, Display Name, Email, Theme & Password.
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Redirect, router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
  AuthError,
  apiFetch,
  getInitials,
  uploadBase64Image,
} from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  getNeuCardStyle,
  getNeuInsetStyle,
  radius,
  spacing,
  touchTarget,
  useTheme,
} from "../lib/theme";

export default function ProfileScreen() {
  const { colors, mode, toggleTheme } = useTheme();
  const { token, user, isRestoring, updateUser, signOut } = useAuth();

  const [fullName, setFullName] = useState(
    user?.fullName || user?.username || ""
  );
  const [username, setUsername] = useState(user?.username || "");
  const [email, setEmail] = useState(user?.email || "");
  const [photoUrl, setPhotoUrl] = useState(user?.photoUrl || "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [failedPhotoUrl, setFailedPhotoUrl] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const [profileMsg, setProfileMsg] = useState(null);
  const [profileErr, setProfileErr] = useState(null);
  const [pwdMsg, setPwdMsg] = useState(null);
  const [pwdErr, setPwdErr] = useState(null);

  if (isRestoring) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.accentStrong} />
      </View>
    );
  }

  if (!token || !user) {
    return <Redirect href="/login" />;
  }

  async function handlePickPhoto() {
    setProfileErr(null);
    setProfileMsg(null);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setProfileErr("Photo library permission is needed to upload an avatar.");
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });

    if (picked.canceled || !picked.assets?.[0]?.base64) {
      return;
    }

    const asset = picked.assets[0];
    setIsUploadingPhoto(true);
    try {
      const cloudUrl = await uploadBase64Image(
        asset.base64,
        asset.mimeType || "image/jpeg",
        token
      );
      setPhotoUrl(cloudUrl);
      setProfileMsg("Photo uploaded! Tap Save Profile below to apply.");
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace("/login");
        return;
      }
      setProfileErr(err.message || "Could not upload profile photo.");
    } finally {
      setIsUploadingPhoto(false);
    }
  }

  async function handleSaveProfile() {
    if (isSavingProfile) return;
    setProfileErr(null);
    setProfileMsg(null);

    if (!fullName.trim()) {
      setProfileErr("Display name cannot be empty.");
      return;
    }

    setIsSavingProfile(true);
    try {
      const data = await apiFetch("/api/auth/profile", {
        method: "PUT",
        token,
        body: {
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim(),
          photoUrl: photoUrl.trim(),
        },
      });
      await updateUser(data.user);
      setProfileMsg("Profile saved successfully!");
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace("/login");
        return;
      }
      setProfileErr(err.message || "Could not update profile.");
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleChangePassword() {
    if (isSavingPassword) return;
    setPwdErr(null);
    setPwdMsg(null);

    if (!currentPassword) {
      setPwdErr("Current password is required.");
      return;
    }
    if (newPassword.length < 6) {
      setPwdErr("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdErr("New password and confirmation do not match.");
      return;
    }

    setIsSavingPassword(true);
    try {
      const data = await apiFetch("/api/auth/password", {
        method: "PUT",
        token,
        body: {
          currentPassword,
          newPassword,
        },
      });
      if (data.user) {
        await updateUser(data.user);
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwdMsg("Password changed successfully!");
    } catch (err) {
      setPwdErr(err.message || "Could not change password.");
    } finally {
      setIsSavingPassword(false);
    }
  }

  const cardStyle = getNeuCardStyle(colors);
  const insetStyle = getNeuInsetStyle(colors);
  const displayName = fullName || user.username;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scrollPage}
      >
        {/* Avatar Card */}
        <View style={[cardStyle, styles.heroCard]}>
          {photoUrl && photoUrl !== failedPhotoUrl ? (
            <Image
              source={{ uri: photoUrl }}
              style={styles.avatarImg}
              onError={() => setFailedPhotoUrl(photoUrl)}
            />
          ) : (
            <View
              style={[
                styles.avatarInitials,
                { backgroundColor: colors.accent },
              ]}
            >
              <Text
                style={{
                  fontSize: 26,
                  fontWeight: "800",
                  color: colors.accentText,
                }}
              >
                {getInitials(displayName)}
              </Text>
            </View>
          )}

          <Text style={[styles.nameTitle, { color: colors.text }]}>
            {displayName}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textMuted }}>
            @{user.username} ·{" "}
            {user.role === "admin" ? "Administrator" : "Client"}
          </Text>

          <View style={styles.photoBtnRow}>
            <Pressable
              disabled={isUploadingPhoto}
              onPress={handlePickPhoto}
              style={[styles.photoBtn, { backgroundColor: colors.accent }]}
            >
              {isUploadingPhoto ? (
                <ActivityIndicator color={colors.accentText} />
              ) : (
                <Text
                  style={{
                    fontWeight: "800",
                    fontSize: 13,
                    color: colors.accentText,
                  }}
                >
                  📷 Upload Photo
                </Text>
              )}
            </Pressable>

            {Boolean(photoUrl) && (
              <Pressable
                onPress={() => setPhotoUrl("")}
                style={[
                  styles.photoBtn,
                  { backgroundColor: colors.dangerSoft },
                ]}
              >
                <Text
                  style={{
                    fontWeight: "700",
                    fontSize: 13,
                    color: colors.danger,
                  }}
                >
                  Remove
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Personal Details Form */}
        <View style={[cardStyle, styles.sectionCard]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Personal Information
          </Text>

          {profileMsg && (
            <Text style={{ color: colors.success, fontWeight: "700" }}>
              ✓ {profileMsg}
            </Text>
          )}
          {profileErr && (
            <Text style={{ color: colors.danger, fontWeight: "700" }}>
              {profileErr}
            </Text>
          )}

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              DISPLAY NAME
            </Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your full name"
              placeholderTextColor={colors.textSoft}
              style={[insetStyle, styles.input, { color: colors.text }]}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              USERNAME
            </Text>
            <TextInput
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              style={[insetStyle, styles.input, { color: colors.text }]}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              EMAIL ADDRESS
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="you@example.com"
              placeholderTextColor={colors.textSoft}
              style={[insetStyle, styles.input, { color: colors.text }]}
            />
          </View>

          <Pressable
            disabled={isSavingProfile}
            onPress={handleSaveProfile}
            style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
          >
            {isSavingProfile ? (
              <ActivityIndicator color={colors.accentText} />
            ) : (
              <Text
                style={{
                  fontWeight: "800",
                  fontSize: 14.5,
                  color: colors.accentText,
                }}
              >
                Save Profile
              </Text>
            )}
          </Pressable>
        </View>

        {/* Change Password Card */}
        <View style={[cardStyle, styles.sectionCard]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Change Password
          </Text>

          {pwdMsg && (
            <Text style={{ color: colors.success, fontWeight: "700" }}>
              ✓ {pwdMsg}
            </Text>
          )}
          {pwdErr && (
            <Text style={{ color: colors.danger, fontWeight: "700" }}>
              {pwdErr}
            </Text>
          )}

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              CURRENT PASSWORD
            </Text>
            <TextInput
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              placeholder="Current password"
              placeholderTextColor={colors.textSoft}
              style={[insetStyle, styles.input, { color: colors.text }]}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              NEW PASSWORD
            </Text>
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              placeholder="At least 6 characters"
              placeholderTextColor={colors.textSoft}
              style={[insetStyle, styles.input, { color: colors.text }]}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              CONFIRM NEW PASSWORD
            </Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              placeholder="Repeat new password"
              placeholderTextColor={colors.textSoft}
              style={[insetStyle, styles.input, { color: colors.text }]}
            />
          </View>

          <Pressable
            disabled={isSavingPassword}
            onPress={handleChangePassword}
            style={[
              styles.primaryBtn,
              { backgroundColor: colors.accentStrong },
            ]}
          >
            {isSavingPassword ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text
                style={{ fontWeight: "800", fontSize: 14.5, color: "#FFFFFF" }}
              >
                Update Password
              </Text>
            )}
          </Pressable>
        </View>

        {/* Preferences & Sign Out */}
        <View style={[cardStyle, styles.sectionCard]}>
          <Pressable
            onPress={toggleTheme}
            style={[
              styles.primaryBtn,
              { backgroundColor: colors.surfaceInset },
            ]}
          >
            <Text
              style={{ fontWeight: "700", fontSize: 14, color: colors.text }}
            >
              {mode === "dark"
                ? "☀️ Switch to Light Mode"
                : "🌙 Switch to Dark Mode"}
            </Text>
          </Pressable>

          <Pressable
            onPress={async () => {
              await signOut();
              router.replace("/");
            }}
            style={[styles.primaryBtn, { backgroundColor: colors.dangerSoft }]}
          >
            <Text
              style={{ fontWeight: "800", fontSize: 14, color: colors.danger }}
            >
              Sign Out
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollPage: {
    padding: spacing.md,
    paddingBottom: spacing.lg * 4,
    gap: spacing.md,
  },
  heroCard: {
    padding: spacing.lg,
    alignItems: "center",
    gap: 6,
  },
  avatarImg: {
    width: 84,
    height: 84,
    borderRadius: radius.lg,
    marginBottom: 4,
  },
  avatarInitials: {
    width: 84,
    height: 84,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  nameTitle: {
    fontSize: 20,
    fontWeight: "800",
  },
  photoBtnRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  photoBtn: {
    minHeight: 42,
    paddingHorizontal: 16,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionCard: {
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  field: {
    gap: 5,
  },
  label: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  input: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  primaryBtn: {
    minHeight: touchTarget,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
