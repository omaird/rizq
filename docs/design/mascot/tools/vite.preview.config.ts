// vite.preview.config.ts: the app's own Vite config, with a private dependency cache.
//
// Only needed when several checkouts share one node_modules folder (git worktrees): they then
// fight over node_modules/.vite and the page can load two copies of React. In a normal checkout,
// `npm run dev` serves the preview page as it is.
//
//   npx vite --config docs/design/mascot/tools/vite.preview.config.ts --port 8097 --strictPort
import os from "node:os";
import path from "node:path";
import { defineConfig, mergeConfig, type ConfigEnv } from "vite";
import base from "../../../../vite.config";

export default defineConfig((env: ConfigEnv) =>
  mergeConfig(base(env), {
    cacheDir: path.join(os.tmpdir(), "rizq-mascot-preview-vite"),
    resolve: { dedupe: ["react", "react-dom"] },
    optimizeDeps: {
      entries: ["src/components/mascot/preview/index.html"],
      include: ["react", "react-dom/client", "react/jsx-dev-runtime", "framer-motion", "clsx", "tailwind-merge"],
    },
  }),
);
