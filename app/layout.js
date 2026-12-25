import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: {
    default: "CreatePoll — Create. Share. Vote. Decide.",
    template: "%s · CreatePoll",
  },
  description: "Create a poll in seconds. Share one link. Vote and decide.",
  openGraph: {
    type: "website",
    siteName: "CreatePoll",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={plusJakartaSans.variable}>
      <body className="min-h-screen bg-[#f7f5f0] font-sans text-slate-900 antialiased">{children}</body>
    </html>
  );
}
