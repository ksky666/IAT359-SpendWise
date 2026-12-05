import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Switch,
  StyleSheet,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Image,
  Alert,
  ActivityIndicator,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";

import { updateProfile } from "firebase/auth";
import { auth } from "../firebaseConfig";
import { useTheme } from "../ThemeContext";

import { loadProfilePhoto, saveProfilePhoto } from "../profilePhotoService";

const TOTAL_STEPS = 5;

const CURRENCIES = [
  { code: "CAD", name: "Canadian Dollar" },
  { code: "USD", name: "US Dollar" },
  { code: "GBP", name: "British Pound" },
  { code: "EUR", name: "Euro" },
  { code: "HKD", name: "Hong Kong Dollar" },
  { code: "TWD", name: "New Taiwan Dollar" },
];

export default function PreferencesSetupScreen({ onComplete }) {
  const { colors, isDark, changeTheme } = useTheme();
  const styles = createStyles(colors, isDark);

  const muted = isDark ? "#AAB8AC" : "#73796B";

  const user = auth.currentUser;
  const userId = user?.uid;

  const [step, setStep] = useState(1);

  const [userName, setUserName] = useState(user?.displayName || "");

  const [profilePhoto, setProfilePhoto] = useState(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [currency, setCurrency] = useState("CAD");
  const [budget, setBudget] = useState("");
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  const [showCurrencies, setShowCurrencies] = useState(false);

  const selectedCurrency = CURRENCIES.find((item) => item.code === currency);

  // Load an existing profile photo.
  useEffect(() => {
    let active = true;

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

  // Select a profile photo from camera or gallery.
  async function chooseProfilePhoto(source) {
    if (!userId || photoLoading || saving) return;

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

      Alert.alert("Unable to save profile photo", "Please try again.");
    } finally {
      setPhotoLoading(false);
    }
  }

  // Open profile photo options.
  function openProfilePhotoOptions() {
    Alert.alert("Profile Photo", "Choose a photo source.", [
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

  // Save the user's display name to Firebase Authentication.
  async function saveUserName() {
    if (!user) {
      throw new Error("User is not signed in.");
    }

    const name =
      userName.trim() ||
      user.displayName?.trim() ||
      user.email?.split("@")[0] ||
      "User";

    await updateProfile(user, {
      displayName: name,
    });

    setUserName(name);
  }

  // Update appearance immediately.
  async function handleAppearance(mode) {
    try {
      await changeTheme(mode);
    } catch (error) {
      console.error("Appearance update error:", error);

      Alert.alert("Unable to change appearance", "Please try again.");
    }
  }

  // Go back to the previous step.
  function handleBack() {
    if (saving || photoLoading) return;

    setShowCurrencies(false);

    if (step > 1) {
      setStep(step - 1);
    }
  }

  // Save the current step and continue.
  async function handleNext() {
    if (saving || photoLoading) return;

    setShowCurrencies(false);
    setSaving(true);

    try {
      if (step === 1) {
        await saveUserName();
        setStep(2);
      } else if (step < TOTAL_STEPS) {
        setStep(step + 1);
      } else {
        await onComplete?.({
          defaultCurrency: currency,
          monthlyBudget: Number(budget) || 0,
          notificationsEnabled,
        });
      }
    } catch (error) {
      console.error("Setup error:", error);

      Alert.alert("Unable to save preferences", "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // Skip the current step.
  async function handleSkip() {
    if (saving || photoLoading) return;

    setShowCurrencies(false);
    setSaving(true);

    try {
      if (step === 1) {
        // Keep an existing name or use the email prefix.
        if (!user) {
          throw new Error("User is not signed in.");
        }

        const defaultName =
          user.displayName?.trim() || user.email?.split("@")[0] || "User";

        await updateProfile(user, {
          displayName: defaultName,
        });

        setUserName(defaultName);
        setStep(2);
      } else if (step === 2) {
        // Keep the current appearance.
        setStep(3);
      } else if (step === 3) {
        setCurrency("CAD");
        setStep(4);
      } else if (step === 4) {
        setBudget("");
        setStep(5);
      } else {
        await onComplete?.({
          defaultCurrency: currency,
          monthlyBudget: Number(budget) || 0,
          notificationsEnabled: false,
        });
      }
    } catch (error) {
      console.error("Setup skip error:", error);

      Alert.alert("Unable to continue", "Please try again.");
    } finally {
      setSaving(false);
    }
  }

  // Appearance preview card.
  function renderAppearanceOption(mode) {
    const previewDark = mode === "dark";
    const selected = isDark === previewDark;

    return (
      <TouchableOpacity
        key={mode}
        style={styles.appearanceOption}
        onPress={() => handleAppearance(mode)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
      >
        <View
          style={[
            styles.appearancePreview,
            {
              backgroundColor: previewDark ? "#141E19" : "#FAF9F5",

              borderColor: selected ? colors.secondary : "transparent",
            },
          ]}
        >
          {/* Preview title */}
          <View
            style={[
              styles.previewTitle,
              {
                backgroundColor: previewDark ? "#DEE7C8" : "#15392B",
              },
            ]}
          />

          {/* Preview budget card */}
          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: previewDark ? "#35483D" : "#DEE7C8",
              },
            ]}
          >
            <View
              style={[
                styles.previewAmount,
                {
                  backgroundColor: previewDark ? "#DEE7C8" : "#15392B",
                },
              ]}
            />

            <View
              style={[
                styles.previewProgress,
                {
                  backgroundColor: previewDark ? "#83B78B" : "#4A915E",
                },
              ]}
            />
          </View>

          {/* Preview expense rows */}
          {[1, 2].map((item) => (
            <View
              key={item}
              style={[
                styles.previewExpense,
                {
                  backgroundColor: previewDark ? "#293D32" : "#EAF0DE",
                },
              ]}
            >
              <View
                style={[
                  styles.previewCircle,
                  {
                    backgroundColor: previewDark ? "#83B78B" : "#B9D3A9",
                  },
                ]}
              />

              <View
                style={[
                  styles.previewLine,
                  {
                    backgroundColor: previewDark ? "#AAB8AC" : "#73796B",
                  },
                ]}
              />
            </View>
          ))}

          {/* Preview bottom navigation */}
          <View style={styles.previewNavigation}>
            {[
              "home-outline",
              "add-circle-outline",
              "bar-chart-outline",
              "person-outline",
            ].map((icon) => (
              <Ionicons
                key={icon}
                name={icon}
                size={13}
                color={previewDark ? "#DEE7C8" : "#15392B"}
              />
            ))}
          </View>
        </View>

        <View style={styles.appearanceLabel}>
          <Ionicons
            name={selected ? "checkmark-circle" : "ellipse-outline"}
            size={20}
            color={selected ? colors.secondary : muted}
          />

          <Text style={styles.appearanceText}>
            {previewDark ? "Dark Mode" : "Light Mode"}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View>
            {/* Header */}
            <View style={styles.header}>
              {step === 1 ? (
                <View style={styles.headerSide} />
              ) : (
                <TouchableOpacity
                  style={styles.headerSide}
                  onPress={handleBack}
                  disabled={saving || photoLoading}
                >
                  <Text style={styles.backArrow}>←</Text>
                </TouchableOpacity>
              )}

              <Text style={styles.stepText}>
                Step {step} of {TOTAL_STEPS}
              </Text>

              <TouchableOpacity
                style={[styles.headerSide, styles.skipArea]}
                onPress={handleSkip}
                disabled={saving || photoLoading}
              >
                <Text style={styles.skipText}>Skip</Text>
              </TouchableOpacity>
            </View>

            {/* Introduction */}
            <View style={styles.introduction}>
              <Text style={styles.title}>Make it yours.</Text>

              <Text style={styles.description}>
                Set up your spending preferences to get started.
              </Text>
            </View>

            {/* Step 1: Personal Profile */}
            {step === 1 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Personal Profile</Text>

                <Text style={styles.cardDescription}>
                  Personalize your account with a name and profile photo.
                </Text>

                <View style={styles.photoContainer}>
                  <TouchableOpacity
                    style={styles.avatar}
                    onPress={openProfilePhotoOptions}
                    disabled={photoLoading || saving}
                    accessibilityLabel="Add profile photo"
                  >
                    {photoLoading ? (
                      <ActivityIndicator
                        size="large"
                        color={colors.secondary}
                      />
                    ) : profilePhoto ? (
                      <Image
                        source={{ uri: profilePhoto }}
                        style={styles.avatarImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <Ionicons
                        name="person-outline"
                        size={44}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={openProfilePhotoOptions}
                    disabled={photoLoading || saving}
                  >
                    <Text style={styles.changePhotoText}>
                      {photoLoading
                        ? "Updating..."
                        : profilePhoto
                          ? "Change Profile Photo"
                          : "Add Profile Photo"}
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.inputLabel}>Username</Text>

                <TextInput
                  style={styles.nameInput}
                  placeholder="Enter your username"
                  placeholderTextColor={muted}
                  keyboardAppearance={isDark ? "dark" : "light"}
                  value={userName}
                  onChangeText={setUserName}
                  maxLength={50}
                  editable={!saving}
                  autoCapitalize="words"
                />
              </View>
            )}

            {/* Step 2: Appearance */}
            {step === 2 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Appearance</Text>

                <Text style={styles.cardDescription}>
                  Choose how SpendWise looks on your device.
                </Text>

                <View style={styles.appearanceRow}>
                  {renderAppearanceOption("light")}
                  {renderAppearanceOption("dark")}
                </View>
              </View>
            )}

            {/* Step 3: Default Currency */}
            {step === 3 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Default Currency</Text>

                <Text style={styles.cardDescription}>
                  Choose your preferred currency for tracking expenses.
                </Text>

                <TouchableOpacity
                  style={styles.currencySelector}
                  onPress={() => setShowCurrencies(!showCurrencies)}
                >
                  <Text style={styles.currencyText}>
                    {selectedCurrency.code} — {selectedCurrency.name}
                  </Text>

                  <Text style={styles.dropdownArrow}>⌄</Text>
                </TouchableOpacity>

                {showCurrencies && (
                  <View style={styles.dropdown}>
                    {CURRENCIES.map((item) => (
                      <TouchableOpacity
                        key={item.code}
                        style={styles.currencyOption}
                        onPress={() => {
                          setCurrency(item.code);
                          setShowCurrencies(false);
                        }}
                      >
                        <Text style={styles.currencyText}>
                          {item.code} — {item.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* Step 4: Monthly Budget */}
            {step === 4 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Monthly Budget</Text>

                <Text style={styles.cardDescription}>
                  How much would you like to spend each month?
                </Text>

                <View style={styles.budgetRow}>
                  <Text style={styles.budgetCurrency}>{currency}</Text>

                  <TextInput
                    style={styles.budgetInput}
                    placeholder="500"
                    placeholderTextColor={muted}
                    keyboardType="decimal-pad"
                    keyboardAppearance={isDark ? "dark" : "light"}
                    value={budget}
                    onChangeText={setBudget}
                  />
                </View>
              </View>
            )}

            {/* Step 5: Monthly Review Reminder */}
            {step === 5 && (
              <View style={styles.card}>
                <View style={styles.notificationRow}>
                  <View style={styles.notificationText}>
                    <Text style={styles.cardTitle}>Budget Notifications</Text>

                    <Text style={styles.cardTitle}>
                      Monthly Review Reminder
                    </Text>

                    <Text style={styles.cardDescription}>
                      Get a reminder at the beginning of each month to review
                      your previous month's spending.
                    </Text>
                  </View>

                  <Switch
                    value={notificationsEnabled}
                    onValueChange={setNotificationsEnabled}
                    trackColor={{
                      false: isDark ? "#53665A" : "#ADADAD",

                      true: isDark ? "#83B78B" : colors.secondary,
                    }}
                    thumbColor="#FFFFFF"
                    ios_backgroundColor={isDark ? "#53665A" : "#ADADAD"}
                  />
                </View>
              </View>
            )}
          </View>

          {/* Bottom */}
          <View style={styles.bottom}>
            <TouchableOpacity
              style={[
                styles.continueButton,
                (saving || photoLoading) && styles.disabledButton,
              ]}
              onPress={handleNext}
              disabled={saving || photoLoading}
            >
              {saving ? (
                <ActivityIndicator color={isDark ? "#15392B" : "#FFFFFF"} />
              ) : (
                <Text style={styles.continueText}>Save & Continue</Text>
              )}
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={styles.slogan}>Spend smart. Enjoy more.</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors, isDark) {
  const fieldBackground = isDark ? "#293D32" : colors.white;

  const accent = isDark ? "#83B78B" : colors.secondary;

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    flex: {
      flex: 1,
    },

    content: {
      flexGrow: 1,
      justifyContent: "space-between",
      paddingHorizontal: 28,
      paddingTop: 42,
      paddingBottom: 18,
    },

    // Header
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 48,
    },

    headerSide: {
      width: 65,
    },

    backArrow: {
      fontSize: 30,
      color: colors.primary,
    },

    stepText: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.primary,
    },

    skipArea: {
      alignItems: "flex-end",
    },

    skipText: {
      fontSize: 16,
      color: accent,
    },

    // Introduction
    introduction: {
      marginBottom: 30,
    },

    title: {
      fontSize: 28,
      fontWeight: "700",
      color: colors.primary,
      marginBottom: 6,
    },

    description: {
      fontSize: 14,
      color: colors.primary,
      lineHeight: 21,
    },

    // Cards
    card: {
      backgroundColor: colors.sage,
      borderRadius: 12,
      paddingHorizontal: 24,
      paddingVertical: 25,
    },

    cardTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.primary,
      marginBottom: 5,
    },

    cardDescription: {
      fontSize: 13,
      color: colors.primary,
      lineHeight: 19,
      marginBottom: 14,
    },

    // Personal profile
    photoContainer: {
      alignItems: "center",
      marginTop: 12,
      marginBottom: 26,
      gap: 12,
    },

    avatar: {
      width: 100,
      height: 100,
      borderRadius: 50,
      backgroundColor: fieldBackground,
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
    },

    avatarImage: {
      width: "100%",
      height: "100%",
      borderRadius: 50,
    },

    changePhotoText: {
      color: accent,
      fontSize: 14,
      fontWeight: "600",
    },

    inputLabel: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.primary,
      marginBottom: 8,
    },

    nameInput: {
      backgroundColor: fieldBackground,
      borderRadius: 10,
      paddingHorizontal: 16,
      minHeight: 50,
      fontSize: 16,
      color: colors.primary,
    },

    // Appearance
    appearanceRow: {
      flexDirection: "row",
      gap: 12,
      marginTop: 8,
    },

    appearanceOption: {
      flex: 1,
    },

    appearancePreview: {
      borderRadius: 12,
      borderWidth: 2,
      padding: 10,
      minHeight: 155,
      gap: 7,
    },

    appearanceLabel: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      marginTop: 12,
    },

    appearanceText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.primary,
    },

    previewTitle: {
      width: "65%",
      height: 7,
      borderRadius: 4,
      marginBottom: 2,
    },

    previewCard: {
      height: 44,
      borderRadius: 7,
      padding: 8,
      justifyContent: "space-between",
    },

    previewAmount: {
      width: "55%",
      height: 9,
      borderRadius: 4,
    },

    previewProgress: {
      width: "75%",
      height: 4,
      borderRadius: 3,
    },

    previewExpense: {
      height: 20,
      borderRadius: 5,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 5,
      gap: 5,
    },

    previewCircle: {
      width: 12,
      height: 12,
      borderRadius: 6,
    },

    previewLine: {
      width: "45%",
      height: 4,
      borderRadius: 2,
    },

    previewNavigation: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 3,
    },

    // Currency
    currencySelector: {
      backgroundColor: fieldBackground,
      borderRadius: 10,
      paddingHorizontal: 18,
      minHeight: 50,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    currencyText: {
      fontSize: 15,
      color: colors.primary,
      flexShrink: 1,
    },

    dropdownArrow: {
      fontSize: 23,
      color: colors.primary,
    },

    dropdown: {
      backgroundColor: fieldBackground,
      borderRadius: 10,
      marginTop: 8,
      overflow: "hidden",
    },

    currencyOption: {
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: isDark ? "#405548" : colors.sage,
    },

    // Budget
    budgetRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },

    budgetCurrency: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.primary,
    },

    budgetInput: {
      flex: 1,
      height: 50,
      backgroundColor: fieldBackground,
      borderRadius: 10,
      paddingHorizontal: 18,
      fontSize: 17,
      color: colors.primary,
    },

    // Notifications
    notificationRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    notificationText: {
      flex: 1,
      paddingRight: 12,
    },

    // Footer
    bottom: {
      paddingTop: 40,
    },

    continueButton: {
      backgroundColor: isDark ? "#83B78B" : colors.primary,
      borderRadius: 10,
      minHeight: 50,
      justifyContent: "center",
      alignItems: "center",
    },

    disabledButton: {
      opacity: 0.6,
    },

    continueText: {
      fontSize: 16,
      fontWeight: "600",
      color: isDark ? "#15392B" : colors.white,
    },

    footer: {
      alignItems: "center",
      marginTop: 52,
    },

    slogan: {
      fontSize: 13,
      color: colors.primary,
    },
  });
}
