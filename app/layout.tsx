import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { GlobalTools } from "@/components/GlobalTools";
import { ToolInspector } from "@/components/ToolInspector";
import "./globals.css";
import styles from "./page.module.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "WebMCP PoC",
  description: "Next.js shop exposing WebMCP tools",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <div className={styles.page}>
          <header className={styles.header}>
            <div>
              <h1>Tostador Demo</h1>
              <p className={styles.muted}>Prueba de concepto de WebMCP en Next.js</p>
            </div>
            <nav aria-label="Secciones" className={styles.nav}>
              <Link href="/">Tienda</Link>
              <Link href="/pedidos">Mis pedidos</Link>
            </nav>
            <GlobalTools />
          </header>
          {children}
          <div className={styles.inspector}>
            <ToolInspector />
          </div>
        </div>
      </body>
    </html>
  );
}
