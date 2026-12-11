import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import { AgentPanel } from "@/components/AgentPanel";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";
import styles from "./page.module.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Tostador · Café de especialidad",
  description: "Tienda demo de café y equipo de preparación que expone sus acciones como herramientas WebMCP.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable}`}>
      <body>
        <SiteHeader />
        <div className={styles.content}>{children}</div>
        <footer className={styles.footer}>
          <div className={styles.footerInner}>
            <span className={styles.brandSmall}>Tostador</span>
            <span>Tienda de demostración · sin pagos reales · prueba de concepto de WebMCP</span>
          </div>
        </footer>
        {/* Always mounted: it hosts the tools of every page and the activity log. */}
        <AgentPanel />
      </body>
    </html>
  );
}
