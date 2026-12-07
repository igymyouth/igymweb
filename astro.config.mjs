import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
  site: "https://i-gymyouth.org",
  output: "server",
  adapter: cloudflare({
    imageService: "compile",
  }),
});
