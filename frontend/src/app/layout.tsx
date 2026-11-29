import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MIRAGE — Local Financial Intelligence & Investigation Workstation",
  description:
    "Local-first document intelligence and explainable cross-sector financial investigation workstation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-mirage-bg text-mirage-ivory antialiased">
        {children}
      </body>
    </html>
  );
}
