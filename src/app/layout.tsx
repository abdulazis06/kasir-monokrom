import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { SplashScreen } from "@/components/ui/SplashScreen";
import { BackgroundBackdrop } from "@/components/ui/BackgroundBackdrop";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Monokrom Coffee Space — POS & Command Dashboard",
  description:
    "Sistem Kasir & Dashboard Analitik Monokrom Coffee Space, Jl. Perwira No. 7 Cilacap.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Monokrom POS",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0e1017",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`dark ${plusJakartaSans.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased selection:bg-amber-400 selection:text-[#120d06]">
        {/* Multi-preset dark Liquid Glass backdrop (Silk Waves / Ambient Mesh / Soft Space) */}
        <BackgroundBackdrop />
        <SplashScreen />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
