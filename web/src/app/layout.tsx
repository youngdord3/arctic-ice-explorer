import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import NavShell from "@/components/NavShell";
import { ThemeProvider } from "@/components/ThemeContext";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Arctic Ice Explorer — Cambridge Bay 2024/25 Geospatial & Telemetry Platform",
  description:
    "Independent open-source geospatial and scientific data explorer reproducing the Real Ice 2024/25 Cambridge Bay sea-ice campaign (CC BY 4.0).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${ibmPlexSans.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <ThemeProvider>
          <NavShell>{children}</NavShell>
        </ThemeProvider>
      </body>
    </html>
  );
}
