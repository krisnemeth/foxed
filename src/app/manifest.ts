import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND, short_name: BRAND, description: "Read in Hungarian. Keep the words.",
    start_url: "/library", scope: "/", display: "standalone", background_color: "#dddddd", theme_color: "#dddddd",
    icons: [192, 512].map((n) => ({ src: `/icon/${n}`, sizes: `${n}x${n}`, type: "image/png" })),
  };
}
