import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useNavigation } from "@react-navigation/native";
import {
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Phone,
  Mail,
} from "lucide-react-native";

const FAQ_ITEMS = [
  {
    question: "How do I place an order?",
    answer:
      "Browse stores from the Stores tab, select items, add them to your cart, and proceed to checkout. Pay with cash on delivery when your order arrives.",
  },
  {
    question: "Can I cancel an order?",
    answer:
      "Orders can be cancelled before they are confirmed by the store. Once confirmed, please contact the store for assistance.",
  },
  {
    question: "How does delivery work?",
    answer:
      "Our riders will pick up your order from the nearest Hopper POS location and deliver it straight to your address.",
  },
  {
    question: "What payment methods are accepted?",
    answer:
      "We currently accept Cash on Delivery only. More payment methods like GCash and cards are coming soon.",
  },
  {
    question: "How do I track my order?",
    answer:
      "Go to the Orders tab to see your active orders and their status in real-time.",
  },
];

export const HelpSupportScreen: React.FC = () => {
  const navigation = useNavigation();
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const toggle = (idx: number) => {
    setExpandedId((prev) => (prev === idx ? null : idx));
  };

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
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={styles.headerRight} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={styles.heroCard}>
          <Text style={styles.heroEmoji}>👋</Text>
          <Text style={styles.heroTitle}>How can we help?</Text>
          <Text style={styles.heroSubtitle}>
            Browse our FAQ or get in touch with us directly.
          </Text>
        </View>

        {/* FAQ */}
        <Text style={styles.sectionTitle}>Frequently Asked Questions</Text>
        <View style={styles.faqCard}>
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = expandedId === idx;
            return (
              <TouchableOpacity
                key={idx}
                style={[styles.faqItem, idx < FAQ_ITEMS.length - 1 && styles.faqItemBorder]}
                onPress={() => toggle(idx)}
                activeOpacity={0.7}
              >
                <View style={styles.faqHeader}>
                  <Text style={styles.faqQuestion}>{item.question}</Text>
                  {isOpen ? (
                    <ChevronUp size={18} color="#999" strokeWidth={2} />
                  ) : (
                    <ChevronDown size={18} color="#999" strokeWidth={2} />
                  )}
                </View>
                {isOpen && (
                  <Text style={styles.faqAnswer}>{item.answer}</Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Contact */}
        <Text style={styles.sectionTitle}>Contact Us</Text>
        <View style={styles.contactCard}>
          <TouchableOpacity
            style={styles.contactRow}
            onPress={() => Linking.openURL("tel:+639000000000")}
          >
            <View style={styles.contactIcon}>
              <Phone size={20} color="#2F5A44" strokeWidth={2} />
            </View>
            <View style={styles.contactText}>
              <Text style={styles.contactTitle}>Call Us</Text>
              <Text style={styles.contactDetail}>+63 900 000 0000</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.contactDivider} />

          <TouchableOpacity
            style={styles.contactRow}
            onPress={() => Linking.openURL("mailto:support@hopperpos.com")}
          >
            <View style={styles.contactIcon}>
              <Mail size={20} color="#2F5A44" strokeWidth={2} />
            </View>
            <View style={styles.contactText}>
              <Text style={styles.contactTitle}>Email</Text>
              <Text style={styles.contactDetail}>support@hopperpos.com</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.contactDivider} />

          <TouchableOpacity style={styles.contactRow}>
            <View style={styles.contactIcon}>
              <MessageCircle size={20} color="#2F5A44" strokeWidth={2} />
            </View>
            <View style={styles.contactText}>
              <Text style={styles.contactTitle}>Live Chat</Text>
              <Text style={styles.contactDetail}>Coming soon</Text>
            </View>
          </TouchableOpacity>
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
  heroCard: {
    backgroundColor: "#2C2C2C",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  heroEmoji: {
    fontSize: 36,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    fontSize: 14,
    color: "rgba(255,255,255,0.6)",
    textAlign: "center",
    lineHeight: 20,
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
  faqCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  faqItem: {
    padding: 16,
  },
  faqItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
  },
  faqHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  faqQuestion: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2C2C2C",
    flex: 1,
    lineHeight: 20,
  },
  faqAnswer: {
    fontSize: 14,
    color: "#666666",
    lineHeight: 20,
    marginTop: 10,
  },
  contactCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    gap: 14,
  },
  contactDivider: {
    height: 1,
    backgroundColor: "#F5F5F5",
    marginHorizontal: 16,
  },
  contactIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(255, 0, 0, 0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  contactText: {
    flex: 1,
  },
  contactTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#2C2C2C",
    marginBottom: 2,
  },
  contactDetail: {
    fontSize: 13,
    color: "#999999",
  },
});
