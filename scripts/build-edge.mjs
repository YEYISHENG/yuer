import { build } from "esbuild";
import { readFileSync } from "node:fs";

const { packages } = JSON.parse(readFileSync("package-lock.json", "utf8"));
await build({
  entryPoints: ["server/edge.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: "supabase/functions/yuer/index.ts",
  banner: { js: 'import process from "node:process"; import { Buffer } from "node:buffer";' },
  plugins: [{
    name: "deno-npm",
    setup(builder) {
      builder.onResolve({ filter: /^[a-z][^:]*$/ }, ({ path }) => {
        const name = path.split("/")[0];
        const version = packages["node_modules/" + name].version;
        return { path: "npm:" + name + "@" + version + path.slice(name.length), external: true };
      });
    }
  }]
});
