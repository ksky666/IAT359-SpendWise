import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const REMINDER_ID = "spendwise-monthly-review";

const getNotificationKey = (uid) => `@spendwise_notifications_${uid}`;

// Display notifications while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Request notification permission.
async function requestNotificationPermission() {
  if (Platform.OS === "web") {
    return false;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("monthly-review", {
      name: "Monthly Review",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const existingPermission = await Notifications.getPermissionsAsync();

  if (existingPermission.granted) {
    return true;
  }

  const permission = await Notifications.requestPermissionsAsync();

  return permission.granted;
}

// Load the user's notification preference.
export async function loadNotificationPreference(uid) {
  if (!uid) return false;

  const value = await AsyncStorage.getItem(getNotificationKey(uid));

  return value === "true";
}

// Cancel the existing monthly reminder.
export async function cancelMonthlyReminder() {
  if (Platform.OS === "web") return;

  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
}

// Schedule a reminder for the first day of every month.
async function scheduleMonthlyReminder() {
  await cancelMonthlyReminder();

  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,

    content: {
      title: "Time for your monthly review!",
      body: "Review last month's spending and plan ahead for the new month.",
      sound: "default",
    },

    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
      day: 1,
      hour: 10,
      minute: 0,
      ...(Platform.OS === "android" ? { channelId: "monthly-review" } : {}),
    },
  });
}

// Update the notification preference.
export async function updateNotificationPreference(uid, enabled) {
  if (!uid) {
    throw new Error("User ID is required");
  }

  if (enabled) {
    const granted = await requestNotificationPermission();

    if (!granted) {
      await cancelMonthlyReminder();

      await AsyncStorage.setItem(getNotificationKey(uid), "false");

      return false;
    }

    await scheduleMonthlyReminder();
  } else {
    await cancelMonthlyReminder();
  }

  await AsyncStorage.setItem(getNotificationKey(uid), String(enabled));

  return enabled;
}

// Restore the reminder when the user logs in.
export async function restoreMonthlyReminder(uid) {
  await cancelMonthlyReminder();

  if (!uid || Platform.OS === "web") {
    return false;
  }

  const enabled = await loadNotificationPreference(uid);

  if (!enabled) return false;

  const permission = await Notifications.getPermissionsAsync();

  if (!permission.granted) {
    await AsyncStorage.setItem(getNotificationKey(uid), "false");

    return false;
  }

  await scheduleMonthlyReminder();

  return true;
}

export async function sendTestNotification() {
  const granted = await requestNotificationPermission();

  if (!granted) return false;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Time for your monthly review!",
      body: "Review last month's spending and plan ahead for the new month.",
      sound: "default",
    },

    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      ...(Platform.OS === "android" ? { channelId: "monthly-review" } : {}),
    },
  });

  return true;
}
