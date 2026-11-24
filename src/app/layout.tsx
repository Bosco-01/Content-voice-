import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { AudioProvider } from "@/components/audio";
import { themeScript } from "@/components/theme";
import { ToastProvider } from "@/components/toast";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });
const grotesk = Space_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-grotesk", weight: ["500", "700"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "ContentVoice — voiceovers that sound like home", template: "%s · ContentVoice" },
  description:
    "Text to speech with Nigerian, Yorùbá and Hausa voices. Paste a script, preview voices, and download studio-quality MP3 in seconds.",
  openGraph: { title: "ContentVoice", description: "Voiceovers that sound like home.", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0c0e12" },
    { media: "(prefers-color-scheme: light)", color: "#f6f5f1" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${inter.variable} ${grotesk.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ToastProvider>
          <AudioProvider>{children}</AudioProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
