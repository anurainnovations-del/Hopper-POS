// app.config.js — replaces app.json so we can read env vars at prebuild time.
// The .env file is loaded by Expo CLI before this runs.

/** @type {import('expo/config').ExpoConfig} */
const config = {
  name: "customer-app",
  slug: "customer-app",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "light",
  scheme: "customerapp",
  platforms: ["ios", "android", "web"],
  splash: {
    image: "./assets/splash-icon.png",
    resizeMode: "contain",
    backgroundColor: "#ffffff",
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: "com.pedrosrovingmarket.customer",
    config: {
      googleMapsApiKey: process.env.EXPO_PUBLIC_MAPS_API_KEY,
    },
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        "We use your location to auto-select the nearest store.",
    },
  },
  android: {
    package: "com.pedrosrovingmarket.customer",
    googleServicesFile: "./google-services.json",
    config: {
      googleMaps: {
        apiKey: process.env.EXPO_PUBLIC_MAPS_API_KEY,
      },
    },
    permissions: [
      "ACCESS_COARSE_LOCATION",
      "ACCESS_FINE_LOCATION",
      "POST_NOTIFICATIONS",
    ],
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#ffffff",
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  extra: {
    eas: {
      projectId: "48923ea1-7d36-4150-bfd6-903b9c4e2d38",
    },
  },
  runtimeVersion: {
    policy: "appVersion",
  },
  plugins: [
    "expo-notifications",
    [
      "react-native-maps",
      {
        androidGoogleMapsApiKey: process.env.EXPO_PUBLIC_MAPS_API_KEY,
      },
    ],
  ],
  updates: {
    url: "https://u.expo.dev/48923ea1-7d36-4150-bfd6-903b9c4e2d38",
  },
};

module.exports = config;
