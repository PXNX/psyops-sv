import vercelAdapter from "@sveltejs/adapter-vercel";
import bunAdapter from "@sveltejs/adapter-bun";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { mdsvex } from "mdsvex";
import { paraglideVitePlugin } from "@inlang/paraglide-js";
import svg from "@poppanator/sveltekit-svg";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import Icons from "unplugin-icons/vite";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [
		// mdsvex 1.x is a Vite plugin (not a preprocessor): it compiles .md into
		// Svelte components and serves the ?metadata modules the docs nav uses.
		// heading_ids gives every heading a stable GitHub-style id at build time,
		// so docs anchors and the table of contents work without JavaScript.
		mdsvex({ extensions: [".md", ".svx"], heading_ids: true }),
		paraglideVitePlugin({
			project: "./project.inlang",
			outdir: "./src/lib/paraglide",
			strategy: ["cookie", "preferredLanguage", "baseLocale"]
		}),

		sveltekit({
			extensions: [".svelte", ".md", ".svx"],
			// Consult https://kit.svelte.dev/docs/integrations#preprocessors
			// for more information about preprocessors
			preprocess: [
				//https://svelte.dev/docs/svelte/typescript
				vitePreprocess({ script: true })
			],
			compilerOptions: {
				runes: true
			},
			// The same app deploys two ways (see deployment.md): to Vercel as
			// production, and as a plain Node server for the test deployment.
			// Vercel is the default; the Containerfile build sets ADAPTER=node.
			adapter: process.env.VERCEL
				? vercelAdapter({ runtime: "bun1.x" })
				: bunAdapter({ buildOptions: { compile: { aot: true } } })
		}),

		Icons({
			compiler: "svelte",
			autoInstall: true,
			// Configure for separate files

			iconCustomizer(collection, icon, props) {
				props.mode = "url";
			}
		}),
		svg({
			includePaths: ["./src/assets/", "./src/lib/assets/"],
			//"./src/lib/icons/", "./src/assets/icons/",
			svgoOptions: {
				multipass: true,
				plugins: [
					{ name: "preset-default" },
					// by default svgo removes the viewBox which prevents svg icons from scaling
					// not a good idea! https://github.com/svg/svgo/pull/1461
					//	params: { removeViewBox: false }
					{ name: "removeAttrs", params: { attrs: "(fill|stroke)" } }
				]
			}
		}),
		tailwindcss()
	],
	// Ensure a single instance of every ProseMirror module is used at runtime.
	// TipTap ships its own copies via @tiptap/pm while the project also depends on
	// standalone prosemirror-* packages at slightly different versions. Without
	// deduping, two copies of prosemirror-state get bundled and each mints the same
	// auto-generated plugin key ("plugin$"), causing the editor to throw
	// "RangeError: Adding different instances of a keyed plugin (plugin$)" on init.
	resolve: {
		dedupe: [
			"@tiptap/pm",
			"prosemirror-state",
			"prosemirror-model",
			"prosemirror-view",
			"prosemirror-transform",
			"prosemirror-keymap",
			"prosemirror-commands",
			"prosemirror-schema-list",
			"prosemirror-dropcursor",
			"prosemirror-gapcursor",
			"prosemirror-history",
			"prosemirror-inputrules",
			"prosemirror-tables",
			"prosemirror-collab",
			"prosemirror-menu",
			"prosemirror-markdown",
			"prosemirror-schema-basic",
			"prosemirror-trailing-node"
		]
	},
	/*server: {
		host: true
	}*/
	// Fixed dev port so several projects can run side by side without Vite
	// silently moving to the next free port.
	server: {
		allowedHosts: true,
		port: 5180,
		strictPort: true,
		// adapter-vercel writes build output here; watching it makes the dev
		// server reload in a loop right after every build.
		watch: {
			ignored: (path) =>
				/[\\/](node_modules|\.git|build|dist|\.vercel)[\\/]/.test(path) ||
				(path.includes(".svelte-kit") && !path.includes("paraglide"))
		}
	}
});
