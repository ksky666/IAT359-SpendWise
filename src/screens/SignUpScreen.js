import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  StyleSheet,
} from "react-native";

import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../firebaseConfig";
import { useTheme } from "../ThemeContext";

export default function SignUpScreen() {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);

  const muted = isDark ? "#AAB8AC" : "#7B8B7F";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSignUp() {
    if (!email.trim() || !password) {
      Alert.alert("Missing information", "Enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const result = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );

      await setDoc(doc(db, "users", result.user.uid), {
        email: result.user.email,
        monthlyBudget: 0,
        defaultCurrency: "CAD",
        setupCompleted: false,
      });
    } catch (error) {
      Alert.alert("Sign up failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Sign Up</Text>

      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={muted}
        autoCapitalize="none"
        keyboardType="email-address"
        keyboardAppearance={isDark ? "dark" : "light"}
        autoComplete="email"
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        style={styles.input}
        placeholder="Password"
        placeholderTextColor={muted}
        keyboardAppearance={isDark ? "dark" : "light"}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <Pressable
        style={[styles.button, loading && styles.disabledButton]}
        onPress={handleSignUp}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Creating..." : "Create Account"}
        </Text>
      </Pressable>
    </View>
  );
}

// Create styles based on the current appearance
function createStyles(colors, isDark) {
  return StyleSheet.create({
    container: {
      flex: 1,
      justifyContent: "center",
      paddingHorizontal: 28,
      backgroundColor: colors.background,
    },

    title: {
      fontSize: 32,
      fontWeight: "700",
      color: colors.primary,
      marginBottom: 48,
    },

    input: {
      backgroundColor: colors.sage,
      borderRadius: 12,
      paddingHorizontal: 18,
      height: 56,
      fontSize: 16,
      color: colors.primary,
      marginBottom: 16,
    },

    button: {
      backgroundColor: isDark ? "#83B78B" : colors.primary,
      borderRadius: 12,
      height: 56,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 12,
    },

    disabledButton: {
      opacity: 0.6,
    },

    buttonText: {
      color: isDark ? "#15392B" : colors.white,
      fontSize: 17,
      fontWeight: "600",
    },
  });
}
