import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { PermissionProvider } from "@/contexts/PermissionContext";
import { NotificationProvider } from "@/contexts/NotificationContext";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "Hopper POS - Store Point of Sale",
  description: "Point of Sale system for Hopper POS",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${poppins.variable} antialiased`}
      >
        <AuthProvider>
          <PermissionProvider>
            <NotificationProvider>
              {children}
            </NotificationProvider>
          </PermissionProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
