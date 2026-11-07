import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://ypcep.org";

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: "*",
            disallow: "/",
            allow: [
                "/$",
                "/young-professionals-registration",
                "/coaches-registration",
                "/privacy-policy",
                "/terms-of-service"
            ]
        },
        sitemap: `${SITE_URL}/sitemap.xml`
    };
}
