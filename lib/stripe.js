import Stripe from 'stripe';
export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY;
let client;
export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (!client) client = new Stripe(process.env.STRIPE_SECRET_KEY, { appInfo: { name: 'Nexus Jur' } });
  return client;
}
