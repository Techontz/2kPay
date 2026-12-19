"use client";

import { CodeXml, FolderPlus, Link2, Palette, Rocket, ShieldCheck, Store, Undo2 } from "lucide-react";
import { Guide, Photo, type Topic } from "./guide";

const TOPICS: Topic[] = [
  {
    id: "start", icon: FolderPlus, name: "Get started", title: "Create your first project", intro: "One project for each shop, app or website.",
    steps: [
      ["Name it", "Open Projects and choose New project."],
      ["Pick your networks", "M-Pesa, Mixx by Yas, Airtel Money and more."],
      ["Practise first", "In Test mode, no real money moves."],
    ],
    photo: { src: "founder-laptop.jpg", focus: "70% 40%" },
    cta: { href: "/dashboard/projects", label: "Open Projects" },
  },
  {
    id: "verify", icon: ShieldCheck, name: "Verify", title: "Verify your business", intro: "Our team checks every business before it takes real money.",
    steps: [
      ["Add your details", "Your legal name, TIN, phone and address."],
      ["Upload your documents", "We list what you need for your account type."],
      ["Submit", "If something needs fixing, we tell you what."],
    ],
    photo: { src: "business-phone.jpg", focus: "55% 40%" },
    cta: { href: "/dashboard/verification", label: "Start verification" },
  },
  {
    id: "link", icon: Link2, name: "Payment links", title: "Get paid with a link", intro: "No website needed. Send a link, get paid.",
    steps: [
      ["Create it", "Enter an amount and a short description."],
      ["Share it", "Send it on WhatsApp or SMS."],
      ["Get paid", "The link turns Paid when your customer pays."],
    ],
    photo: { src: "phone-outdoors.jpg", focus: "50% 35%" },
    cta: { href: "/dashboard/links", label: "Create a link" },
  },
  {
    id: "brand", icon: Palette, name: "Your brand", title: "Put your brand on checkout", intro: "Your logo, your colour, your language.",
    steps: [
      ["Create a profile", "Upload your logo and pick a colour."],
      ["Choose a language", "English or Kiswahili."],
      ["Make it the default", "New links will use it."],
    ],
    photo: { src: "clothing-shop.jpg", focus: "52% 40%" },
    cta: { href: "/dashboard/profiles", label: "Open profiles" },
  },
  {
    id: "request", icon: Store, name: "In person", title: "Get paid at the counter", intro: "Send a payment prompt to your customer\u2019s phone.",
    steps: [
      ["Start a payment", "Enter the phone number and amount."],
      ["They approve", "Your customer types their PIN."],
      ["See the result", "The payment updates in your dashboard."],
    ],
    photo: { src: "tanzania-checkout.png", focus: "35% 35%" },
    cta: { href: "/dashboard/payments", label: "Open Payments" },
  },
  {
    id: "refund", icon: Undo2, name: "Refunds", title: "Refund a customer", intro: "Send back all of a payment, or part of it.",
    steps: [
      ["Find the payment", "Search by reference, phone or ID."],
      ["Choose the amount", "It goes back to your customer\u2019s wallet."],
    ],
    photo: { src: "mobile-checkout.jpg", focus: "48% 40%" },
    cta: { href: "/dashboard/payments", label: "Open Payments" },
  },
  {
    id: "live", icon: Rocket, name: "Go live", title: "Start taking real payments", intro: "Once you are verified and tested, ask to go live.",
    steps: [
      ["Finish the checklist", "You will find it on Home."],
      ["Request access", "Our team reviews it in Settings."],
      ["Turn off Test mode", "Your test data stays separate."],
    ],
    photo: { src: "market-stall.jpg", focus: "50% 35%" },
    cta: { href: "/dashboard/settings", label: "Open Settings" },
  },
];
export function Academy() {
  return (
    <Guide
      name="2kPay Academy"
      title={["Get paid", "with 2kPay."]}
      topics={TOPICS}
      action={{ href: "/dashboard/links", label: "Create a link" }}
      first={{ id: "start", label: "Get started" }}
      hero={<Photo src="shared-phone.jpg" focus="50% 32%" className="h-[280px] sm:h-[360px]" />}
      more={{ href: "/dashboard/guides/developers", name: "API guide", icon: CodeXml }}
    />
  );
}
