"use client";

import { ArrowRight } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, Field, cx, inputClass } from "@/components/ui";
import { ApiFailure, api, session, type User } from "@/lib/api";

export function RegisterForm() {
  const router = useRouter();
  const prefill = useSearchParams().get("email") ?? "";
  const [form, setForm] = useState({ name: "", organization: "", email: prefill, password: "", account_type: "company" as "company" | "individual" });
  const [error, setError] = useState<{ message: string; param?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ token: string; user: User }>("/dashboard/register", {
        method: "POST",
        body: { ...form, organization: form.organization || undefined, device_name: "web" },
      });
      session.set(res.token);
      router.push("/dashboard/projects?new=1");
    } catch (err) {
      setError(err instanceof ApiFailure ? { message: err.message, param: err.error.param } : { message: "Could not reach 2kPay. Check your connection." });
      setBusy(false);
    }
  }

  const err = (p: string) => (error?.param === p ? error.message : undefined);

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-[10px] bg-line-2 p-1" role="radiogroup" aria-label="Account type">
        {(["company", "individual"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={form.account_type === t}
            onClick={() => setForm({ ...form, account_type: t })}
            className={cx("h-8 rounded-[8px] text-[13px] font-medium transition", form.account_type === t ? "bg-white text-ink shadow-card" : "text-ink-3 hover:text-ink-2")}
          >
            {t === "company" ? "Business" : "Individual"}
          </button>
        ))}
      </div>
      <Field label="Full name" error={err("name")}>
        <input className={inputClass} autoComplete="name" required value={form.name} onChange={set("name")} />
      </Field>
      {form.account_type === "company" && (
        <Field label="Business name" hint="You can add verification documents later." error={err("organization")}>
          <input className={inputClass} autoComplete="organization" value={form.organization} onChange={set("organization")} />
        </Field>
      )}
      <Field label="Work email" error={err("email")}>
        <input className={inputClass} type="email" autoComplete="email" required value={form.email} onChange={set("email")} />
      </Field>
      <Field label="Password" hint="At least 10 characters, with letters and numbers." error={err("password")}>
        <input className={inputClass} type="password" autoComplete="new-password" required minLength={10} value={form.password} onChange={set("password")} />
      </Field>
      {error && !error.param && <p className="rounded-[10px] bg-bad-soft px-3 py-2.5 text-[13px] text-bad" role="alert">{error.message}</p>}
      <Button type="submit" className="w-full" size="lg" disabled={busy}>
        {busy ? "Creating account…" : <>Create account <ArrowRight size={16} /></>}
      </Button>
      <p className="text-[12px] leading-relaxed text-ink-3">By creating an account you agree to the sandbox terms. Live processing requires business verification.</p>
    </form>
  );
}
