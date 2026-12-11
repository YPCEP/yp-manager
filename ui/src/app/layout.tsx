import { AppProvider } from "@/lib/providers/AppProvider";
import { PostHogProvider } from "@/lib/providers/PostHogProvider";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Roboto } from "next/font/google";
import { ReactNode, Suspense } from "react";
import { ToastContainer } from "react-toastify";
import "./globals.css";

const roboto = Roboto({ variable: "--font-roboto" });
const plex = IBM_Plex_Sans({ variable: "--font-plex" });

export const metadata: Metadata = {
  title: "Young Professionals",
  description: "Young Professionals Management Interface"
};

export const viewport: Viewport = {
  initialScale: 1,
  minimumScale: 1,
  width: "device-width"
};

export default function RootLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`antialiased ${roboto.variable} ${plex.variable}`}>
        {/*
          One provider stack for every route group, so the session is fetched once
          and the consent banner (and its server-side persistence) works everywhere.
          UserProvider is outermost because PostHogProvider reads the session state.
        */}
        <AppProvider>
          <PostHogProvider>
            <Suspense>{children}</Suspense>
            <ToastContainer
              position="bottom-right"
              autoClose={3000}
            />
          </PostHogProvider>
        </AppProvider>
      </body>
    </html>
  );
}
