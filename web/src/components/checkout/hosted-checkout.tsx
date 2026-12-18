"use client";

import { ArrowRight, Check, Clock3, Loader2, Lock, ShieldCheck, Smartphone, TriangleAlert, X } from "lucide-react";
import Image from "next/image";
import { use, useCallback, useEffect, useState } from "react";
import { MethodMark } from "@/components/dashboard/payments-table";
import { cx } from "@/components/ui";
import type { CustomField, PublicCheckout } from "@/lib/api";
import { money } from "@/lib/format";

/* Customer-facing copy. Swahili when the merchant's profile says so. */
const T = {
  en: {
    pay: "Pay", payWith: "Pay with", phone: "Mobile money number", name: "Your name", email: "Email", optional: "optional",
    amount: "Amount", enterAmount: "Enter amount", between: (a: string, b: string) => `Between ${a} and ${b}`,
    check: "Check your phone", approve: (amt: string, m: string) => `Enter your PIN to approve ${amt} on ${m}.`,
    waiting: "Waiting for approval…", paid: "Payment received", paidBody: "Thank you. A confirmation has been sent to the merchant.",
    back: "Return to merchant", failed: "Payment not completed", retry: "You can try again.",
    expired: "This payment link has expired", cancelled: "This payment link was cancelled", closedBody: "Ask the merchant for a new link.",
    secure: "Secured by 2kPay", sandbox: "Sandbox: no real money moves", items: "Order summary", total: "Total",
    actAs: "Sandbox: act as the customer", approveBtn: "Approve", declineBtn: "Decline", noFunds: "No balance",
    notFound: "Payment link not found", notFoundBody: "Check the link and try again.",
  },
  sw: {
    pay: "Lipa", payWith: "Lipa kwa", phone: "Namba ya simu ya pesa", name: "Jina lako", email: "Barua pepe", optional: "si lazima",
    amount: "Kiasi", enterAmount: "Weka kiasi", between: (a: string, b: string) => `Kati ya ${a} na ${b}`,
    check: "Angalia simu yako", approve: (amt: string, m: string) => `Weka PIN yako kuthibitisha ${amt} kwa ${m}.`,
    waiting: "Inasubiri uthibitisho…", paid: "Malipo yamepokelewa", paidBody: "Asante. Mfanyabiashara amejulishwa.",
    back: "Rudi kwa mfanyabiashara", failed: "Malipo hayajakamilika", retry: "Unaweza kujaribu tena.",
    expired: "Kiungo hiki cha malipo kimeisha muda", cancelled: "Kiungo hiki cha malipo kimesitishwa", closedBody: "Omba kiungo kipya kwa mfanyabiashara.",
    secure: "Imelindwa na 2kPay", sandbox: "Majaribio: hakuna pesa halisi", items: "Muhtasari wa oda", total: "Jumla",
    actAs: "Majaribio: jifanye mteja", approveBtn: "Thibitisha", declineBtn: "Kataa", noFunds: "Salio halitoshi",
    notFound: "Kiungo cha malipo hakipatikani", notFoundBody: "Hakiki kiungo na ujaribu tena.",
  },
};

/** Readable text on any brand colour. */
function onColor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#141414" : "#ffffff";
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/checkout/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error?.message ?? "Something went wrong. Try again."), { status: res.status, field: data.error?.param });
  return data as T;
}

export function HostedCheckout({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [co, setCo] = useState<PublicCheckout | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(() => {
    call<PublicCheckout>(code)
      .then(setCo)
      .catch((e: { status?: number }) => e.status === 404 && setMissing(true));
  }, [code]);

  useEffect(load, [load]);

  // Poll while the customer approves on their phone.
  useEffect(() => {
    if (co?.state !== "awaiting_approval") return;
    const id = setInterval(load, 2500);
    return () => clearInterval(id);
  }, [co?.state, load]);

  if (missing) return <Shell><Closed title={T.en.notFound} body={T.en.notFoundBody} /></Shell>;
  if (!co) {
    return (
      <Shell>
        <div className="grid h-80 place-items-center">
          <Loader2 className="animate-spin text-ink-4" />
        </div>
      </Shell>
    );
  }
  return <Checkout co={co} setCo={setCo} code={code} />;
}

function Shell({ children, livemode = true, t = T.en }: { children: React.ReactNode; livemode?: boolean; t?: (typeof T)["en"] }) {
  return (
    <div className="min-h-dvh bg-paper px-4 py-6 sm:py-14">
      <div className="mx-auto w-full max-w-[460px]">
        {!livemode && (
          <div className="mb-3 flex items-center justify-center gap-2 rounded-full bg-[#ffd05d] px-4 py-2 text-[13px] font-medium text-[#3d2c00]">
            <TriangleAlert size={14} /> {t.sandbox}
          </div>
        )}
        {children}
        <div className="mt-5 flex items-center justify-center gap-1.5 text-[12.5px] text-ink-4">
          <Lock size={12} /> {t.secure}
        </div>
      </div>
    </div>
  );
}

function Checkout({ co, setCo, code }: { co: PublicCheckout; setCo: (c: PublicCheckout) => void; code: string }) {
  const t = T[co.merchant.locale] ?? T.en;
  const brand = co.merchant.brand_color;
  const ink = onColor(brand);
  const fmt = (n: number) => money(n, co.currency);

  const [method, setMethod] = useState(co.payment?.payment_method ?? co.methods[0]?.key ?? "");
  const [phone, setPhone] = useState(co.customer.phone ?? "");
  const [name, setName] = useState(co.customer.name ?? "");
  const [email, setEmail] = useState(co.customer.email ?? "");
  const [amount, setAmount] = useState(co.amount ? String(co.amount) : "");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const due = co.allow_custom_amount ? Number(amount || 0) : (co.amount ?? 0);
  const methodName = co.methods.find((m) => m.key === (co.payment?.payment_method ?? method))?.name ?? "";

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setCo(await call<PublicCheckout>(`${code}/pay`, {
        payment_method: method, phone, name: name || undefined, email: email || undefined,
        amount: co.allow_custom_amount ? due : undefined, fields,
      }));
    } catch (err) {
      const x = err as Error & { field?: string };
      setError({ message: x.message, field: x.field });
    } finally {
      setBusy(false);
    }
  }

  async function simulate(outcome: string) {
    setBusy(true);
    try {
      setCo(await call<PublicCheckout>(`${code}/sandbox`, { outcome }));
    } finally {
      setBusy(false);
    }
  }

  // Send the customer back to the merchant shortly after success.
  useEffect(() => {
    if (co.state !== "paid" || !co.redirect_url) return;
    const id = setTimeout(() => window.location.assign(co.redirect_url!), 4000);
    return () => clearTimeout(id);
  }, [co.state, co.redirect_url]);

  const header = (
    <div className="flex items-center gap-3 px-6 pt-6 text-left">
      {co.merchant.logo_url ? (
        <Image src={co.merchant.logo_url} alt="" width={44} height={44} unoptimized className="size-11 rounded-xl object-cover ring-1 ring-black/5" />
      ) : (
        <span className="grid size-11 place-items-center rounded-xl text-[16px] font-semibold" style={{ background: brand, color: ink }}>
          {co.merchant.name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="min-w-0">
        <div className="truncate text-[16px] font-semibold text-ink">{co.merchant.name}</div>
        {co.merchant.website && <div className="truncate text-[13px] text-ink-3">{co.merchant.website.replace(/^https?:\/\//, "")}</div>}
      </div>
    </div>
  );

  if (co.state === "expired" || co.state === "cancelled") {
    return (
      <Shell livemode={co.livemode} t={t}>
        <div className="rounded-2xl bg-white shadow-float ring-1 ring-line pb-2">{header}<Closed title={co.state === "expired" ? t.expired : t.cancelled} body={t.closedBody} /></div>
      </Shell>
    );
  }

  if (co.state === "paid") {
    return (
      <Shell livemode={co.livemode} t={t}>
        <div className="rounded-2xl bg-white shadow-float ring-1 ring-line pb-8 text-center">
          {header}
          <div className="mx-auto mt-10 grid size-20 place-items-center rounded-full" style={{ background: brand, color: ink }}>
            <Check size={36} strokeWidth={2.6} />
          </div>
          <h1 className="headline mt-6 text-[30px] text-ink">{t.paid}</h1>
          <div className="mt-2 text-[26px] font-medium tracking-[-0.03em] text-ink tnum">{fmt(co.amount_paid ?? due)}</div>
          <p className="mx-auto mt-3 max-w-[300px] text-[15px] text-ink-3">{co.display.success_message || t.paidBody}</p>
          {co.redirect_url && (
            <a href={co.redirect_url} className="mx-6 mt-7 flex h-13 items-center justify-center gap-2 rounded-full py-3.5 text-[15px] font-medium" style={{ background: brand, color: ink }}>
              {t.back} <ArrowRight size={16} />
            </a>
          )}
        </div>
      </Shell>
    );
  }

  if (co.state === "awaiting_approval") {
    return (
      <Shell livemode={co.livemode} t={t}>
        <div className="rounded-2xl bg-white shadow-float ring-1 ring-line pb-8 text-center">
          {header}
          <div className="relative mx-auto mt-10 grid size-24 place-items-center">
            <span className="absolute inset-0 animate-ping rounded-full opacity-20" style={{ background: brand }} />
            <span className="relative grid size-20 place-items-center rounded-full" style={{ background: brand, color: ink }}>
              <Smartphone size={34} />
            </span>
          </div>
          <h1 className="headline mt-6 text-[28px] text-ink">{t.check}</h1>
          <p className="mx-auto mt-2 max-w-[320px] text-[15px] leading-relaxed text-ink-2">{t.approve(fmt(due || co.amount_paid || co.amount || 0), methodName)}</p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-paper px-4 py-2 text-[13px] text-ink-3">
            <Clock3 size={14} /> {t.waiting}
          </div>
          {!co.livemode && (
            <div className="mx-6 mt-8 rounded-[20px] border border-dashed border-[#e0b43a] bg-[#fff8e1] p-4 text-left">
              <div className="text-[12.5px] font-semibold text-[#6b4b00]">{t.actAs}</div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button disabled={busy} onClick={() => simulate("succeeded")} className="h-10 rounded-full bg-navy-900 text-[13px] font-medium text-white disabled:opacity-50">{t.approveBtn}</button>
                <button disabled={busy} onClick={() => simulate("failed")} className="h-10 rounded-full bg-white text-[13px] font-medium text-ink ring-1 ring-line disabled:opacity-50">{t.declineBtn}</button>
                <button disabled={busy} onClick={() => simulate("insufficient_funds")} className="h-10 rounded-full bg-white text-[13px] font-medium text-ink ring-1 ring-line disabled:opacity-50">{t.noFunds}</button>
              </div>
            </div>
          )}
        </div>
      </Shell>
    );
  }

  const showItems = co.line_items.length > 0 && co.display.show_line_items !== false;
  const fieldError = (k: string) => (error?.field === k ? error.message : null);

  return (
    <Shell livemode={co.livemode} t={t}>
      <div className="overflow-hidden rounded-2xl bg-white shadow-float ring-1 ring-line">
        {header}

        <div className="px-6 pt-6">
          {co.allow_custom_amount ? (
            <label className="block">
              <span className="text-[13px] text-ink-3">{t.enterAmount}</span>
              <div className="mt-1 flex items-baseline gap-2 border-b-2 border-ink pb-1">
                <span className="text-[20px] font-medium text-ink-3">{co.currency}</span>
                <input
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
                  className="w-full bg-transparent text-[36px] font-medium tracking-[-0.04em] text-ink outline-none tnum"
                  placeholder="0"
                  aria-label={t.amount}
                />
              </div>
              <span className="mt-1.5 block text-[12.5px] text-ink-3">{t.between(fmt(co.min_amount ?? 0), fmt(co.max_amount ?? 0))}</span>
            </label>
          ) : (
            <>
              <div className="text-[13px] text-ink-3">{t.amount}</div>
              <div className="mt-1 text-[40px] font-medium leading-none tracking-[-0.04em] text-ink tnum">{fmt(co.amount ?? 0)}</div>
            </>
          )}
          {co.description && co.display.show_description !== false && <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{co.description}</p>}
        </div>

        {showItems && (
          <div className="mx-6 mt-5 rounded-[20px] bg-paper p-4">
            <div className="text-[12.5px] font-medium text-ink-3">{t.items}</div>
            <ul className="mt-3 space-y-2.5">
              {co.line_items.map((li, i) => (
                <li key={i} className="flex items-start justify-between gap-3 text-[14.5px]">
                  <span className="text-ink">
                    {li.name} <span className="text-ink-3">× {li.quantity}</span>
                  </span>
                  <span className="shrink-0 text-ink tnum">{fmt(li.unit_price * li.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-line pt-3 text-[15px] font-semibold text-ink">
              {t.total} <span className="tnum">{fmt(co.amount ?? 0)}</span>
            </div>
          </div>
        )}

        <form onSubmit={pay} className="space-y-4 p-6">
          {co.state === "failed" && co.payment?.failure_message && (
            <div className="flex gap-3 rounded-[18px] bg-[#fdecea] p-4 text-[14px] text-[#8a1c13]">
              <X size={18} className="mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold">{t.failed}</div>
                {co.payment.failure_message} {t.retry}
              </div>
            </div>
          )}

          <div>
            <div className="mb-2 text-[13px] font-medium text-ink">{t.payWith}</div>
            <div className="grid grid-cols-2 gap-2">
              {co.methods.map((m) => (
                <button
                  type="button"
                  key={m.key}
                  onClick={() => setMethod(m.key)}
                  aria-pressed={method === m.key}
                  className={cx("flex items-center gap-2.5 rounded-xl p-3 text-left text-[14px] font-medium transition", method === m.key ? "ring-2 ring-ink" : "ring-1 ring-line hover:ring-ink-4")}
                >
                  <MethodMark method={m.key} size={30} />
                  {m.name}
                </button>
              ))}
            </div>
          </div>

          <Input label={t.phone} value={phone} onChange={setPhone} type="tel" inputMode="tel" placeholder="07XX XXX XXX" autoComplete="tel" required error={fieldError("phone")} />
          <Input label={`${t.name} (${t.optional})`} value={name} onChange={setName} autoComplete="name" />
          {(co.merchant.collect_email || email) && (
            <Input label={co.merchant.collect_email ? t.email : `${t.email} (${t.optional})`} value={email} onChange={setEmail} type="email" autoComplete="email" required={co.merchant.collect_email} error={fieldError("email")} />
          )}
          {co.custom_fields.map((f) => (
            <Field key={f.key} f={f} value={fields[f.key] ?? ""} onChange={(v) => setFields({ ...fields, [f.key]: v })} error={fieldError(`fields.${f.key}`)} optional={t.optional} />
          ))}

          {error && !error.field?.match(/^(phone|email|fields\.)/) && <p className="text-[14px] text-[#b42318]">{error.message}</p>}

          <button
            type="submit"
            disabled={busy || !method || !phone || (co.allow_custom_amount && !due)}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-full text-[16px] font-semibold transition disabled:opacity-50"
            style={{ background: brand, color: ink }}
          >
            {busy ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
            {co.display.button_text || `${t.pay} ${due ? fmt(due) : ""}`}
          </button>
        </form>
      </div>
    </Shell>
  );
}

function Closed({ title, body }: { title: string; body: string }) {
  return (
    <div className="px-6 py-10 text-center">
      <div className="mx-auto grid size-16 place-items-center rounded-full bg-paper text-ink-3">
        <Clock3 size={28} />
      </div>
      <h1 className="headline mt-5 text-[24px] text-ink">{title}</h1>
      <p className="mt-2 text-[15px] text-ink-3">{body}</p>
    </div>
  );
}

const box = "h-12 w-full rounded-[10px] bg-paper px-4 text-[15px] text-ink outline-none ring-1 ring-transparent transition placeholder:text-ink-4 focus:bg-white focus:ring-2 focus:ring-ink";

function Input({ label, value, onChange, error, ...rest }: { label: string; value: string; onChange: (v: string) => void; error?: string | null } & Omit<React.ComponentProps<"input">, "onChange" | "value">) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
      <input {...rest} value={value} onChange={(e) => onChange(e.target.value)} className={cx(box, error && "ring-2 ring-[#e3262b]")} />
      {error && <span className="mt-1 block text-[13px] text-[#b42318]">{error}</span>}
    </label>
  );
}

function Field({ f, value, onChange, error, optional }: { f: CustomField; value: string; onChange: (v: string) => void; error: string | null; optional: string }) {
  const label = f.required ? f.label : `${f.label} (${optional})`;
  if (f.type === "textarea") {
    return (
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
        <textarea value={value} onChange={(e) => onChange(e.target.value)} required={f.required} placeholder={f.placeholder ?? undefined} rows={3} className={cx(box, "h-auto py-3", error && "ring-2 ring-[#e3262b]")} />
        {error && <span className="mt-1 block text-[13px] text-[#b42318]">{error}</span>}
      </label>
    );
  }
  if (f.type === "select") {
    return (
      <div>
        <span className="mb-1.5 block text-[13px] font-medium text-ink">{label}</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={f.label}>
          {(f.options ?? []).map((o) => (
            <button type="button" role="radio" aria-checked={value === o} key={o} onClick={() => onChange(o)} className={cx("rounded-full px-4 py-2 text-[14px]", value === o ? "bg-ink text-white" : "bg-paper text-ink-2")}>
              {o}
            </button>
          ))}
        </div>
        {error && <span className="mt-1 block text-[13px] text-[#b42318]">{error}</span>}
      </div>
    );
  }
  const type = { email: "email", phone: "tel", number: "number", date: "date", text: "text" }[f.type] ?? "text";
  return <Input label={label} value={value} onChange={onChange} type={type} required={f.required} placeholder={f.placeholder ?? undefined} error={error} />;
}
