import { handleStripeEvent, verifyWebhook } from "@/server/billing";

export const runtime = "nodejs";

/** Webhook Stripe : signature vérifiée sur le corps brut, puis synchronisation de l'abonnement. */
export async function POST(req: Request) {
  const raw = await req.text();
  let event;
  try {
    event = verifyWebhook(raw, req.headers.get("stripe-signature"));
  } catch {
    return new Response("Signature invalide", { status: 400 });
  }
  try {
    await handleStripeEvent(event);
  } catch (e) {
    console.error("[stripe] webhook", event.type, e);
    return new Response("Erreur", { status: 500 }); // Stripe renverra l'événement
  }
  return Response.json({ received: true });
}
