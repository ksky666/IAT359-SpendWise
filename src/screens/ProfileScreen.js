import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { signOut, updateProfile } from "firebase/auth";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import { useTheme } from "../ThemeContext";
import { useCurrency } from "../CurrencyContext";

import {
  loadNotificationPreference,
  updateNotificationPreference,
  sendTestNotification,
} from "../notificationService";

import * as ImagePicker from "expo-image-picker";

import { loadProfilePhoto, saveProfilePhoto } from "../profilePhotoService";

const currencies = ["CAD", "USD", "GBP", "EUR", "HKD", "TWD"];

// Reusable settings row
function SettingsRow({
  icon,
  label,
  value,
  onPress,
  danger = false,
  disabled = false,
}) {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);
  const muted = isDark ? "#AAB8AC" : "#73796B";

  const textColor = danger ? colors.error : colors.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.settingsRow,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons
        name={icon}
        size={25}
        color={danger ? "#B74747" : colors.secondary}
      />

      <Text style={[styles.settingsLabel, { color: textColor }]}>{label}</Text>

      {value !== undefined && <Text style={styles.settingsValue}>{value}</Text>}

      {!danger && <Ionicons name="chevron-forward" size={20} color={muted} />}
    </Pressable>
  );
}

function ProfileContent() {
  const { colors, isDark, changeTheme } = useTheme();
  const {
    defaultCurrency: displayCurrency,
    convertFromCad,
    convertToCad,
    formatFromCad,
    currencyLoading,
    currencyError,
  } = useCurrency();

  const [budgetCurrency, setBudgetCurrency] = useState("CAD");
  const styles = createStyles(colors, isDark);
  const muted = isDark ? "#AAB8AC" : "#73796B";

  const user = auth.currentUser;
  const userId = user?.uid;

  const [userName, setUserName] = useState(
    user?.displayName?.trim() || user?.email?.split("@")[0] || "User",
  );

  const [monthlyBudget, setMonthlyBudget] = useState(null);
  const [defaultCurrency, setDefaultCurrency] = useState(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeModal, setActiveModal] = useState(null);

  const [budgetInput, setBudgetInput] = useState("");
  const [nameInput, setNameInput] = useState("");

  const [profilePhoto, setProfilePhoto] = useState(null);
  const [photoLoading, setPhotoLoading] = useState(false);

  // Load user preferences from Firestore
  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    const userRef = doc(db, "users", userId);

    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        const data = snapshot.data();

        setMonthlyBudget(data?.monthlyBudget ?? null);
        setDefaultCurrency(data?.defaultCurrency ?? null);

        setLoading(false);
      },
      (error) => {
        console.error("Profile loading error:", error);
        setLoading(false);

        Alert.alert("Unable to load profile", "Please try again later.");
      },
    );

    return unsubscribe;
  }, [userId]);

  // Load notification preference from AsyncStorage
  useEffect(() => {
    let active = true;

    if (!userId) return;

    loadNotificationPreference(userId)
      .then((enabled) => {
        if (active) {
          setNotificationsEnabled(enabled);
        }
      })
      .catch((error) => {
        console.error("Notification loading error:", error);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  // Load the saved profile photo.
  useEffect(() => {
    let active = true;

    setProfilePhoto(null);

    if (!userId) return;

    loadProfilePhoto(userId)
      .then((uri) => {
        if (active) {
          setProfilePhoto(uri);
        }
      })
      .catch((error) => {
        console.error("Profile photo loading error:", error);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  // Update user preferences in Firestore
  async function updatePreference(field, value) {
    if (!userId || saving) return;

    setSaving(true);

    try {
      await updateDoc(doc(db, "users", userId), {
        [field]: value,
      });

      setActiveModal(null);
    } catch (error) {
      console.error("Preference update error:", error);

      Alert.alert("Unable to save", "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // Update notification preference locally
  async function handleUpdateNotifications(enabled) {
    if (!userId || saving) return;

    setSaving(true);

    try {
      const actualEnabled = await updateNotificationPreference(userId, enabled);

      setNotificationsEnabled(actualEnabled);
      setActiveModal(null);

      if (enabled && !actualEnabled) {
        Alert.alert(
          "Notifications Disabled",
          "Please allow notifications in your device settings.",
        );
      }
    } catch (error) {
      console.error("Notification update error:", error);

      Alert.alert("Unable to update notifications", "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // Update monthly budget
  // Update monthly budget
  async function handleSaveBudget() {
    const normalized = budgetInput.trim().replace(",", ".");
    const value = Number(normalized);

    if (
      !/^\d+(\.\d{1,2})?$/.test(normalized) ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      Alert.alert("Invalid budget", "Please enter a valid monthly budget.");
      return;
    }

    if (
      currencyLoading ||
      currencyError ||
      displayCurrency !== defaultCurrency ||
      budgetCurrency !== displayCurrency
    ) {
      Alert.alert(
        "Currency unavailable",
        "Please reopen the budget settings and try again.",
      );
      return;
    }

    if (!userId || saving) return;

    setSaving(true);

    try {
      const monthlyBudgetCad = convertToCad(value);

      if (!Number.isFinite(monthlyBudgetCad)) {
        throw new Error("Invalid converted budget");
      }

      await updateDoc(doc(db, "users", userId), {
        monthlyBudget: Number(monthlyBudgetCad.toFixed(2)),
        budgetBaseCurrency: "CAD",
      });

      setActiveModal(null);
    } catch (error) {
      console.error("Budget update error:", error);

      Alert.alert("Unable to save budget", "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // Update display name
  async function handleSaveName() {
    const name = nameInput.trim();

    if (!name) {
      Alert.alert("Invalid name", "Please enter your name.");
      return;
    }

    if (!user || saving) return;

    setSaving(true);

    try {
      await updateProfile(user, {
        displayName: name,
      });

      setUserName(name);
      setActiveModal(null);
    } catch (error) {
      console.error("Profile update error:", error);

      Alert.alert("Unable to update profile", "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // Select a profile photo using the camera or gallery.
  async function chooseProfilePhoto(source) {
    if (!userId || photoLoading) return;

    setPhotoLoading(true);

    try {
      if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(
            "Camera permission required",
            "Please allow camera access in your device settings.",
          );

          return;
        }
      }

      const options = {
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      };

      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options);

      if (!result.canceled && result.assets?.[0]?.uri) {
        const savedUri = await saveProfilePhoto(userId, result.assets[0].uri);

        setProfilePhoto(savedUri);
      }
    } catch (error) {
      console.error("Profile photo error:", error);

      Alert.alert("Unable to update profile photo", "Please try again.");
    } finally {
      setPhotoLoading(false);
    }
  }

  // Open profile photo options.
  function openProfilePhotoOptions() {
    Alert.alert("Change Profile Photo", "Choose a photo source.", [
      {
        text: "Take photo",
        onPress: () => chooseProfilePhoto("camera"),
      },
      {
        text: "Choose from gallery",
        onPress: () => chooseProfilePhoto("gallery"),
      },
      {
        text: "Cancel",
        style: "cancel",
      },
    ]);
  }

  // Send a test notification for demonstration
  async function handleTestNotification() {
    try {
      const success = await sendTestNotification();

      if (!success) {
        Alert.alert(
          "Notifications Disabled",
          "Please allow notifications in your device settings.",
        );
        return;
      }

      Alert.alert(
        "Test Notification",
        "You will receive a notification in 5 seconds.",
      );
    } catch (error) {
      console.error("Test notification error:", error);

      Alert.alert("Unable to send notification", "Please try again.");
    }
  }

  // Log out
  function handleLogout() {
    Alert.alert("Log out", "Are you sure you want to log out?", [
      {
        text: "Cancel",
        style: "cancel",
      },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          try {
            await signOut(auth);
          } catch {
            Alert.alert("Unable to log out", "Please try again.");
          }
        },
      },
    ]);
  }

  function closeModal() {
    if (!saving) {
      setActiveModal(null);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Page title */}
        <Text style={styles.title}>Profile</Text>

        {/* User profile card */}
        <Pressable
          style={({ pressed }) => [
            styles.profileCard,
            pressed && styles.pressed,
          ]}
          onPress={() => {
            setNameInput(userName);
            setActiveModal("profile");
          }}
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
        >
          <View style={styles.avatar}>
            {profilePhoto ? (
              <Image
                source={{ uri: profilePhoto }}
                style={styles.avatarImage}
                resizeMode="cover"
              />
            ) : (
              <Ionicons
                name="person-outline"
                size={36}
                color={colors.primary}
              />
            )}
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {userName}
            </Text>

            <Text style={styles.userEmail} numberOfLines={1}>
              {user?.email || "No email"}
            </Text>
          </View>

          <Ionicons name="chevron-forward" size={22} color={muted} />
        </Pressable>

        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.secondary}
            style={styles.loading}
          />
        ) : (
          <>
            {/* Budget settings */}
            <Text style={styles.sectionTitle}>Budget Settings</Text>

            <View style={styles.section}>
              <SettingsRow
                icon="wallet-outline"
                label="Monthly Budget"
                value={
                  currencyLoading
                    ? "Loading..."
                    : currencyError || displayCurrency !== defaultCurrency
                      ? "Unavailable"
                      : monthlyBudget !== null
                        ? formatFromCad(monthlyBudget)
                        : "Not set"
                }
                disabled={
                  saving ||
                  currencyLoading ||
                  Boolean(currencyError) ||
                  displayCurrency !== defaultCurrency
                }
                onPress={() => {
                  const convertedBudget = convertFromCad(monthlyBudget);

                  setBudgetCurrency(displayCurrency);

                  setBudgetInput(
                    convertedBudget !== null ? convertedBudget.toFixed(2) : "",
                  );

                  setActiveModal("budget");
                }}
              />
            </View>

            {/* Preferences */}
            <Text style={styles.sectionTitle}>Preferences</Text>

            <View style={styles.section}>
              <SettingsRow
                icon="swap-horizontal-outline"
                label="Default Currency"
                value={defaultCurrency ?? "Not set"}
                onPress={() => setActiveModal("currency")}
              />

              <SettingsRow
                icon="notifications-outline"
                label="Notifications"
                value={
                  notificationsEnabled === null
                    ? "Not set"
                    : notificationsEnabled
                      ? "On"
                      : "Off"
                }
                onPress={() => setActiveModal("notifications")}
              />

              <SettingsRow
                icon={isDark ? "moon-outline" : "sunny-outline"}
                label="Appearance"
                value={isDark ? "Dark Mode" : "Light Mode"}
                onPress={() => setActiveModal("appearance")}
              />
            </View>
          </>
        )}

        {/* Other settings */}
        <View style={styles.section}>
          <SettingsRow
            icon="information-circle-outline"
            label="About"
            onPress={() =>
              Alert.alert(
                "About SpendWise",
                "SpendWise is a personal expense tracking and budgeting app developed for IAT 359.",
              )
            }
          />

          <SettingsRow
            icon="log-out-outline"
            label="Log Out"
            danger
            onPress={handleLogout}
          />
        </View>

        {/* Test notification button */}
        <Pressable
          style={styles.testNotificationButton}
          onPress={handleTestNotification}
          accessibilityRole="button"
        >
          <Ionicons
            name="notifications-outline"
            size={22}
            color={colors.white}
          />

          <Text style={styles.testNotificationText}>Test Notification</Text>
        </Pressable>
      </ScrollView>

      {/* Settings modal */}
      <Modal
        visible={activeModal !== null}
        transparent
        animationType="fade"
        onRequestClose={closeModal}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={closeModal}
          />

          <View style={styles.modalCard}>
            {/* Edit profile */}
            {activeModal === "profile" && (
              <>
                <Text style={styles.modalTitle}>Edit Profile</Text>

                <View style={styles.editPhotoContainer}>
                  <Pressable
                    style={styles.editAvatar}
                    onPress={openProfilePhotoOptions}
                    disabled={photoLoading || saving}
                    accessibilityRole="button"
                    accessibilityLabel="Change profile photo"
                  >
                    {profilePhoto ? (
                      <Image
                        source={{ uri: profilePhoto }}
                        style={styles.avatarImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <Ionicons
                        name="person-outline"
                        size={42}
                        color={colors.primary}
                      />
                    )}
                  </Pressable>

                  <Pressable
                    onPress={openProfilePhotoOptions}
                    disabled={photoLoading || saving}
                  >
                    <Text style={styles.changePhotoText}>
                      {photoLoading ? "Updating..." : "Change Profile Photo"}
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.inputLabel}>Name</Text>

                <TextInput
                  style={styles.input}
                  value={nameInput}
                  onChangeText={setNameInput}
                  placeholder="Enter your name"
                  placeholderTextColor={muted}
                  maxLength={50}
                  editable={!saving}
                />

                <Text style={styles.inputLabel}>Email</Text>

                <View style={styles.readOnlyInput}>
                  <Text style={styles.readOnlyText}>{user?.email}</Text>
                </View>

                <Pressable
                  style={[styles.saveButton, saving && styles.disabled]}
                  onPress={handleSaveName}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveText}>Save</Text>
                  )}
                </Pressable>
              </>
            )}

            {/* Monthly budget */}
            {activeModal === "budget" && (
              <>
                <Text style={styles.modalTitle}>Monthly Budget</Text>

                <Text style={styles.modalDescription}>
                  Set your monthly spending limit.
                </Text>

                <Text style={styles.inputLabel}>Budget ({budgetCurrency})</Text>

                <TextInput
                  style={styles.input}
                  value={budgetInput}
                  onChangeText={setBudgetInput}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={muted}
                  editable={!saving}
                />

                <Pressable
                  style={[styles.saveButton, saving && styles.disabled]}
                  onPress={handleSaveBudget}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveText}>Save</Text>
                  )}
                </Pressable>
              </>
            )}

            {/* Default currency */}
            {activeModal === "currency" && (
              <>
                <Text style={styles.modalTitle}>Default Currency</Text>

                {currencies.map((currency) => (
                  <Pressable
                    key={currency}
                    style={styles.modalOption}
                    disabled={saving}
                    onPress={async () => {
                      await updatePreference("defaultCurrency", currency);
                    }}
                  >
                    <Text style={styles.optionText}>{currency}</Text>

                    {defaultCurrency === currency && (
                      <Ionicons
                        name="checkmark-circle"
                        size={23}
                        color={colors.secondary}
                      />
                    )}
                  </Pressable>
                ))}
              </>
            )}

            {/* Notification preferences */}
            {activeModal === "notifications" && (
              <>
                <Text style={styles.modalTitle}>Notifications</Text>

                <Text style={styles.modalDescription}>
                  Manage your notification preferences.
                </Text>

                {[true, false].map((option) => (
                  <Pressable
                    key={String(option)}
                    style={styles.modalOption}
                    disabled={saving}
                    onPress={() => handleUpdateNotifications(option)}
                  >
                    <Text style={styles.optionText}>
                      {option ? "On" : "Off"}
                    </Text>

                    {notificationsEnabled === option && (
                      <Ionicons
                        name="checkmark-circle"
                        size={23}
                        color={colors.secondary}
                      />
                    )}
                  </Pressable>
                ))}
              </>
            )}

            {/* Appearance preferences */}
            {activeModal === "appearance" && (
              <>
                <Text style={styles.modalTitle}>Appearance</Text>

                <Text style={styles.modalDescription}>
                  Choose your preferred appearance.
                </Text>

                {[false, true].map((option) => (
                  <Pressable
                    key={String(option)}
                    style={styles.modalOption}
                    onPress={async () => {
                      await changeTheme(option ? "dark" : "light");
                      setActiveModal(null);
                    }}
                  >
                    <Text style={styles.optionText}>
                      {option ? "Dark Mode" : "Light Mode"}
                    </Text>

                    {isDark === option && (
                      <Ionicons
                        name="checkmark-circle"
                        size={23}
                        color={colors.secondary}
                      />
                    )}
                  </Pressable>
                ))}
              </>
            )}

            {/* Cancel button */}
            <Pressable
              style={styles.cancelButton}
              onPress={closeModal}
              disabled={saving}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function ProfileScreen() {
  return (
    <SafeAreaProvider>
      <ProfileContent />
    </SafeAreaProvider>
  );
}

const createStyles = (colors, isDark) => {
  const muted = isDark ? "#AAB8AC" : "#73796B";
  const cardBackground = isDark ? "#293C30" : "#EAF0DE";

  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      width: "100%",
      maxWidth: 540,
      alignSelf: "center",
      paddingHorizontal: 24,
      paddingTop: 38,
      paddingBottom: 28,
    },

    title: {
      fontSize: 30,
      fontWeight: "800",
      color: colors.primary,
      letterSpacing: -0.8,
      marginBottom: 24,
    },

    profileCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.sage,
      borderRadius: 20,
      padding: 20,
      gap: 16,
      marginBottom: 28,
    },

    avatar: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: isDark ? "#3B5142" : "#CEDDB5",
      justifyContent: "center",
      alignItems: "center",
    },

    profileInfo: {
      flex: 1,
    },

    userName: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.primary,
      marginBottom: 4,
    },

    userEmail: {
      fontSize: 14,
      color: muted,
    },

    sectionTitle: {
      fontSize: 21,
      fontWeight: "700",
      color: colors.primary,
      marginBottom: 12,
      letterSpacing: -0.3,
    },

    section: {
      gap: 8,
      marginBottom: 26,
    },

    settingsRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: cardBackground,
      minHeight: 66,
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 16,
      gap: 12,
    },

    settingsLabel: {
      flex: 1,
      fontSize: 15,
      fontWeight: "600",
    },

    settingsValue: {
      fontSize: 13,
      fontWeight: "500",
      color: muted,
    },

    pressed: {
      opacity: 0.75,
    },

    disabled: {
      opacity: 0.5,
    },

    loading: {
      marginVertical: 30,
    },

    // Modal
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0, 0, 0, 0.4)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },

    modalCard: {
      width: "100%",
      maxWidth: 400,
      backgroundColor: colors.background,
      borderRadius: 24,
      padding: 24,
    },

    modalTitle: {
      fontSize: 23,
      fontWeight: "800",
      color: colors.primary,
      marginBottom: 16,
    },

    modalDescription: {
      fontSize: 14,
      lineHeight: 21,
      color: muted,
      marginBottom: 20,
    },

    inputLabel: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.primary,
      marginBottom: 8,
    },

    input: {
      minHeight: 50,
      borderRadius: 14,
      backgroundColor: cardBackground,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 17,
      color: colors.primary,
      marginBottom: 18,
    },

    readOnlyInput: {
      minHeight: 50,
      justifyContent: "center",
      borderRadius: 14,
      backgroundColor: isDark ? "#293C30" : "#E3E6DE",
      paddingHorizontal: 16,
      marginBottom: 18,
    },

    readOnlyText: {
      fontSize: 15,
      color: muted,
    },

    modalOption: {
      minHeight: 52,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      borderBottomWidth: 1,
      borderBottomColor: isDark ? "#405648" : "#DDE3D5",
    },

    optionText: {
      fontSize: 17,
      fontWeight: "500",
      color: colors.primary,
    },

    saveButton: {
      minHeight: 52,
      borderRadius: 16,
      backgroundColor: colors.secondary,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 6,
    },

    saveText: {
      fontSize: 16,
      fontWeight: "700",
      color: "#FFFFFF",
    },

    cancelButton: {
      alignItems: "center",
      paddingVertical: 14,
      marginTop: 8,
    },

    cancelText: {
      fontSize: 15,
      fontWeight: "600",
      color: muted,
    },

    testNotificationButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.secondary,
      minHeight: 52,
      borderRadius: 16,
      gap: 10,
      marginBottom: 16,
    },

    testNotificationText: {
      color: colors.white,
      fontSize: 16,
      fontWeight: "700",
    },

    avatarImage: {
      width: "100%",
      height: "100%",
      borderRadius: 999,
    },

    editPhotoContainer: {
      alignItems: "center",
      marginTop: 8,
      marginBottom: 24,
      gap: 12,
    },

    editAvatar: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: colors.sage,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
    },

    changePhotoText: {
      color: colors.secondary,
      fontSize: 14,
      fontWeight: "600",
    },
  });
};
