import { Geist, Geist_Mono } from "next/font/google";

/** The theme's faces, for the root layout and the global error page alike. */
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** The classes that make both faces available to everything inside. */
export const fontVariables = `${geistSans.variable} ${geistMono.variable}`;
