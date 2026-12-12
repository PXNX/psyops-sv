// scripts/undici-shim.cjs
// Bun ships an `undici` shim whose `interceptors` object only has redirect,
// retry and dump. jsdom - which isomorphic-dompurify loads on the server -
// calls `interceptors.decompress` while initialising, so any Bun process that
// imports the sanitizer dies with "undiciInterceptors.decompress is not a
// function". Fill in the missing interceptor; a pass-through is enough because
// nothing here makes HTTP requests through jsdom's dispatcher.
//
// Loaded from vite.config.ts (build/prerender) and rstest.setup.js (tests).
const undici = require("undici");

const interceptors = undici && undici.interceptors;
if (interceptors && typeof interceptors.decompress !== "function") {
	interceptors.decompress = () => (dispatch) => dispatch;
}

module.exports = {};
