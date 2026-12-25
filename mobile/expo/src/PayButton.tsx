import { useRef } from "react";
import { KeewayButton } from "@keeway/react-native";
import { confirmOrder, startCheckout } from "./api";

/** The ready-made button. It opens and closes the checkout for you. */
export function PayButton({ productId, say }: { productId: string; say: (text: string) => void }) {
  const reference = useRef("");

  return (
    <KeewayButton
      fetchClientSecret={async () => {
        say("");
        const checkout = await startCheckout(productId);
        reference.current = checkout.reference;
        return checkout.clientSecret;
      }}
      onSent={({ amount }) => {
        // Less or more cancels the order, so only "exact" is worth a check.
        if (amount !== "exact") return say(`You sent ${amount} than the order. All of the money goes back by itself.`);
        confirmOrder(reference.current).then(say, (err: Error) => say(err.message));
      }}
      onFailed={({ reason }) => say(reason === "cancelled" ? "You cancelled. Nothing was paid." : "Time ran out. Please try again.")}
      onError={(err) => say(`Something went wrong: ${err.message}`)}
    />
  );
}
