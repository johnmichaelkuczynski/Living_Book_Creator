import { useState } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

interface AddCreditsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreditsAdded: (newBalance: number) => void;
}

const ZHI_TIERS = [
  { id: "zhi-1", name: "ZHI 1", description: "Basic tier - Best for light usage", packages: [[5, 4275000], [10, 8977500], [25, 23512500], [50, 51300000], [100, 115425000]] },
  { id: "zhi-2", name: "ZHI 2", description: "Standard tier - Balanced option", packages: [[5, 106840], [10, 224360], [25, 587625], [50, 1282100], [100, 2883400]] },
  { id: "zhi-3", name: "ZHI 3", description: "Professional tier - For regular users", packages: [[5, 702000], [10, 1474200], [25, 3861000], [50, 8424000], [100, 18954000]] },
  { id: "zhi-4", name: "ZHI 4", description: "Premium tier - Maximum value", packages: [[5, 6410255], [10, 13461530], [25, 35256400], [50, 76923050], [100, 173176900]] },
] as const;

function PaymentForm({ credits, price, tierName, onSuccess, onCancel }: {
  credits: number;
  price: number;
  tierName: string;
  onSuccess: (balance: number) => void;
  onCancel: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const [processing, setProcessing] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;
    setProcessing(true);
    try {
      const confirmation = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: `${window.location.origin}/payment-success` },
        redirect: "if_required",
      });
      if (confirmation.error) throw new Error(confirmation.error.message);
      if (confirmation.paymentIntent?.status !== "succeeded") throw new Error("Payment was not completed");
      const sessionToken = localStorage.getItem("sessionToken");
      const response = await fetch("/api/credits/add", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ paymentIntentId: confirmation.paymentIntent.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not add credits");
      toast({ title: "Payment successful", description: `${credits.toLocaleString()} credits added.` });
      onSuccess(data.credits);
    } catch (error) {
      toast({ title: "Payment failed", description: error instanceof Error ? error.message : "Please try again", variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-md bg-muted p-4">
        <div className="text-sm text-muted-foreground">You're purchasing</div>
        <div className="text-lg font-bold">{credits.toLocaleString()} credits</div>
        <div className="text-sm text-muted-foreground">{tierName} - ${price}</div>
      </div>
      <PaymentElement />
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={processing} className="flex-1">Cancel</Button>
        <Button type="submit" disabled={!stripe || processing} className="flex-1">{processing ? "Processing..." : `Pay $${price}`}</Button>
      </div>
    </form>
  );
}

export function AddCreditsDialog({ open, onOpenChange, onCreditsAdded }: AddCreditsDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [stripeInstance, setStripeInstance] = useState<Stripe | null>(null);
  const [selection, setSelection] = useState<{ credits: number; price: number; tierName: string } | null>(null);

  function reset() {
    setClientSecret(null);
    setStripeInstance(null);
    setSelection(null);
  }

  async function selectPackage(tierId: string, tierName: string, price: number, credits: number) {
    setLoading(true);
    try {
      const sessionToken = localStorage.getItem("sessionToken");
      if (!sessionToken) throw new Error("Visitor workspace is still loading");
      const publicKey = import.meta.env.VITE_STRIPE_PUBLIC_KEY;
      if (!publicKey) throw new Error("Payment system is not configured");
      const stripe = await loadStripe(publicKey);
      if (!stripe) throw new Error("Payment system could not be loaded");
      const response = await fetch("/api/create-payment-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionToken}` },
        body: JSON.stringify({ tierId, packagePrice: price }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start payment");
      setStripeInstance(stripe);
      setClientSecret(data.clientSecret);
      setSelection({ credits, price, tierName });
    } catch (error) {
      toast({ title: "Payment unavailable", description: error instanceof Error ? error.message : "Please try again", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) reset(); onOpenChange(next); }}>
      <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-[700px]">
        <DialogHeader>
          <DialogTitle>{clientSecret ? "Complete Payment" : "Add Credits"}</DialogTitle>
          <DialogDescription>{clientSecret ? "Enter your payment details to complete the purchase." : "Choose a credit package. Credits are used for AI operations."}</DialogDescription>
        </DialogHeader>
        {clientSecret && stripeInstance && selection ? (
          <Elements stripe={stripeInstance} options={{ clientSecret }}>
            <PaymentForm
              {...selection}
              onCancel={reset}
              onSuccess={(balance) => { onCreditsAdded(balance); reset(); onOpenChange(false); }}
            />
          </Elements>
        ) : (
          <div className="space-y-4">
            {ZHI_TIERS.map(tier => (
              <Card key={tier.id}>
                <CardHeader>
                  <CardTitle className="text-lg">{tier.name}</CardTitle>
                  <CardDescription>{tier.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {tier.packages.map(([price, credits]) => (
                      <Button
                        key={price}
                        variant="outline"
                        className="h-auto flex-col py-3"
                        disabled={loading}
                        onClick={() => selectPackage(tier.id, tier.name, price, credits)}
                        data-testid={`button-add-credits-${tier.id}-${price}`}
                      >
                        <span className="text-lg font-bold">${price}</span>
                        <span className="text-xs text-muted-foreground">{credits.toLocaleString()}</span>
                        <span className="text-xs text-muted-foreground">credits</span>
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}