import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Throwers · Entrenamiento de lanzamientos",
    template: "%s · Throwers",
  },
  description:
    "Planificación y registro de lanzamientos, fuerza y estado físico.",
  applicationName: "Throwers",
};

export const viewport: Viewport = {
  themeColor: "#08080a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <footer className="border-t border-zinc-900 py-4 text-center text-[11px] text-zinc-600">
          Throwers · datos locales en SQLite
        </footer>
      </body>
    </html>
  );
}
