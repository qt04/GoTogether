export default {
  expo: {
    name: "GoTogether",
    slug: "GoTogether",
    owner: "kangaruwu",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/App_Icon.png",
    scheme: "GoTogether",
    userInterfaceStyle: "light",
    newArchEnabled: true,
    ios: {
      supportsTablet: true,
      config: {
        hereApiKey: process.env.EXPO_PUBLIC_HERE_API_KEY
      },
      bundleIdentifier: "com.kangaruwu.GoTogether",
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false
      }
    },
    android: {
      edgeToEdgeEnabled: false,
      predictiveBackGestureEnabled: false,
      navigationBar: {
        visible: true,
        backgroundColor: "#ffffff",
        style: "dark-content"
      },
      softwareKeyboardLayoutMode: "resize",
      statusBar: {
        backgroundColor: "#F4C430"
      },
      config: {
        hereApiKey: process.env.EXPO_PUBLIC_HERE_API_KEY
      },
      permissions: [
        "android.permission.ACCESS_COARSE_LOCATION",
        "android.permission.ACCESS_FINE_LOCATION"
      ],
      package: "com.kangaruwu.GoTogether"
    },
    web: {
      output: "static",
      favicon: "./assets/images/favicon.png"
    },
    plugins: [
      "expo-router",
      "expo-navigation-bar",
      [
        "expo-location",
        {
          locationAlwaysAndWhenInUsePermission: "Allow Travel App to use your location to show directions to your next activity."
        }
      ],
      [
        "expo-notifications",
        {
          icon: "./assets/images/icon.png",
          color: "#F4C430",
          sounds: [],
          mode: "production"
        }
      ],
      [
        "expo-splash-screen",
        {
          image: "./assets/images/App_Icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#ffffff",
          dark: {
            backgroundColor: "#ffffff"
          }
        }
      ]
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true
    },
    extra: {
      router: {},
      "expo-navigation-bar": {},
      hereApiKey: process.env.EXPO_PUBLIC_HERE_API_KEY,
      eas: {
        projectId: "dddf6071-5dc0-4d5e-b41a-000da28a7f42"
      }
    }
  }
};
