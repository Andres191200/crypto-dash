"use client";

import { ErrorPage } from "@/components/error-page";
import { fontVariables } from "./fonts";
import "./globals.css";

/**
 * Catches an error in the root layout itself. It replaces the root layout,
 * so it brings its own document and the theme's styles and faces.
 */
export default function GlobalError() {
  return (
    <html lang="en" className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <title>crypto-dash</title>
        <ErrorPage />
      </body>
    </html>
  );
}
