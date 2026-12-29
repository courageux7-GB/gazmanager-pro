import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d4ed8",
};

export const metadata: Metadata = {
  title: "GazManager Pro | Gestion Multi-Boutiques de Distribution de Gaz",
  description:
    "Plateforme centralisée de gestion multi-boutiques de distribution de gaz domestique et d'accessoires : ventes, reçus, stocks pleines/vides, dépenses, audits physiques et rapports PDF.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="font-sans antialiased bg-slate-50 text-slate-900 min-h-screen">
        {children}
      </body>
    </html>
  );
}
