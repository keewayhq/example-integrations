import { useRef } from "react";
import { KeewayButton } from "@keeway/react-native";
import { confirmOrder, startCheckout } from "./api";

/** The ready-made button. It opens and closes the checkout for you. */
export function PayButton({ productId, say }: { productId: string; say: (text: string) => void }) {
  const reference = useRef("");

  return (
    <KeewayButton
      createSession={async () => {
        say("");
        const checkout = await startCheckout(productId);
        reference.current = checkout.reference;
        return checkout.sessionId;
      }}
      onSuccess={() => confirmOrder(reference.current).then(say, (err: Error) => say(err.message))}
      // The checkout stays open, so the customer can pay again.
      onPaymentFailed={({ reason }) => say(`Payment failed (${reason}). The money goes back by itself.`)}
      onCancel={() => say("You closed the checkout. Nothing was paid.")}
      onExpired={() => say("The checkout ran out of time. Please try again.")}
      onError={(err) => say(`Something went wrong: ${err.message}`)}
    />
  );
}
