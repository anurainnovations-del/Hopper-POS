import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  User,
  MapPin,
  CreditCard,
  HelpCircle,
  Settings,
  LogOut,
  ChevronRight,
  ShoppingBag,
} from "lucide-react-native";
import { EditProfileModal } from "@/components";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useNavigation } from "@react-navigation/native";
import type { CompositeNavigationProp } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { HomeTabParamList, MainStackParamList } from "@/navigation/types";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface MenuItem {
  id: string;
  icon: any;
  title: string;
  subtitle?: string;
  onPress?: () => void;
}

export const AccountScreen: React.FC = () => {
  const { user, profile, signOut } = useAuth();
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [orderCount, setOrderCount] = useState<number | null>(null);
  const [totalSpent, setTotalSpent] = useState<number | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  type AccountNavigationProp = CompositeNavigationProp<
    BottomTabNavigationProp<HomeTabParamList, "Account">,
    NativeStackNavigationProp<MainStackParamList>
  >;
  const navigation = useNavigation<AccountNavigationProp>();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!profile?.id) return;
    const fetchStats = async () => {
      setLoadingStats(true);
      try {
        const { data, error } = await supabase
          .from("orders")
          .select("total_amount")
          .eq("customer_id", profile.id);

        if (!error && data) {
          setOrderCount(data.length);
          setTotalSpent(
            data.reduce((sum: number, o: any) => sum + (o.total_amount ?? 0), 0)
          );
        }
      } catch (e) {
        console.error("Error fetching stats:", e);
      } finally {
        setLoadingStats(false);
      }
    };
    fetchStats();
  }, [profile?.id]);

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: async () => {
          try {
            await signOut();
          } catch (_) {
            Alert.alert("Error", "Failed to log out. Please try again.");
          }
        },
      },
    ]);
  };

  const menuItems: MenuItem[] = [
    {
      id: "1",
      icon: ShoppingBag,
      title: "My Orders",
      subtitle: "View your order history",
      onPress: () => navigation.navigate("Orders"),
    },
    {
      id: "2",
      icon: MapPin,
      title: "Delivery Addresses",
      subtitle: "Manage your saved addresses",
      onPress: () => navigation.navigate("DeliveryAddresses"),
    },
    {
      id: "3",
      icon: CreditCard,
      title: "Payment Methods",
      subtitle: "Cash on Delivery",
      onPress: () => navigation.navigate("PaymentMethods"),
    },
    {
      id: "4",
      icon: Settings,
      title: "Settings",
      subtitle: "App preferences & privacy",
      onPress: () => navigation.navigate("Settings"),
    },
    {
      id: "5",
      icon: HelpCircle,
      title: "Help & Support",
      subtitle: "Get help with your orders",
      onPress: () => navigation.navigate("HelpSupport"),
    },
  ];

  const formatCurrency = (amount: number) => {
    if (amount >= 1000) {
      return `₱${(amount / 1000).toFixed(1)}k`;
    }
    return `₱${amount.toFixed(0)}`;
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top + 10, 60) }]}>
        <Text style={styles.headerTitle}>Account<Text style={{color: "#2F5A44"}}>.</Text></Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 130 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileHeader}>
            <Image
              source={{
                uri: profile?.avatar_url || "https://i.pravatar.cc/150",
              }}
              style={styles.avatar}
            />
            <View style={styles.profileInfo}>
              <Text style={styles.profileName}>
                {profile?.full_name || "Guest User"}
              </Text>
              <Text style={styles.profileEmail}>
                {user?.email || "No email"}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.editButton}
              activeOpacity={0.7}
              onPress={() => setIsEditModalVisible(true)}
            >
              <Text style={styles.editButtonText}>Edit</Text>
            </TouchableOpacity>
          </View>

          {/* Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              {loadingStats ? (
                <ActivityIndicator size="small" color="#2F5A44" />
              ) : (
                <Text style={styles.statValue}>{orderCount ?? 0}</Text>
              )}
              <Text style={styles.statLabel}>Orders</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              {loadingStats ? (
                <ActivityIndicator size="small" color="#2F5A44" />
              ) : (
                <Text style={styles.statValue}>
                  {formatCurrency(totalSpent ?? 0)}
                </Text>
              )}
              <Text style={styles.statLabel}>Total Spent</Text>
            </View>
          </View>
        </View>

        {/* Menu Items */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Settings</Text>
          <View style={styles.menuList}>
            {menuItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.menuItem,
                    idx === menuItems.length - 1 && styles.menuItemLast,
                  ]}
                  activeOpacity={0.7}
                  onPress={item.onPress}
                >
                  <View style={styles.menuItemLeft}>
                    <View style={styles.menuIconContainer}>
                      <Icon width={20} height={20} color="#2C2C2C" strokeWidth={2} />
                    </View>
                    <View style={styles.menuTextContainer}>
                      <Text style={styles.menuTitle}>{item.title}</Text>
                      {item.subtitle && (
                        <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
                      )}
                    </View>
                  </View>
                  <ChevronRight width={20} height={20} color="#CCCCCC" strokeWidth={2} />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          style={styles.logoutButton}
          activeOpacity={0.8}
          onPress={handleLogout}
        >
          <LogOut width={20} height={20} color="#2F5A44" strokeWidth={2} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <View style={[styles.footer, { marginBottom: 16 + insets.bottom }]}>
          <Text style={styles.footerText}>Version 1.0.0</Text>
          <Text style={styles.footerText}>© 2026 Hopper POS</Text>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <EditProfileModal
        visible={isEditModalVisible}
        phoneNumber={profile?.phone || ""}
        onClose={() => setIsEditModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F8F8",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 130,
  },
  header: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    backgroundColor: "#FFFFFF",
    zIndex: 10, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 4
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#2C2C2C",
  },
  profileCard: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  profileHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
    gap: 14,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "#F5F5F5",
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: 19,
    fontWeight: "700",
    color: "#2C2C2C",
    marginBottom: 4,
    letterSpacing: -0.2,
  },
  profileEmail: {
    fontSize: 13,
    color: "#999999",
  },
  editButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#2F5A44",
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2F5A44",
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  statItem: {
    alignItems: "center",
    flex: 1,
    gap: 4,
    minHeight: 44,
    justifyContent: "center",
  },
  statValue: {
    fontSize: 22,
    fontWeight: "700",
    color: "#2C2C2C",
  },
  statLabel: {
    fontSize: 13,
    color: "#999999",
  },
  statDivider: {
    width: 1,
    backgroundColor: "#F0F0F0",
    marginVertical: 4,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#999999",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 12,
    paddingHorizontal: 24,
  },
  menuList: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 20,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  menuItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  menuIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F8F8F8",
    justifyContent: "center",
    alignItems: "center",
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2C2C2C",
    marginBottom: 2,
  },
  menuSubtitle: {
    fontSize: 12,
    color: "#999999",
  },
  logoutButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    marginHorizontal: 20,
    marginTop: 24,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#2F5A44",
  },
  logoutText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#2F5A44",
  },
  footer: {
    alignItems: "center",
    marginTop: 28,
    marginBottom: 16,
    gap: 4,
  },
  footerText: {
    fontSize: 12,
    color: "#CCCCCC",
  },
});
