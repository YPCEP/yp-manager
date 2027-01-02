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
                  },
                  {
                      // MCP OAuth discovery documents are served by the API at the origin root.
                      source: "/.well-known/:slug*",
                      destination: "http://localhost:8000/.well-known/:slug*"
                  }
              ]
            : [];
    },

    devIndicators: false,
    reactStrictMode: true
};

export default nextConfig;
