// Production entry: adapter-node's handler behind response compression.
// SvelteKit streams HTML and JSON uncompressed, and the dynamic payloads here
// are highly compressible (pages ~60 kB of HTML, the Chronicle world ~140 kB
// of JSON, fetched on every visit), so gzip cuts them 5-10x on the wire.
// Static assets are already precompressed by the build and served by the
// handler itself; this only wraps what the handler streams.
import { createServer } from "node:http";
import compression from "compression";
import { handler } from "./build/handler.js";

const compress = compression({ threshold: 512 });

const server = createServer((req, res) => {
	compress(req, res, () => handler(req, res));
});

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "0.0.0.0";
server.listen(port, host, () => {
	console.log(`Listening on ${host}:${port}`);
});
