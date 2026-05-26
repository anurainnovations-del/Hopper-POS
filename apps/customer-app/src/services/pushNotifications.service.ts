import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "@/lib/supabase";

const ORDER_UPDATES_CHANNEL_ID = "order-updates";
let notificationHandlerConfigured = false;

function configureNotificationHandler() {
  if (notificationHandlerConfigured) {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () =>
      ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }) as Notifications.NotificationBehavior,
  });

  notificationHandlerConfigured = true;
}

async function ensureAndroidNotificationChannel() {
  if (Platform.OS !== "android") {
    return;
  }

  await Notifications.setNotificationChannelAsync(ORDER_UPDATES_CHANNEL_ID, {
    name: "Order Updates",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: "#2F5A44",
    sound: "default",
  });
}

function resolveExpoProjectId(): string | undefined {
  const easProjectIdFromConfig =
    (
      Constants.expoConfig?.extra as
        | { eas?: { projectId?: string } }
        | undefined
    )?.eas?.projectId || undefined;

  if (easProjectIdFromConfig) {
    return easProjectIdFromConfig;
  }

  return Constants.easConfig?.projectId;
}

async function requestNotificationPermission(): Promise<boolean> {
  const existingPermissions = await Notifications.getPermissionsAsync();
  let finalStatus = existingPermissions.status;

  if (finalStatus !== "granted") {
    const requested = await Notifications.requestPermissionsAsync();
    finalStatus = requested.status;
  }

  return finalStatus === "granted";
}

export async function registerForOrderPushNotifications(
  userId: string,
  existingToken: string | null | undefined,
): Promise<string | null> {
  try {
    if (!userId) {
      return null;
    }

    if (Platform.OS === "web") {
      return null;
    }

    if (!Constants.isDevice) {
      if (Platform.OS === "ios") {
        console.warn(
          "Push notification registration skipped: iOS simulator does not support remote push tokens.",
        );
        return null;
      }

      console.warn(
        "Running on Android emulator: attempting push token registration (requires Google Play-enabled emulator).",
      );
    }

    configureNotificationHandler();
    await ensureAndroidNotificationChannel();

    const hasPermission = await requestNotificationPermission();
    if (!hasPermission) {
      console.warn("Push notification permission was not granted.");
      return null;
    }

    const projectId = resolveExpoProjectId();
    const tokenResponse = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    const expoPushToken = tokenResponse.data;
    if (!expoPushToken) {
      console.warn("Push notification token was empty.");
      return null;
    }

    if (existingToken && existingToken === expoPushToken) {
      return expoPushToken;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        expo_push_token: expoPushToken,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (error) {
      console.warn("Failed to persist Expo push token:", error.message);
      return null;
    }

    console.log(
      "Customer Expo push token registered:",
      `${expoPushToken.slice(0, 24)}...`,
    );

    return expoPushToken;
  } catch (error) {
    console.warn("Push token registration failed:", error);
    return null;
  }
}
