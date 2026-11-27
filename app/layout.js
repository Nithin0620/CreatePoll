import "./globals.css";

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
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
