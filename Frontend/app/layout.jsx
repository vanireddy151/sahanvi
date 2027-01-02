import { Italiana, Mukta, Rozha_One } from "next/font/google";
import CameFrom from "./components/CameFrom";
import TrialTray from "./components/TrialTray";
import { recoverScript } from "./lib/recover";
import "../styles.css";
import "./next.css";
import "./market.css";

const body = Mukta({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-body" });
const display = Rozha_One({ subsets: ["latin"], weight: "400", variable: "--font-display" });
const elegant = Italiana({ subsets: ["latin"], weight: "400", variable: "--font-elegant" });

export const metadata = {
  title: "Sahanvi Handloom Sarees",
  description: "Handloom sarees from weavers and small sellers across India."
};

export const viewport = {
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} ${elegant.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: recoverScript }} /></head>
      <body>{children}<TrialTray /><CameFrom /></body>
    </html>
  );
}
