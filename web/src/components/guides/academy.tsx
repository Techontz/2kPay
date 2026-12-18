"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Select } from "@/components/select";
import { cx } from "@/components/ui";
import { SAMPLES, type Sample } from "./samples";
import { CodeTabs, PhonePrompt, TestNumbers, WhatsAppShare } from "./visuals";

type Lesson = {
  id: string;
  /** Short name in the lesson list. */
  name: string;
  title: string;
  intro: string;
  steps: [title: string, body: string][];
  /** Shown beside the text: code for developers, a picture of the step for business owners. */
  code?: Sample[];
  aside?: ReactNode;
  below?: ReactNode;
  cta?: { href: string; label: string };
};

const art = (name: string) => <Image unoptimized src={`/sculptures/${name}.webp`} alt="" width={240} height={240} className="merchant-art size-[200px]" />;

const BUSINESS: Lesson[] = [
  {
    id: "start", name: "Get started", title: "Create your first project", intro: "One project for each shop, app or website.",
    steps: [
      ["Name it", "Open Projects and choose New project."],
      ["Pick your networks", "M-Pesa, Mixx by Yas, Airtel Money and more."],
      ["Practise first", "In Test mode, no real money moves."],
    ],
    aside: art("folder"),
    cta: { href: "/dashboard/projects", label: "Open Projects" },
  },
  {
    id: "verify", name: "Verify", title: "Verify your business", intro: "Our team checks every business before it takes real money.",
    steps: [
      ["Add your details", "Your legal name, TIN, phone and address."],
      ["Upload your documents", "We list what you need for your account type."],
      ["Submit", "If something needs fixing, we tell you what."],
    ],
    aside: art("shield"),
    cta: { href: "/dashboard/verification", label: "Start verification" },
  },
  {
    id: "link", name: "Payment links", title: "Get paid with a link", intro: "No website needed. Send a link, get paid.",
    steps: [
      ["Create it", "Enter an amount and a short description."],
      ["Share it", "Send it on WhatsApp or SMS."],
      ["Get paid", "The link turns Paid when your customer pays."],
    ],
    aside: <WhatsAppShare />,
    cta: { href: "/dashboard/links", label: "Create a link" },
  },
  {
    id: "brand", name: "Your brand", title: "Put your brand on checkout", intro: "Your logo, your colour, your language.",
    steps: [
      ["Create a profile", "Upload your logo and pick a colour."],
      ["Choose a language", "English or Kiswahili."],
      ["Make it the default", "New links will use it."],
    ],
    aside: art("card"),
    cta: { href: "/dashboard/profiles", label: "Open profiles" },
  },
  {
    id: "request", name: "In person", title: "Get paid at the counter", intro: "Send a payment prompt to your customer\u2019s phone.",
    steps: [
      ["Start a payment", "Enter the phone number and amount."],
      ["They approve", "Your customer types their PIN."],
      ["See the result", "The payment updates in your dashboard."],
    ],
    aside: <PhonePrompt />,
    cta: { href: "/dashboard/payments", label: "Open Payments" },
  },
  {
    id: "refund", name: "Refunds", title: "Refund a customer", intro: "Send back all of a payment, or part of it.",
    steps: [
      ["Find the payment", "Search by reference, phone or ID."],
      ["Choose the amount", "It goes back to your customer\u2019s wallet."],
    ],
    aside: art("wallet"),
    cta: { href: "/dashboard/payments", label: "Open Payments" },
  },
  {
    id: "live", name: "Go live", title: "Start taking real payments", intro: "Once you are verified and tested, ask to go live.",
    steps: [
      ["Finish the checklist", "You will find it on Home."],
      ["Request access", "Our team reviews it in Settings."],
      ["Turn off Test mode", "Your test data stays separate."],
    ],
    aside: art("Business"),
    cta: { href: "/dashboard/settings", label: "Open Settings" },
  },
];

const DEVELOPERS: Lesson[] = [
  {
    id: "keys", name: "Authentication", title: "Authentication", intro: "Send your secret key with every request.",
    steps: [
      ["Create a key", "Copy it straight away. We show it once."],
      ["Keep it on your server", "Never in an app or a browser."],
      ["Lock it down", "Limit it to your server\u2019s IP addresses."],
    ],
    code: SAMPLES.keys,
    cta: { href: "/dashboard/developers", label: "Get your keys" },
  },
  {
    id: "collect", name: "Payments", title: "Collect a payment", intro: "Create a payment, then send the prompt to your customer\u2019s phone.",
    steps: [
      ["Create", "Send whole numbers: 25000 is TZS 25,000."],
      ["Confirm", "Your customer gets a PIN prompt."],
      ["Wait for the webhook", "If the status is unknown_outcome, do not charge again."],
    ],
    code: SAMPLES.collect,
  },
  {
    id: "test", name: "Testing", title: "Test every outcome", intro: "These phone numbers decide what happens in the sandbox.",
    steps: [],
    below: <TestNumbers />,
    code: SAMPLES.test,
  },
  {
    id: "checkout", name: "Hosted checkout", title: "Hosted checkout", intro: "Send customers to a payment page we host for you.",
    steps: [
      ["Create a session", "Line items must add up to the amount."],
      ["Redirect to its url", "It shows your logo, colour and language."],
      ["Deliver on the webhook", "Wait for payment.succeeded first."],
    ],
    code: SAMPLES.checkout,
  },
  {
    id: "links-api", name: "Payment links", title: "Payment links by API", intro: "A link key can only create and read payment links.",
    steps: [
      ["Create a link key", "A new key replaces the old one at once."],
      ["Use it anywhere", "Good for chatbots and internal tools."],
    ],
    code: SAMPLES["links-api"],
    cta: { href: "/dashboard/links", label: "Create a link key" },
  },
  {
    id: "webhooks", name: "Webhooks", title: "Webhooks", intro: "We tell your server the moment something happens.",
    steps: [
      ["Add an endpoint", "Copy its signing secret."],
      ["Check the signature", "Use the raw body and reject old timestamps."],
      ["Reply 2xx quickly", "We retry if you do not. Skip event ids you have seen."],
    ],
    code: SAMPLES.webhooks,
    cta: { href: "/dashboard/developers/webhooks", label: "Add an endpoint" },
  },
  {
    id: "refunds", name: "Refunds", title: "Refunds", intro: "Refund all of a payment, or part of it.",
    steps: [
      ["Create a refund", "Leave out amount to refund the rest."],
      ["Wait for the webhook", "refund.completed or refund.failed."],
    ],
    code: SAMPLES.refunds,
  },
  {
    id: "errors", name: "Errors", title: "Errors and retries", intro: "Every error has the same shape.",
    steps: [
      ["Read error.code", "Codes stay the same. Messages can change."],
      ["Retry with the same key", "The same Idempotency-Key never charges twice."],
      ["Slow down on 429", "Wait, then try again."],
    ],
    code: SAMPLES.errors,
  },
];

const TRACKS = { business: BUSINESS, developers: DEVELOPERS };

export function Academy({ track }: { track: "business" | "developers" }) {
  const lessons = TRACKS[track];
  const [i, setI] = useState(0);
  const lesson = lessons[i];
  const next = lessons[i + 1];

  function open(j: number) {
    setI(j);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="grid min-h-[calc(100dvh-112px)] grid-cols-1 rounded-[24px] bg-white p-5 sm:p-8 lg:grid-cols-[152px_minmax(0,1fr)] lg:gap-10 lg:p-10">
      <div className="mb-8 lg:hidden">
        <Select label="Lesson" tone="paper" value={lesson.id} onChange={(id) => open(lessons.findIndex((l) => l.id === id))} options={lessons.map((l) => ({ value: l.id, label: l.name }))} />
      </div>
      <nav aria-label="Lessons" className="hidden lg:block">
        <ul className="sticky top-[108px] -ml-3">
          {lessons.map((l, j) => (
            <li key={l.id}>
              <button
                onClick={() => open(j)}
                aria-current={i === j ? "true" : undefined}
                className={cx("h-10 w-full rounded-[10px] px-3 text-left text-[15px] tracking-[-0.01em] transition-colors", i === j ? "font-semibold text-navy-950" : "text-ink-3 hover:text-navy-950")}
              >
                {l.name}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <article className="grid min-w-0 content-start gap-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] xl:gap-12">
        <div className="min-w-0 max-w-[520px]">
          <h1 className="text-navy-950">{lesson.title}</h1>
          <p className="mt-4 text-[18px] leading-[1.5] tracking-[-0.01em] text-ink-2">{lesson.intro}</p>

          {lesson.steps.length > 0 && (
            <ol className="mt-10 space-y-7">
              {lesson.steps.map(([title, body]) => (
                <li key={title}>
                  <h2 className="text-[16px] !font-semibold tracking-[-0.01em] text-navy-950">{title}</h2>
                  <p className="mt-1 text-[15px] leading-[1.55] text-ink-3">{body}</p>
                </li>
              ))}
            </ol>
          )}
          {lesson.below && <div className="mt-8">{lesson.below}</div>}

          <div className="mt-11 flex flex-wrap items-center gap-x-7 gap-y-4">
            {lesson.cta && (
              <Link href={lesson.cta.href} className="inline-flex h-12 items-center rounded-full bg-navy-950 px-6 text-[15px] font-medium text-white transition-colors hover:bg-navy-800">
                {lesson.cta.label}
              </Link>
            )}
            {next && (
              <button onClick={() => open(i + 1)} className="inline-flex h-12 items-center gap-2 text-[15px] font-medium text-navy-950 hover:text-accent">
                {next.name} <ArrowRight size={17} aria-hidden />
              </button>
            )}
          </div>
        </div>

        <div className="min-w-0">
          {lesson.code ? (
            <CodeTabs key={lesson.id} samples={lesson.code} />
          ) : (
            <div className="grid min-h-[320px] place-items-center rounded-[20px] bg-[#f5f0ff] p-6 xl:min-h-[440px]">{lesson.aside}</div>
          )}
        </div>
      </article>
    </div>
  );
}
