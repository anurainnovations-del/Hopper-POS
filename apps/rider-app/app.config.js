const mapsApiKey =
  process.env.EXPO_PUBLIC_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;

module.exports = {
  expo: {
    name: "rider-app",
    slug: "rider-app",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    scheme: "riderapp",
    newArchEnabled: true,
    platforms: ["ios", "android", "web"],
    splash: {
      image: "./assets/splash-icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff",
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.pedrosrovingmarket.rider",
      config: {
        googleMapsApiKey: mapsApiKey,
      },
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          "We use your location to show live delivery routes.",
      },
    },
    android: {
      package: "com.pedrosrovingmarket.rider",
      googleServicesFile: "./google-services.json",
      permissions: ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"],
      config: {
        googleMaps: {
          apiKey: mapsApiKey,
        },
      },
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff",
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false,
      softwareKeyboardLayoutMode: "resize",
    },
    web: {
      favicon: "./assets/favicon.png",
    },
    extra: {
      eas: {
        projectId: "e3c0a571-defb-4516-bdb4-929806288928",
      },
    },
    runtimeVersion: {
      policy: "appVersion",
    },
    updates: {
      url: "https://u.expo.dev/e3c0a571-defb-4516-bdb4-929806288928",
    },
    plugins: [
      [
        "react-native-maps",
        {
          androidGoogleMapsApiKey: mapsApiKey,
        },
      ],
    ],
  },
};
