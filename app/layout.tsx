import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "MaapFlow", description: "Voice-first construction measurement capture" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
