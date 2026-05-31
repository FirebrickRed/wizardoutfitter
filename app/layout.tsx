import type { Metadata } from "next";
import { Luckiest_Guy } from "next/font/google";
import "./globals.css";
import Header from "./ui/header/header";
import WizardDrawer from "./ui/wizards/wizard-drawer";

const luckiestGuy = Luckiest_Guy({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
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
      className={`${luckiestGuy.className} h-full antialiased`}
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
