import { useServerFn } from "@tanstack/react-start";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkPayment, payWithMpesa } from "@/lib/payments.functions";

type Props = {
  kind: "premium" | "whatsapp_unlock" | "audio_call_unlock" | "video_call_unlock";
  targetUserId?: string;
  label: string;
  onPaid: () => void;
};

const POLL_MS = 4000;
const MAX_POLLS = 30;

// Sends an M-Pesa prompt to the member's phone, then waits for the result.
export function MpesaPay({ kind, targetUserId, label, onPaid }: Props) {
  const pay = useServerFn(payWithMpesa);
  const check = useServerFn(checkPayment);
  const id = useId();
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "waiting">("idle");
  const [note, setNote] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setState("sending");
    setNote("");
    try {
      const started = await pay({ data: { kind, targetUserId: targetUserId ?? null, phone } });
      if (!alive.current) return;
      if (started.status === "error") {
        setState("idle");
        setNote(started.message);
        return;
      }
      if (started.status === "done") {
        onPaid();
        return;
      }
      setState("waiting");
      setNote("Check your phone and enter your M-Pesa PIN.");
      for (let i = 0; i < MAX_POLLS; i++) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        if (!alive.current) return;
        const result = await check({ data: { paymentId: started.paymentId } });
        if (!alive.current) return;
        if (result.status === "success") {
          onPaid();
          return;
        }
        if (result.status === "failed" || result.status === "not_found") {
          setState("idle");
          setNote("The payment did not go through. Please try again.");
          return;
        }
      }
      setState("idle");
      setNote("We have not received the payment yet. If you paid, reload this page in a minute.");
    } catch {
      if (!alive.current) return;
      setState("idle");
      setNote("Something went wrong. Please try again.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 text-left">
      <div className="space-y-2">
        <Label htmlFor={id}>M-Pesa phone number</Label>
        <Input
          id={id}
          type="tel"
          inputMode="tel"
          placeholder="07XX XXX XXX"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          maxLength={20}
          required
          className="bg-card"
        />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={state !== "idle"}>
        {state === "sending"
          ? "Sending prompt…"
          : state === "waiting"
            ? "Waiting for payment…"
            : label}
      </Button>
      {note ? (
        <p role="status" className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          {note}
        </p>
      ) : null}
    </form>
  );
}
