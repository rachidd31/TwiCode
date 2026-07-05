import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "TechPrep — SWE/DS Technical Interview Prep Kit",
  description: "Technical Interview Prep Kit — SWE / Data Scientist Track for McKinsey QuantumBlack, BCG X, Pfizer, Boehringer Ingelheim, Merck KGaA, Bayer, IQVIA, ZS Associates",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
