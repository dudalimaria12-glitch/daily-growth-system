import type { Metadata, Viewport } from "next";
import { Anek_Latin } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import "./globals.css";

// Uma família só. A largura variável (wdth) dá aos títulos a cara de letreiro de vela
// e deixa o texto corrido compacto para caber no celular (larguras em globals.css).
const sans = Anek_Latin({ subsets: ["latin"], variable: "--font-anek", display: "swap", axes: ["wdth"] });

export const metadata: Metadata = {
  title: { default: "Duda OS", template: "%s · Duda OS" },
  description: "Central pessoal de organização: tarefas, projetos, metas, agenda e finanças.",
  applicationName: "Duda OS",
  appleWebApp: { capable: true, title: "Duda OS", statusBarStyle: "black-translucent" },
  icons: {
    icon: "/favicon.ico",
    apple: "/icons/apple-touch-icon.png",
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#05403e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`h-full antialiased ${sans.variable}`}>
      <body className="min-h-full">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
