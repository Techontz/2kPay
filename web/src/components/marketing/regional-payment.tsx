"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  LayoutDashboard,
  Wallet,
  Users,
  Link2,
  Settings,
  ArrowLeftRight,
} from "lucide-react";
import styles from "./bento.module.css";

const examples = [
  {
    code: "tz",
    country: "Tanzania",
    method: "M-Pesa",
    logo: "mpesa.png",
    currency: "TZS",
    amount: "26,000",
  },
  {
    code: "ke",
    country: "Kenya",
    method: "M-PESA",
    logo: "mpesa-ke.svg",
    currency: "KES",
    amount: "1,500",
  },
  {
    code: "ug",
    country: "Uganda",
    method: "MTN MoMo",
    logo: "mtn-mark.svg",
    currency: "UGX",
    amount: "38,000",
  },
];

export function RegionalPayment() {
  const [selected, select] = useState(0);
  const current = examples[selected];
  const totals = ["486,500", "32,400", "752,000"];
  const trend = [
    "M0 132 L35 116 65 120 110 78 153 93 196 70 229 83 278 42 310 57 350 48 385 65 430 28 461 37 500 9",
    "M0 130 L48 94 85 106 122 90 167 100 202 56 236 68 280 34 325 49 359 39 402 58 442 50 500 14",
    "M0 134 L48 111 82 117 120 83 160 94 210 50 246 68 280 73 320 48 360 67 415 35 455 44 500 8",
  ][selected];
  return (
    <>
      <div
        className={styles.regions}
        role="group"
        aria-label="Sample payments by country"
      >
        {examples.map(({ code, country }, i) => (
          <button
            type="button"
            key={code}
            aria-pressed={selected === i}
            onClick={() => select(i)}
          >
            <Image src={`/flags/${code}.svg`} alt="" width={30} height={30} />
            {country}
          </button>
        ))}
      </div>
      <div className={styles.device}>
        <div className={styles.frame}>
          <div className={styles.display}>
            <div className={styles.rail} aria-hidden>
              <strong>
                <Image src="/brand/2k-icon.png" width={28} height={28} alt="" />
                2kPay
              </strong>
              <span>
                <LayoutDashboard />
                Overview
              </span>
              <span>
                <ArrowLeftRight />
                Payments
              </span>
              <span>
                <Wallet />
                Balances
              </span>
              <span>
                <Link2 />
                Payment links
              </span>
              <span>
                <Users />
                Customers
              </span>
              <span>
                <Settings />
                Settings
              </span>
            </div>
            <div className={styles.panel} aria-live="polite">
              <div className={styles.top}>
                <b>Overview</b>
                <small>Sample data</small>
              </div>
              <div className={styles.graph}>
                <div className={styles.top}>
                  Total collected <span>Last 7 days</span>
                </div>
                <strong>
                  {current.currency} {totals[selected]}
                </strong>
                <svg viewBox="0 0 500 150" aria-hidden key={current.code}>
                  <defs>
                    <linearGradient id="volumeFill" x2="0" y2="1">
                      <stop stopColor="#8a12ec" stopOpacity=".24" />
                      <stop offset="1" stopColor="#8a12ec" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[30, 80, 130].map((y) => (
                    <path key={y} d={`M0 ${y}h500`} stroke="#ececf2" />
                  ))}
                  <path d={trend + " V150 H0 Z"} fill="url(#volumeFill)" />
                  <path
                    className={styles.line}
                    d={trend}
                    fill="none"
                    stroke="#8019de"
                    strokeWidth="3"
                    strokeLinejoin="round"
                    pathLength="1"
                  />
                </svg>
                <div className={styles.top}>
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                    (d) => (
                      <span key={d}>{d}</span>
                    ),
                  )}
                </div>
              </div>
              <div className={styles.activity}>
                <b>Latest payment</b>
                <div className={styles.top}>
                  <Image
                    src={`/brands/${current.logo}`}
                    width={40}
                    height={40}
                    alt=""
                  />
                  {current.method}
                  <b>
                    +{current.currency} {current.amount}
                  </b>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className={styles.base} />
      </div>
      <a className={styles.try} href="#demo">
        Try a payment <ArrowUpRight size={18} />
      </a>
    </>
  );
}
