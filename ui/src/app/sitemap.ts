import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://ypcep.org";

export default function sitemap(): MetadataRoute.Sitemap {
    return [
        {
            url: SITE_URL,
            changeFrequency: "monthly",
            priority: 1
        },
        {
            url: `${SITE_URL}/young-professionals-registration`,
            changeFrequency: "monthly",
            priority: 0.9
        },
        {
            url: `${SITE_URL}/coaches-registration`,
            changeFrequency: "monthly",
            priority: 0.9
        },
        {
            url: `${SITE_URL}/privacy-policy`,
            changeFrequency: "yearly",
            priority: 0.5
        },
        {
            url: `${SITE_URL}/terms-of-service`,
            changeFrequency: "yearly",
            priority: 0.5
        }
    ];
}
