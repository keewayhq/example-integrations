import { useEffect, useState } from "react";
import { AccessibilityInfo, ScrollView, StyleSheet, Text, View } from "react-native";
import { getProducts, type Product } from "./api";
import { OwnButton } from "./OwnButton";
import { PayButton } from "./PayButton";

export function Shop() {
  const [products, setProducts] = useState<Product[]>([]);
  const [message, setMessage] = useState("");

  function say(text: string) {
    setMessage(text);
    if (text) AccessibilityInfo.announceForAccessibility(text);
  }

  useEffect(() => {
    getProducts().then(setProducts, (err: Error) => say(err.message));
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text accessibilityRole="header" style={styles.title}>
        Sample shop
      </Text>
      <Text style={styles.muted}>Test mode. No real money moves.</Text>
      {products.map((product) => (
        <View key={product.id} style={styles.product}>
          <Text accessibilityRole="header" style={styles.name}>
            {product.name}
          </Text>
          <Text style={styles.price}>
            {product.currency} {product.amount}
          </Text>
          <PayButton productId={product.id} say={say} />
          <OwnButton product={product} say={say} />
        </View>
      ))}
      <Text style={styles.message}>{message}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 16 },
  title: { fontSize: 28, fontWeight: "700", color: "#111418" },
  muted: { fontSize: 16, color: "#59616A" },
  product: { gap: 12, padding: 20, borderWidth: 1, borderColor: "#DDE1E6", borderRadius: 12, backgroundColor: "#FFFFFF" },
  name: { fontSize: 18, fontWeight: "600", color: "#111418" },
  price: { fontSize: 16, color: "#111418" },
  message: { fontSize: 16, fontWeight: "600", color: "#111418" },
});
