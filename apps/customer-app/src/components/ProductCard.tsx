import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image } from "react-native";

export interface ProductCardData {
  id: string | number;
  name: string;
  image_url?: string | null;
  price?: number;
}

interface ProductCardProps {
  product: ProductCardData;
  onPress: () => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onPress,
}) => {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.88}
    >
      <View style={styles.imageWrapper}>
        <Image
          source={{
            uri: product.image_url || "https://via.placeholder.com/200",
          }}
          style={styles.image}
        />
        {product.price != null && (
          <View style={styles.priceBadge}>
            <Text style={styles.priceText}>₱{product.price.toFixed(2)}</Text>
          </View>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    width: 160,
    height: 200,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    marginRight: 14,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.09,
    shadowRadius: 12,
    elevation: 4,
    overflow: "hidden",
  },
  imageWrapper: {
    width: "100%",
    height: 140,
    position: "relative",
  },
  image: {
    width: "100%",
    height: "100%",
    backgroundColor: "#F0F0F0",
  },
  priceBadge: {
    position: "absolute",
    bottom: 10,
    right: 10,
    backgroundColor: "#2C2C2C",
    borderRadius: 10,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  priceText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.1,
  },
  info: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: "center",
  },
  name: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1A1A1A",
    lineHeight: 18,
    letterSpacing: -0.1,
  },
});
