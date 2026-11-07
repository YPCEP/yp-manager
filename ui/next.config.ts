import dotenv from "dotenv";
import type { NextConfig } from "next";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const nextConfig: NextConfig = {
    // Dev only proxy.
    async rewrites() {
        return process.env.NODE_ENV !== "production"
            ? [
                  {
                      source: "/api/:slug*",
                      destination: "http://localhost:8000/:slug*"
                  }
              ]
            : [];
    },

    devIndicators: false,
    reactStrictMode: true
};

export default nextConfig;
