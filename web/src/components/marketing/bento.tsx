import { ArrowDownLeft, ArrowUpRight, Link2, RotateCcw, Send } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { MethodMark } from "@/components/dashboard/payments-table";
import businessPhone from "../../../public/images/business-phone.jpg";
import shopCounter from "../../../public/images/shop-counter.jpg";
import clothingShop from "../../../public/images/clothing-shop.jpg";
import { Face } from "./bits";

/** Bento section below the hero: what a merchant does with 2kPay, in cards. Figures shown are sandbox examples. */
export function BentoShowcase() {
  return (
    <section className="bg-[#eeefef] px-3 pb-20 pt-4 sm:px-6">
      <div data-reveal="stagger" className="mx-auto grid max-w-[1240px] gap-3 lg:grid-cols-2">
        <IntroCard />
        <PhotoCard />
      </div>
      <div data-reveal="stagger" className="mx-auto mt-3 grid max-w-[1240px] gap-3 md:grid-cols-2 lg:grid-cols-3">
        <CounterCard />
        <LinkCard />
        <GrowCard />
      </div>
    </section>
  );
}

function IntroCard() {
  return (
    <div className="flex flex-col rounded-[20px] bg-white p-7 sm:p-12">
      <h2 className="text-[46px] font-medium leading-[1] tracking-[-0.045em] text-navy-950 sm:text-[68px]">
        Run your business payments easily
      </h2>
      <p className="mt-6 max-w-[520px] text-[17px] leading-relaxed text-ink-3 sm:text-[19px]">
        Payment links, hosted checkout, refunds and reporting in one dashboard. Built for businesses across Africa, from the corner shop to the enterprise.
      </p>
      <div className="mt-9 flex items-center">
        <Link href="/register" className="inline-flex h-14 items-center rounded-full bg-ice px-8 text-[16px] font-medium text-navy-950 transition-colors hover:bg-[#c6f000]">
          Open account
        </Link>
        <Link href="/register" aria-label="Open account" className="grid size-14 place-items-center rounded-full bg-navy-950 text-white transition-transform hover:rotate-45">
          <ArrowUpRight size={22} />
        </Link>
      </div>

      <div className="mt-auto flex flex-col gap-5 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="sm:max-w-[360px]">
          <div className="text-[34px] font-semibold tracking-[-0.04em] text-navy-950">8 networks</div>
          <p className="text-[14.5px] leading-snug text-ink-3">M-Pesa, Mixx by Yas, Airtel Money, HaloPesa, MTN MoMo, Visa and Mastercard through one integration.</p>
        </div>
        <div className="flex -space-x-2">
          {["mpesa_tz", "mixx_by_yas", "airtel_money_tz"].map((m, i) => (
            <span key={m} className="relative rounded-full ring-4 ring-white" style={{ zIndex: 3 - i }}>
              <MethodMark method={m} size={56} />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function PhotoCard() {
  return (
    <div className="relative min-h-[500px] overflow-hidden rounded-[20px] bg-[#4d6670] sm:min-h-[560px]">
      <Image src={businessPhone} alt="A business owner checking payments on her phone" fill placeholder="blur" sizes="(min-width: 1024px) 620px, 100vw" className="object-cover object-[88%_40%] sm:object-[80%_40%]" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(20_20_20/0.05),rgb(20_20_20/0.35))]" />

      {/* Merchant app on a phone, rising from the bottom edge */}
      <div className="absolute -bottom-16 right-4 w-[300px] origin-bottom-right scale-[0.74] rounded-[46px] bg-[#1c1c1e] p-[9px] shadow-[0_40px_80px_-20px_rgb(0_0_0/0.6)] sm:right-10 sm:scale-100">
        <div className="relative overflow-hidden rounded-[38px] bg-[#f2f2f4] px-4 pb-20 pt-3">
          <span className="absolute left-1/2 top-2.5 h-[24px] w-[96px] -translate-x-1/2 rounded-full bg-black" />
          <div className="flex items-center justify-between px-2 pt-1 text-[12px] font-semibold text-ink">
            9:41
            <span className="h-[10px] w-5 rounded-[3px] border border-ink p-[1px]"><span className="block h-full w-3/4 rounded-[1px] bg-ink" /></span>
          </div>
          <div className="mt-5 flex items-center justify-between px-1">
            <Image src="/brand/2k-icon.png" alt="" width={30} height={30} />
            <span className="flex items-center gap-2 text-[12.5px] text-ink-3">
              Hello, Amina <Face name="amina" size={28} />
            </span>
          </div>

          <div className="mt-4 rounded-[22px] bg-white p-4">
            <div className="flex items-center justify-between text-[12px] text-ink-3">
              Collected today <span className="rounded-full bg-[#fff1cc] px-2 py-0.5 text-[10px] font-semibold text-[#6b4b00]">Sandbox</span>
            </div>
            <div className="mt-1 text-[28px] font-semibold tracking-[-0.04em] text-ink">TZS 486,500</div>
            <div className="mt-4 grid grid-cols-4 gap-1 text-center text-[11px] text-ink-2">
              {[
                ["Collect", ArrowDownLeft],
                ["Link", Link2],
                ["Refund", RotateCcw],
                ["Request", Send],
              ].map(([label, I]) => {
                const Icon = I as typeof Send;
                return (
                  <div key={label as string} className="flex flex-col items-center gap-1.5">
                    <span className="grid size-11 place-items-center rounded-[16px] bg-[#f2f2f4] text-ink"><Icon size={17} /></span>
                    {label as string}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3 rounded-[22px] bg-white p-4">
            <div className="text-[13px] font-semibold text-ink">Recent payments</div>
            {[
              ["mpesa_tz", "Daudi Mushi", "Today, 10:42", "+12,500"],
              ["mixx_by_yas", "Neema John", "Today, 09:15", "+33,000"],
              ["airtel_money_tz", "Juma Ally", "Yesterday", "+7,000"],
            ].map(([m, name, when, amt]) => (
              <div key={name} className="mt-3 flex items-center gap-3">
                <MethodMark method={m} size={34} />
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="text-[13px] font-medium text-ink">{name}</div>
                  <div className="text-[11px] text-ink-4">{when}</div>
                </div>
                <span className="text-[13px] font-semibold text-[#0f7b4b]">{amt}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Photo of a real-world selling moment with the 2kPay event it produces laid over it. */
function MomentCard({ photo, alt, position, chip, title, body, cta }: {
  photo: StaticImageData; alt: string; position: string; chip: React.ReactNode; title: string; body: string; cta?: { href: string; label: string };
}) {
  return (
    <div className="lift flex flex-col overflow-hidden rounded-[20px] bg-white">
      <div className="relative h-[300px] shrink-0">
        <Image src={photo} alt={alt} fill quality={90} placeholder="blur" sizes="(min-width: 1024px) 420px, (min-width: 768px) 50vw, 100vw" className="object-cover" style={{ objectPosition: position }} />
        {/* Soft fade from the photo into the card, no hard edge */}
        <div className="absolute inset-x-0 bottom-0 h-[45%] bg-[linear-gradient(180deg,rgb(255_255_255/0)_0%,rgb(255_255_255/0.75)_55%,#fff_100%)]" />
        <div className="absolute inset-x-4 top-4">{chip}</div>
      </div>
      <div className="relative -mt-12 flex flex-1 flex-col px-7 pb-7 sm:px-8 sm:pb-8">
        <h3 className="text-[24px] font-semibold leading-tight tracking-[-0.03em] text-navy-950">{title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{body}</p>
        {cta && (
          <a href={cta.href} className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[15px] font-medium text-navy-950 underline decoration-navy-950/30 underline-offset-4 hover:decoration-navy-950">
            {cta.label} <ArrowUpRight size={16} />
          </a>
        )}
      </div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-3 rounded-[14px] bg-white/95 p-3 shadow-[0_12px_30px_-12px_rgb(0_0_0/0.45)] backdrop-blur">{children}</div>;
}

function CounterCard() {
  return (
    <MomentCard
      photo={shopCounter}
      alt="A shop assistant smiling at the counter"
      position="30% 30%"
      title="Get paid at the counter"
      body="Send the amount to your customer's phone. They approve with their PIN and you see the payment straight away."
      cta={{ href: "#demo", label: "Try a test payment" }}
      chip={
        <Chip>
          <MethodMark method="mpesa_tz" size={36} />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[13.5px] font-semibold text-ink">Payment received</div>
            <div className="text-[12px] text-ink-3">M-Pesa · +255 754 ••• 456</div>
          </div>
          <span className="text-[14px] font-semibold text-[#0f7b4b] tnum">+4,500</span>
        </Chip>
      }
    />
  );
}

function LinkCard() {
  return (
    <MomentCard
      photo={clothingShop}
      alt="A shop owner smiling in her clothing shop"
      position="50% 40%"
      title="Sell with a link"
      body="Share a payment link on WhatsApp, Instagram or SMS. Customers pay with M-Pesa, Mixx by Yas, Airtel Money or HaloPesa."
      chip={
        <Chip>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ice text-navy-950"><Link2 size={17} /></span>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[13.5px] font-semibold text-ink">Kanga, 2 pieces</div>
            <div className="truncate font-mono text-[11.5px] text-ink-3">2kpay.co.tz/p/K8sT2q</div>
          </div>
          <span className="text-[14px] font-semibold text-ink tnum">TZS 18,000</span>
        </Chip>
      }
    />
  );
}

function GrowCard() {
  const facts = [
    ["Mobile money first", "M-Pesa, Mixx by Yas, Airtel Money and HaloPesa through one integration."],
    ["Local currency", "TZS, KES and UGX, in whole units your customers recognise."],
    ["English and Swahili", "Checkout speaks your customer's language."],
    ["Tanzania, Kenya and Uganda", "More African markets next, on the same integration."],
  ];
  return (
    <div className="rounded-[20px] bg-navy-950 p-7 text-white sm:p-9 md:col-span-2 lg:col-span-1">
      <h3 className="text-[26px] font-semibold tracking-[-0.03em]">Built for Africa</h3>
      <dl className="mt-6 space-y-5">
        {facts.map(([t, d]) => (
          <div key={t}>
            <dt className="text-[16px] font-medium text-ice">{t}</dt>
            <dd className="mt-0.5 text-[14.5px] text-white/60">{d}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
