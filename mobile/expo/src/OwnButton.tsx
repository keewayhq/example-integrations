import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { KeewayCheckout } from "@keeway/react-native";
import { confirmOrder, startCheckout, type Product } from "./api";

/** Your own button. KeewayCheckout is only the sheet: it shows while it has a client secret. */
export function OwnButton({ product, say }: { product: Product; say: (text: string) => void }) {
  const [checkout, setCheckout] = useState<{ clientSecret: string; reference: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function open() {
    say("");
    setBusy(true);
    try {
      setCheckout(await startCheckout(product.id));
    } catch (err) {
      say((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy, disabled: busy }}
        disabled={busy}
        onPress={open}
        style={[styles.button, busy && styles.busy]}
      >
        <Text style={styles.label}>Buy {product.name}</Text>
      </Pressable>
      <KeewayCheckout
        clientSecret={checkout?.clientSecret ?? null}
        onClose={() => setCheckout(null)}
        onSent={({ amount }) => {
          // Less or more cancels the order, so only "exact" is worth a check.
          if (amount !== "exact") return say(`You sent ${amount} than the order. All of the money goes back by itself.`);
          confirmOrder(checkout!.reference).then(say, (err: Error) => say(err.message));
        }}
        onFailed={({ reason }) => say(reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again.")}
        onError={(err) => say(`Something went wrong: ${err.message}`)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 8, borderWidth: 1, borderColor: "#111418" },
  busy: { opacity: 0.5 },
  label: { fontSize: 16, fontWeight: "600", color: "#111418" },
});
