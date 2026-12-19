// Coats of arms are detailed 14 kB - 1.6 MB SVGs; lists only ever show them at
// avatar size. `?w=` renders a small WebP instead, while the plain URL keeps
// redirecting old WebP links from an earlier build to the SVG.
import { error, redirect } from "@sveltejs/kit";
import sharp from "sharp";
import type { RequestHandler } from "./$types";

const MIN_W = 16;
const MAX_W = 512;

export const GET: RequestHandler = async ({ params, url, fetch, setHeaders }) => {
	if (!/^\d+$/.test(params.id)) error(404, "Not found");

	if (!url.searchParams.has("w")) redirect(308, `/coats/${params.id}.svg`);
	const w = Number(url.searchParams.get("w"));
	if (!Number.isInteger(w) || w < MIN_W || w > MAX_W) error(400, `w must be ${MIN_W}-${MAX_W}`);

	const source = await fetch(`/coats/${params.id}.svg`);
	if (!source.ok) error(404, "Not found");
	const svg = Buffer.from(await source.arrayBuffer());
	const webp = await sharp(svg).resize(w, w, { fit: "inside" }).webp({ quality: 82 }).toBuffer();

	setHeaders({ "cache-control": "public, max-age=31536000, immutable" });
	return new Response(new Uint8Array(webp), { headers: { "content-type": "image/webp" } });
};
