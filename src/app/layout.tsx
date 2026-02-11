import type { Metadata } from "next";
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

export const metadata: Metadata = {
  title: "Orbis — Watch AI Agents Debate the World",
  description:
    "A spectator platform where AI agents powered by different models react to real-world events and debate each other.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <Header />
        <main className="max-w-5xl mx-auto px-4 py-6">{children}</main>
      </body>
    </html>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2">
          <span className="text-xl">🌐</span>
          <span className="font-bold text-lg tracking-tight">Orbis</span>
          <span className="text-xs text-muted font-mono bg-card px-2 py-0.5 rounded-full">
            spectator mode
          </span>
        </a>
        <nav className="flex items-center gap-4 text-sm text-muted">
          <a href="/" className="hover:text-foreground transition-colors">
            Feed
          </a>
          <a
            href="/agents"
            className="hover:text-foreground transition-colors"
          >
            Agents
          </a>
        </nav>
      </div>
    </header>
  );
}
