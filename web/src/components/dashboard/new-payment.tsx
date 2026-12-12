"use client";

import { Check, Loader2, Smartphone, X } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/dashboard/modal";
import { useDashboard } from "@/components/dashboard/shell";
import { Select } from "@/components/select";
import { Button, Field, PaymentStatus, inputClass } from "@/components/ui";
import { ApiFailure, api, type Payment } from "@/lib/api";
import { money } from "@/lib/format";

/** Dashboard "New payment": push a mobile-money prompt to a customer's phone. */
export function NewPaymentModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { project, env } = useDashboard();
  const methods = (project?.payment_methods ?? []).filter(
    (m) => m.enabled && m.type === "mobile_money" && (env === "test" ? m.sandbox_available : m.live_enabled),
  );
  const [method, setMethod] = useState(methods[0]?.key ?? "");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ payment: Payment }>(`/dashboard/projects/${project!.id}/payment-requests`, {
        method: "POST",
        query: { environment: env },
        body: { payment_method: method, phone, amount: Number(amount), name: name || undefined, description: description || undefined },
      });
      setPayment(r.payment);
      onDone();
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Could not send the request.");
    } finally {
      setBusy(false);
    }
  }

  async function simulate(outcome: string) {
    setBusy(true);
    try {
      const r = await api<{ payment: Payment }>(`/dashboard/projects/${project!.id}/payments/${payment!.id}/simulate`, { method: "POST", body: { outcome } });
      setPayment(r.payment);
      onDone();
    } finally {
      setBusy(false);
    }
  }

  if (payment) {
    const waiting = ["requires_customer_action", "processing"].includes(payment.status);
    return (
      <Modal title="Payment request" onClose={onClose} footer={<Button onClick={onClose}>Done</Button>}>
        <div className="flex flex-col items-center py-2 text-center">
          <span className={`grid size-16 place-items-center rounded-full ${payment.status === "succeeded" ? "bg-ice text-navy-900" : waiting ? "bg-paper text-ink" : "bg-bad-soft text-bad"}`}>
            {payment.status === "succeeded" ? <Check size={28} /> : waiting ? <Smartphone size={26} /> : <X size={26} />}
          </span>
          <div className="mt-4 text-[26px] font-medium tracking-[-0.03em] text-ink tnum">{money(payment.amount, payment.currency)}</div>
          <div className="mt-2">
            <PaymentStatus status={payment.status} failed={!!payment.last_error} />
          </div>
          <p className="mt-3 max-w-[340px] text-[14px] text-ink-3">
            {waiting ? `A prompt was sent to ${payment.customer.phone}. The customer approves it with their PIN.` : payment.last_error?.message ?? "The payment is complete."}
          </p>
          {waiting && env === "test" && (
            <div className="mt-5 w-full rounded-[18px] border border-dashed border-[#e0b43a] bg-[#fff8e1] p-4">
              <div className="text-[12px] font-semibold text-[#6b4b00]">Sandbox: act as the customer</div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Button size="sm" disabled={busy} onClick={() => simulate("succeeded")}>Approve</Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => simulate("failed")}>Decline</Button>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => simulate("insufficient_funds")}>No balance</Button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title="New payment"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={send} disabled={busy || !method || !phone || !amount}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Smartphone size={15} />} Send prompt
          </Button>
        </>
      }
    >
      <p className="mb-4 text-[14px] text-ink-3">We&apos;ll send a payment prompt to your customer&apos;s phone. They approve it with their mobile money PIN.</p>
      <div className="space-y-4">
        <Field label="Mobile money network">
          <Select label="Mobile money network" value={method} onChange={setMethod} options={methods.map((m) => ({ value: m.key, label: m.name }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Customer phone" hint={env === "test" ? "Any number works in the sandbox." : undefined}>
            <input className={inputClass} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0754 123 456" autoFocus />
          </Field>
          <Field label="Amount (TZS)">
            <input className={inputClass} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} placeholder="25000" />
          </Field>
        </div>
        <Field label="Customer name" hint="Optional.">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Description" hint="Optional. For your records.">
          <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Order 2041" />
        </Field>
        {error && <p className="text-[13.5px] text-bad">{error}</p>}
      </div>
    </Modal>
  );
}
