import { Geist, Geist_Mono, Nunito_Sans } from "next/font/google";
import "../styles/globals.css";
import NavigationLayout from "../components/layout/NavigationLayout";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const nunitoSans = Nunito_Sans({
  variable: "--font-nunito-sans",
  subsets: ["latin"],
  weight: ["200", "300", "400", "600", "700", "800", "900"],
});

export const metadata = {
  title: "GPS Tracker Dashboard",
  description: "Real-time GPS tracking and location monitoring system",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${nunitoSans.variable} antialiased`}
      >
        <NavigationLayout>
          {children}
        </NavigationLayout>
      </body>
    </html>
  );
}
