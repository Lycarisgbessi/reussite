import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ConcamVisites } from "@/components/ConcamVisites";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#d97706",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: "Réussite Magazine — Trimestriel des décideurs africains",
  description:
    "Le magazine des décideurs africains : entrepreneuriat, business, management, innovation, interviews et analyses exclusives.",
  keywords: ["Réussite Magazine", "décideurs africains", "entrepreneuriat", "business", "Afrique", "magazine"],
  authors: [{ name: "Réussite Magazine" }],
  icons: {
    icon: "/images/favicon-reussite.png",
    apple: "/icons/apple-touch-icon.png",
  },
  manifest: "/manifest.webmanifest",
  applicationName: "Réussite Magazine",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Réussite Magazine",
  },
  openGraph: {
    title: "Réussite Magazine — Trimestriel des décideurs africains",
    description: "Entrepreneuriat, business, management et innovation : articles, dossiers, interviews, vidéos et podcasts.",
    siteName: "Réussite Magazine",
    images: [{ url: "/images/og-site.jpg", width: 1200, height: 630, alt: "Réussite Magazine" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Réussite Magazine",
    description: "Le trimestriel des décideurs africains.",
    images: ["/images/og-site.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
        <ConcamVisites />
      </body>
    </html>
  );
}
