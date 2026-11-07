import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "YPCEP Manager",
        short_name: "YP Manager",
        description: "Young Professionals Management Interface",
        start_url: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#0f172a",
        icons: [
            {
                src: "/assets/YPCEP_LOGO.png",
                type: "image/png",
                sizes: "512x512"
            }
        ]
    };
}
