import { enhancedImages } from "@sveltejs/enhanced-img";
import tailwindcss from "@tailwindcss/vite";
import adapter from "@sveltejs/adapter-bun";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    enhancedImages(),
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes("node_modules") ? undefined : true
      },
      // SvelteKit adds nonces (SSR pages) or hashes (prerendered pages) for its own inline
      // scripts. Styles allow 'unsafe-inline' because bits-ui, KaTeX and svelte transitions
      // set inline styles; scripts stay locked to this origin.
      csp: {
        mode: "auto",
        directives: {
          "default-src": ["self"],
          "script-src": ["self"],
          "style-src": ["self", "unsafe-inline"],
          // https: because rich-text images may be hosted on any HTTPS origin
          "img-src": ["self", "data:", "blob:", "https:"],
          "font-src": ["self", "data:"],
          // Admin uploads PUT directly to R2 presigned URLs
          "connect-src": ["self", "https://*.r2.cloudflarestorage.com"],
          "object-src": ["none"],
          "base-uri": ["self"],
          "form-action": ["self"],
          "frame-ancestors": ["none"]
        }
      },
      adapter: adapter({
        // deploy/deploy.sh builds into a fresh directory and swaps it in atomically
        out: process.env.BUILD_OUT?.trim() || "build",
        precompress: true,
        serverOptions: {
          idleTimeout: 30
        }
      })
    })
  ]
});
