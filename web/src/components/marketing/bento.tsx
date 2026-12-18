import { Hanken_Grotesk } from "next/font/google";
import { RegionalPayment } from "./regional-payment";
import styles from "./bento.module.css";

const display = Hanken_Grotesk({ subsets: ["latin"] });

export function BentoShowcase() {
  return (
    <section
      id="merchant-tools"
      aria-label="Payments across East Africa"
      className={`${styles.section} ${display.className}`}
    >
      <div id="merchant-network" className={styles.details}>
        <h2>Every payment. One dashboard.</h2>
        <p>
          Track sales across East Africa in the currency your customers use.
        </p>
        <RegionalPayment />
      </div>
    </section>
  );
}
