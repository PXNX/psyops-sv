// rstest.setup.js
// Test-only compatibility shims. jsdom (via isomorphic-dompurify) needs an
// undici interceptor Bun's built-in shim does not provide - see
// scripts/undici-shim.cjs for the details.
require("./scripts/undici-shim.cjs");
