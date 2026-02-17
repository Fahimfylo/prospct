import { Elements } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";

// Make sure to call `loadStripe` outside of a component’s render to avoid
// recreating the `Stripe` object on every render.
const stripePromise = loadStripe(
  "pk_test_51HOJOjBYfN8vip1nyFNwhRKXQoxpaYDjBvB9t3BaJWK5f9ja0ftFK2npOWQoGToTf2veCwyfVSxOkE7rHaay6g9Y00iuIGhcUj"
);

function StripeProvider({ children }) {
  return <Elements stripe={stripePromise}>{children}</Elements>;
}

export default StripeProvider;
