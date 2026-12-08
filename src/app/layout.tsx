import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "InternUP",
  description: "A Next.js app powered by Supabase and ready for Vercel.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
