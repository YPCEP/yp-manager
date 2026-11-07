import { AppProvider } from "@/lib/providers/AppProvider";
import { PostHogProvider } from "@/lib/providers/PostHogProvider";
import { UserProvider } from "@/lib/providers/UserProvider";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Roboto } from "next/font/google";
import { ReactNode, Suspense } from "react";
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
        <UserProvider>
          <AppProvider>
            <PostHogProvider>
              <Suspense>{children}</Suspense>
            </PostHogProvider>
          </AppProvider>
        </UserProvider>
      </body>
    </html>
  );
}
