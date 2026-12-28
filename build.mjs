// Writes the plugin in `dist`. With `--watch`, does it again at each change.
import { cp, rm } from "node:fs/promises";
import { context } from "esbuild";

const common = { bundle: true, format: "esm", logLevel: "info" };
const copyPages = {
  name: "copy-pages",
  setup(build) {
    build.onEnd(() =>
      cp("src/pages", "dist/web", { recursive: true, filter: (path) => !path.endsWith(".ts") }),
    );
  },
};

await rm("dist", { recursive: true, force: true });
const builds = await Promise.all([
  // The process. Its dependencies are put in the same file.
  context({
    ...common,
    entryPoints: ["src/main.ts"],
    outfile: "dist/main.js",
    platform: "node",
    target: "node22",
  }),
  // The pages. The app gives them the SDK that matches its version.
  context({
    ...common,
    entryPoints: ["src/pages/*.ts"],
    outdir: "dist/web",
    target: "es2022",
    alias: { "@bakingcore/sdk": "/sdk.js" },
    external: ["/sdk.js"],
    plugins: [copyPages],
  }),
]);

for (const build of builds) {
  if (process.argv.includes("--watch")) {
    await build.watch();
  } else {
    await build.rebuild();
    await build.dispose();
  }
}
