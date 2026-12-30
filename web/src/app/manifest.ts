import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { texts } from "@/i18n";
import { defaultLocale } from "@/i18n/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name, short_name: site.name, description: texts(defaultLocale).meta.description, lang: defaultLocale,
    start_url: "/", display: "browser", background_color: "#3b1c9c", theme_color: "#3b1c9c",
    icons: [
      { src: "/brand/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
