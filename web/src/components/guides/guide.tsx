"use client";

import { ArrowLeft, ArrowRight, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { cx } from "@/components/ui";
import type { Sample } from "./samples";
import { CodeTabs } from "./visuals";

export type Topic = {
  /** Also its address: /dashboard/guides#link */
  id: string;
  name: string;
  title: string;
  intro: string;
  steps: [title: string, body: string][];
  icon: LucideIcon;
  /** Each topic shows either code or a photo. */
  code?: Sample[];
  photo?: { src: string; focus?: string };
  below?: ReactNode;
  cta?: { href: string; label: string };
};

type GuideProps = {
  name: string;
  title: [string, string];
  topics: Topic[];
  action: { href: string; label: string };
  first: { id: string; label: string };
  hero: ReactNode;
  /** One more entry at the end of the list, for a page outside this guide. */
  more?: { href: string; name: string; icon: LucideIcon };
};

const PRIMARY = "inline-flex h-[52px] items-center rounded-full bg-navy-950 px-7 text-[16px] font-medium text-white transition-colors hover:bg-navy-800";

export function Guide(props: GuideProps) {
  const { topics } = props;
  // The open topic lives in the address, so Back works and a topic can be shared.
  const hash = useSyncExternalStore(
    (changed) => {
      window.addEventListener("hashchange", changed);
      return () => window.removeEventListener("hashchange", changed);
    },
    () => window.location.hash.slice(1),
    () => "",
  );
  const i = topics.findIndex((t) => t.id === hash);
  useEffect(() => {
    // Braces matter: newer browsers return a promise from scrollTo, which React would treat as a cleanup.
    window.scrollTo({ top: 0 });
  }, [i]);
  return i < 0 ? <Overview {...props} /> : <TopicPage key={topics[i].id} guide={props.name} topic={topics[i]} next={topics[i + 1] ?? topics[0]} />;
}

export function Photo({ src, focus = "50% 35%", className }: { src: string; focus?: string; className?: string }) {
  return (
    <div className={cx("relative overflow-hidden rounded-[22px] bg-mist", className)}>
      <Image src={`/images/${src}`} alt="" fill priority sizes="(min-width: 1280px) 640px, 100vw" className="object-cover" style={{ objectPosition: focus }} />
    </div>
  );
}

function Overview({ title, topics, action, first, hero, more }: GuideProps) {
  const entries = [...topics.map((t) => ({ href: `#${t.id}`, name: t.name, icon: t.icon })), ...(more ? [more] : [])];
  return (
    <div className="overflow-hidden rounded-[28px] bg-white">
      <section className="grid items-center gap-10 px-6 py-10 sm:px-12 sm:py-14 xl:grid-cols-[1fr_1.15fr] xl:gap-16 xl:px-16 xl:py-20">
        <div>
          <h1 className="!text-[40px] !leading-[1.04] !tracking-[-0.055em] text-navy-950 sm:!text-[60px]">
            {title[0]}
            <br />
            {title[1]}
          </h1>
          <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3">
            <Link href={action.href} className={PRIMARY}>
              {action.label}
            </Link>
            <a href={`#${first.id}`} className="inline-flex h-[52px] items-center gap-2 text-[16px] font-medium text-navy-950 underline-offset-4 hover:underline">
              {first.label} <ArrowRight size={18} aria-hidden />
            </a>
          </div>
        </div>
        {hero}
      </section>

      <ul className="grid border-t border-line sm:grid-cols-2 xl:grid-cols-4">
        {entries.map(({ href, name, icon: Icon }) => {
          const Entry = href.startsWith("#") ? "a" : Link;
          return (
            <li key={href} className="-mt-px border-t border-line sm:border-r sm:even:border-r-0 xl:even:border-r xl:[&:nth-child(4n)]:border-r-0">
              <Entry href={href} className="group flex h-[76px] items-center gap-4 px-6 text-[17px] font-medium tracking-[-0.02em] text-navy-950 transition-colors hover:bg-canvas sm:h-[104px] sm:px-8 xl:px-10">
                <Icon size={22} strokeWidth={1.6} aria-hidden />
                {name}
                <ArrowRight size={18} className="ml-auto text-ink-4 transition-transform group-hover:translate-x-1 group-hover:text-navy-950" aria-hidden />
              </Entry>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TopicPage({ guide, topic, next }: { guide: string; topic: Topic; next: Topic }) {
  const back = (
    <a href="#overview" className="inline-flex items-center gap-2 text-[15px] text-ink-3 transition-colors hover:text-navy-950">
      <ArrowLeft size={17} aria-hidden /> {guide}
    </a>
  );
  const heading = (
    <div>
      <h1 className="!text-[36px] !leading-[1.05] !tracking-[-0.05em] text-navy-950 sm:!text-[52px]">{topic.title}</h1>
      <p className="mt-4 text-[18px] leading-[1.5] text-ink-3">{topic.intro}</p>
    </div>
  );
  const steps = topic.steps.map(([title, body]) => (
    <li key={title}>
      <h2 className="text-[19px] tracking-[-0.03em] text-navy-950">{title}</h2>
      <p className="mt-1.5 text-[16px] leading-[1.55] text-ink-3">{body}</p>
    </li>
  ));
  const action = topic.cta && (
    <Link href={topic.cta.href} className={PRIMARY}>
      {topic.cta.label}
    </Link>
  );

  return (
    <article className="overflow-hidden rounded-[28px] bg-white">
      {topic.photo ? (
        <div className="grid gap-10 px-6 pb-10 pt-8 sm:px-12 xl:grid-cols-[1fr_1.1fr] xl:gap-16 xl:px-16 xl:py-12">
          <div className="flex flex-col items-start">
            {back}
            <div className="mt-8">{heading}</div>
            <ol className="mb-10 mt-9 space-y-6">{steps}</ol>
            <div className="mt-auto">{action}</div>
          </div>
          <Photo {...topic.photo} className="min-h-[300px] sm:min-h-[400px] xl:min-h-[540px]" />
        </div>
      ) : (
        <div className="px-6 pb-12 pt-8 sm:px-12 xl:px-16 xl:pb-16 xl:pt-12">
          {back}
          <header className="mb-10 mt-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-7">
            {heading}
            {action}
          </header>
          {topic.code && <CodeTabs samples={topic.code} />}
          {topic.below && <div className="mt-10">{topic.below}</div>}
          {steps.length > 0 && <ol className="mt-12 grid gap-9 md:auto-cols-fr md:grid-flow-col md:gap-14">{steps}</ol>}
        </div>
      )}
      <a href={`#${next.id}`} className="group flex h-[92px] items-center justify-between border-t border-line px-6 text-[19px] font-semibold tracking-[-0.03em] text-navy-950 transition-colors hover:bg-canvas sm:px-12 xl:px-16">
        {next.name}
        <ArrowRight size={22} className="transition-transform group-hover:translate-x-1" aria-hidden />
      </a>
    </article>
  );
}
