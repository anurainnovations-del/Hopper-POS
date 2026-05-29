const mapsApiKey =
  process.env.EXPO_PUBLIC_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;

module.exports = {
  expo: {
    name: "Hopper Rider",
    slug: "hopper-rider",
    autolinking: {
      searchPaths: ["../../node_modules"]
    },
    experiments: {
      autolinkingModuleResolution: true,
    },
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    scheme: "hopper-rider",
    owner: "hopper-foodcommerce",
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
        projectId: "ba2c9652-b956-4e9f-81fb-17efbdb8d7ba",
      },
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
      mapsApiKey: process.env.EXPO_PUBLIC_MAPS_API_KEY,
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
          "androidGoogleMapsApiKey": mapsApiKey
        }
      ]
    ],
  },
};
