import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  StyleSheet,
} from "react-native";

import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebaseConfig";
import { useTheme } from "../ThemeContext";

export default function LoginScreen({ navigation }) {
  const { colors, isDark } = useTheme();
  const styles = createStyles(colors, isDark);

  const muted = isDark ? "#AAB8AC" : "#7B8B7F";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password) {
      Alert.alert("Missing information", "Enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      Alert.alert("Login failed", error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Log In</Text>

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
        onPress={handleLogin}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {loading ? "Logging in..." : "Log In"}
        </Text>
      </Pressable>

      <Pressable onPress={() => navigation.navigate("SignUp")}>
        <Text style={styles.link}>Don't have an account? Sign Up</Text>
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

    link: {
      marginTop: 24,
      textAlign: "center",
      color: isDark ? "#83B78B" : colors.secondary,
      fontSize: 15,
      fontWeight: "500",
    },
  });
}
