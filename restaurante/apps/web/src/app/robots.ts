import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/cuenta", "/en/account", "/guia-de-estilo", "/en/style-guide"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
