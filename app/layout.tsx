import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/inter-tight";
import "@fontsource-variable/readex-pro";
import "./globals.css";
import { DIR, getDictionary } from "@/lib/i18n";
import { getLang } from "@/lib/lang";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const d = getDictionary(lang);
  return {
    title: d.meta.title,
    description: d.meta.description,
    applicationName: "NUV Hair Restoration",
    openGraph: {
      title: d.meta.title,
      description: d.meta.description,
      type: "website",
      siteName: d.brand.full,
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#e8eae0",
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const lang = await getLang();

  return (
    <html lang={lang} dir={DIR[lang]} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
