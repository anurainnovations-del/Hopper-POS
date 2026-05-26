import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import { ChevronLeft, Bell, Globe, Moon, Shield, ChevronRight } from "lucide-react-native";

interface SettingToggle {
  id: string;
  icon: any;
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (v: boolean) => void;
}

export const SettingsScreen: React.FC = () => {
  const navigation = useNavigation();
  const [notifications, setNotifications] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [locationAccess, setLocationAccess] = useState(true);

  const toggleItems: SettingToggle[] = [
    {
      id: "notifications",
      icon: Bell,
      title: "Push Notifications",
      subtitle: "Order updates and promotions",
      value: notifications,
      onChange: setNotifications,
    },
    {
      id: "darkMode",
      icon: Moon,
      title: "Dark Mode",
      subtitle: "Coming soon",
      value: darkMode,
      onChange: setDarkMode,
    },
    {
      id: "location",
      icon: Shield,
      title: "Location Access",
      subtitle: "Used for nearest store detection",
      value: locationAccess,
      onChange: setLocationAccess,
    },
  ];

  const navItems = [
    {
      id: "language",
      icon: Globe,
      title: "Language",
      subtitle: "English (default)",
    },
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft size={24} color="#2C2C2C" strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Toggles */}
        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.card}>
          {toggleItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <View
                key={item.id}
                style={[
                  styles.settingRow,
                  idx < toggleItems.length - 1 && styles.settingRowBorder,
                ]}
              >
                <View style={styles.settingLeft}>
                  <View style={styles.settingIconContainer}>
                    <Icon size={18} color="#2C2C2C" strokeWidth={2} />
                  </View>
                  <View style={styles.settingText}>
                    <Text style={styles.settingTitle}>{item.title}</Text>
                    <Text style={styles.settingSubtitle}>{item.subtitle}</Text>
                  </View>
                </View>
                <Switch
                  value={item.value}
                  onValueChange={item.onChange}
                  trackColor={{ false: "#E0E0E0", true: "#2F5A44" }}
                  thumbColor="#FFFFFF"
                />
              </View>
            );
          })}
        </View>

        {/* Nav Items */}
        <Text style={styles.sectionTitle}>General</Text>
        <View style={styles.card}>
          {navItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <View
                key={item.id}
                style={[
                  styles.settingRow,
                  idx < navItems.length - 1 && styles.settingRowBorder,
                ]}
              >
                <View style={styles.settingLeft}>
                  <View style={styles.settingIconContainer}>
                    <Icon size={18} color="#2C2C2C" strokeWidth={2} />
                  </View>
                  <View style={styles.settingText}>
                    <Text style={styles.settingTitle}>{item.title}</Text>
                    <Text style={styles.settingSubtitle}>{item.subtitle}</Text>
                  </View>
                </View>
                <ChevronRight size={18} color="#CCCCCC" strokeWidth={2} />
              </View>
            );
          })}
        </View>

        <View style={styles.versionBox}>
          <Text style={styles.versionText}>Hopper POS v1.0.0</Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F6F6",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 60,
    paddingBottom: 16,
    paddingHorizontal: 20,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F6F6F6",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2C2C2C",
    letterSpacing: -0.3,
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    gap: 12,
    paddingBottom: 60,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#999999",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    paddingHorizontal: 4,
    marginTop: 4,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  settingRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  settingIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F6F6F6",
    alignItems: "center",
    justifyContent: "center",
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2C2C2C",
    marginBottom: 2,
  },
  settingSubtitle: {
    fontSize: 12,
    color: "#999999",
  },
  versionBox: {
    alignItems: "center",
    paddingVertical: 20,
  },
  versionText: {
    fontSize: 12,
    color: "#CCCCCC",
  },
});
