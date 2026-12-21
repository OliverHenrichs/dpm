// First, before anything that creates styles: web's static renderer loads the
// routes directly and never runs `index.ts`, which does the same on device.
import "@/src/common/theme/adoptServerStyles";
import "@/src/common/theme/unistyles";
import { restoreStoredLanguage } from "@/src/i18n";
import React, { useEffect, useState } from "react";
import { Platform } from "react-native";
import {
  StyleSheet,
  useUnistyles,
  withUnistyles,
} from "react-native-unistyles";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { Drawer, getDrawerStatusFromState } from "expo-router/drawer";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { ThemeProvider } from "@/src/common/components/ThemeContext";
import ServerStyles from "@/src/common/theme/ServerStyles";
import { ActivePatternListProvider } from "@/src/pattern/data/components/ActivePatternListContext";
import { AnonymizeJobsProvider } from "@/src/anonymize/jobs/AnonymizeJobsContext";
import DrawerContent from "@/src/common/components/DrawerContent";
import WhatsNewHint from "@/src/changelog/components/WhatsNewHint";
import UpdatePrompt from "@/src/changelog/components/UpdatePrompt";
import ShareInHandler from "@/src/videoLinks/components/ShareInHandler";
import {
  DRAWER_ROUTES,
  LIST_GROUP,
} from "@/src/common/components/DrawerRoutes";

// Reading the stored language and theme are round trips to AsyncStorage, and
// the app has already come up in English and the system theme by then.
// Holding the splash over that gap keeps someone who chose Bengali, or dark,
// from seeing a frame of English, or light, first.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Already hidden, or unavailable on this platform: the app still works,
  // it just starts a beat earlier.
});

export default function RootLayout() {
  const [languageRestored, setLanguageRestored] = useState(false);
  const [themeRestored, setThemeRestored] = useState(false);

  useEffect(() => {
    restoreStoredLanguage()
      .catch((error) => {
        console.log("Could not restore the stored language:", error);
      })
      // The splash comes down either way. A store we cannot read is a reason
      // to start in English, never a reason not to start.
      .finally(() => setLanguageRestored(true));
  }, []);

  useEffect(() => {
    if (languageRestored && themeRestored) void SplashScreen.hideAsync();
  }, [languageRestored, themeRestored]);

  // The tree stays mounted throughout, rendering in English until the stored
  // language lands. Returning null here instead would hide the swap just as
  // well on a device, but static rendering is on for web, and it would leave
  // every pre-rendered route an empty shell.
  return (
    <ThemeProvider onRestored={() => setThemeRestored(true)}>
      <ServerStyles />
      <AppDrawer />
    </ThemeProvider>
  );
}

function AppDrawer() {
  const { t } = useTranslation();
  const { theme, rt } = useUnistyles();

  return (
    <ActivePatternListProvider>
      {/* The app's theme, not the system's: someone who picked light on a
          dark phone would otherwise get white icons on a white bar. */}
      <StatusBar style={rt.themeName === "dark" ? "light" : "dark"} />
      <AnonymizeJobsProvider>
        <AppSafeAreaView style={styles.flexView}>
          <Drawer
            screenOptions={{
              drawerPosition: "right",
              headerShown: false,
              // No swipe-to-open on Android. Android 10+ binds the system back
              // gesture to *both* screen edges and consumes the outermost band,
              // so a right-edge swipe is simultaneously "go back" and "open the
              // drawer" and which one you get depends on how many pixels in you
              // started. It also stole pans from the network graph. Every screen
              // renders AppHeader, which has an always-visible menu button, so
              // nothing is lost. iOS keeps it: the interactive pop gesture there
              // is left-edge only, and the drawer is on the right.
              swipeEnabled: Platform.OS !== "android",
              swipeEdgeWidth: 40,
              // Navigator options, not a view's style prop: read the theme
              // here so a theme switch re-renders them.
              drawerStyle: {
                width: 260,
                backgroundColor: theme.colors.background,
              },
              drawerActiveTintColor: theme.colors.primary,
              drawerInactiveTintColor: theme.colors.textMuted,
              drawerLabelStyle: {
                ...theme.typography.body,
                fontWeight: "500",
                color: theme.colors.text,
              },
            }}
            drawerContent={(props) => (
              <DrawerContent
                navigation={props.navigation}
                isOpen={
                  getDrawerStatusFromState(props.state, "closed") === "open"
                }
              />
            )}
          >
            {DRAWER_ROUTES.map((route) => (
              <Drawer.Screen
                key={route.name}
                name={route.name}
                options={{ title: t(route.titleKey) }}
              />
            ))}
            {/* The active list's tabs (app/(list)/). Declared after the lists, so the app
                still opens on them. */}
            <Drawer.Screen name={LIST_GROUP} />
          </Drawer>
        </AppSafeAreaView>
        {/* After an update, what changed since the version last seen. */}
        <WhatsNewHint />
        {/* A newer version on Google Play: Play's dialog, then restart once downloaded. */}
        <UpdatePrompt />
        {/* A link or a video shared to DPM from another app (src/videoLinks/). */}
        <ShareInHandler />
      </AnonymizeJobsProvider>
    </ActivePatternListProvider>
  );
}

// A third-party view: on web it renders a plain react-native-web View, which
// cannot read a Unistyles style, so it drops `flex: 1` and the whole app
// collapses to zero height. `withUnistyles` hands it plain styles instead.
const AppSafeAreaView = withUnistyles(SafeAreaView);

const styles = StyleSheet.create((theme) => ({
  flexView: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
}));
