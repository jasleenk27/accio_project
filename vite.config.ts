import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwind(),
    {
      name: "hero-preload",
      transformIndexHtml(html) {
        return mode === "portable"
          ? html
          : html.replace(
              "</head>",
              '<link rel="preload" as="image" href="/food/hero.webp" fetchpriority="high">\n  </head>',
            );
      },
    },
  ],
  build: {
    assetsInlineLimit: 0,
    ...(mode === "portable" ? { rolldownOptions: { output: { codeSplitting: false } } } : {}),
  },
}));
