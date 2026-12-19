"use client";

import { CircleAlert, CreditCard, FlaskConical, KeyRound, Link2, Smartphone, Undo2, Webhook } from "lucide-react";
import { Guide, type Topic } from "./guide";
import { SAMPLES } from "./samples";
import { CodeTabs, TestNumbers } from "./visuals";

const TOPICS: Topic[] = [
  {
    id: "keys", icon: KeyRound, name: "Authentication", title: "Authentication", intro: "Send your secret key with every request.",
    steps: [
      ["Create a key", "Copy it straight away. We show it once."],
      ["Keep it on your server", "Never in an app or a browser."],
      ["Lock it down", "Limit it to your server\u2019s IP addresses."],
    ],
    code: SAMPLES.keys,
    cta: { href: "/dashboard/developers", label: "Get your keys" },
  },
  {
    id: "collect", icon: Smartphone, name: "Payments", title: "Collect a payment", intro: "Create a payment, then send the prompt to your customer\u2019s phone.",
    steps: [
      ["Create", "Send whole numbers: 25000 is TZS 25,000."],
      ["Confirm", "Your customer gets a PIN prompt."],
      ["Wait for the webhook", "If the status is unknown_outcome, do not charge again."],
    ],
    code: SAMPLES.collect,
  },
  {
    id: "test", icon: FlaskConical, name: "Testing", title: "Test every outcome", intro: "These phone numbers decide what happens in the sandbox.",
    steps: [],
    below: <TestNumbers />,
    code: SAMPLES.test,
  },
  {
    id: "checkout", icon: CreditCard, name: "Hosted checkout", title: "Hosted checkout", intro: "Send customers to a payment page we host for you.",
    steps: [
      ["Create a session", "Line items must add up to the amount."],
      ["Redirect to its url", "It shows your logo, colour and language."],
      ["Deliver on the webhook", "Wait for payment.succeeded first."],
    ],
    code: SAMPLES.checkout,
  },
  {
    id: "links-api", icon: Link2, name: "Payment links", title: "Payment links by API", intro: "A link key can only create and read payment links.",
    steps: [
      ["Create a link key", "A new key replaces the old one at once."],
      ["Use it anywhere", "Good for chatbots and internal tools."],
    ],
    code: SAMPLES["links-api"],
    cta: { href: "/dashboard/links", label: "Create a link key" },
  },
  {
    id: "webhooks", icon: Webhook, name: "Webhooks", title: "Webhooks", intro: "We tell your server the moment something happens.",
    steps: [
      ["Add an endpoint", "Copy its signing secret."],
      ["Check the signature", "Use the raw body and reject old timestamps."],
      ["Reply 2xx quickly", "We retry if you do not. Skip event ids you have seen."],
    ],
    code: SAMPLES.webhooks,
    cta: { href: "/dashboard/developers/webhooks", label: "Add an endpoint" },
  },
  {
    id: "refunds", icon: Undo2, name: "Refunds", title: "Refunds", intro: "Refund all of a payment, or part of it.",
    steps: [
      ["Create a refund", "Leave out amount to refund the rest."],
      ["Wait for the webhook", "refund.completed or refund.failed."],
    ],
    code: SAMPLES.refunds,
  },
  {
    id: "errors", icon: CircleAlert, name: "Errors", title: "Errors and retries", intro: "Every error has the same shape.",
    steps: [
      ["Read error.code", "Codes stay the same. Messages can change."],
      ["Retry with the same key", "The same Idempotency-Key never charges twice."],
      ["Slow down on 429", "Wait, then try again."],
    ],
    code: SAMPLES.errors,
  },
];

export function ApiGuide() {
  return (
    <Guide
      name="API guide"
      title={["Payments", "in your app."]}
      topics={TOPICS}
      action={{ href: "/dashboard/developers", label: "Get your keys" }}
      first={{ id: "collect", label: "First payment" }}
      hero={<CodeTabs samples={SAMPLES.first} />}
    />
  );
}
