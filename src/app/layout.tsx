import type { Metadata } from "next";
import "./styles.css";
import { getPublicSiteUrl } from "@/lib/public-url";

export const metadata: Metadata = {
  metadataBase: getPublicSiteUrl(),
  title: { default: "Heating Store — boilers and heating systems", template: "%s | Heating Store" },
  description: "Boilers and heating equipment for homes and businesses. A manager confirms every order.",
  robots: { index: process.env.SITE_INDEXING_ENABLED === "true", follow: process.env.SITE_INDEXING_ENABLED === "true" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
