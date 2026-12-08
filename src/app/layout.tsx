import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kasauti — internships built around real skills",
  description: "A proof powered internship exchange connecting students and employers across Uttar Pradesh.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
