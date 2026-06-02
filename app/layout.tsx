import type { Metadata } from "next";
import { Luckiest_Guy, Nunito } from "next/font/google";
import "./globals.css";
import Header from "./ui/header/header";
import WizardDrawer from "./ui/wizards/wizard-drawer";

// Display face (the W101-like font) — logo, nav, titles. Exposed as a CSS var
// so we apply it deliberately via `font-display`, not to everything.
const display = Luckiest_Guy({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--ff-display",
});

// Body face — clean and legible for stat rows, numbers, and prose.
const body = Nunito({
  subsets: ["latin"],
  display: "swap",
  variable: "--ff-body",
});

export const metadata: Metadata = {
  title: "Wizard Outfitter",
  description: "Browse gear, compare items, and manage wizard loadouts",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${body.variable} h-full antialiased`}
    >
      {/* App shell: header + drawer stay put (don't scroll); only <main> scrolls. */}
      <body className="flex h-screen flex-col overflow-hidden">
        <Header />
        <div className="flex min-h-0 flex-1">
          <WizardDrawer />
          <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
        </div>
      </body>
    </html>
  );
}
