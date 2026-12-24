import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { Toaster } from "sonner";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "dejabug — local rag bug ledger",
  description:
    "Private local-first developer bug knowledge base powered by NestJS, pgvector, and Ollama.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground md:flex-row">
        <Suspense
          fallback={
            <aside className="hidden w-[224px] shrink-0 border-r border-sidebar-border bg-sidebar md:block" />
          }
        >
          <SidebarNav />
        </Suspense>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            className:
              "!rounded-[4px] !border !border-border !bg-popover !text-foreground !font-sans !text-xs",
          }}
        />
      </body>
    </html>
  );
}
