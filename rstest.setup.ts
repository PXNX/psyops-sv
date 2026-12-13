// rstest.setup.ts
// Test-only compatibility shims. jsdom (via isomorphic-dompurify) needs an
// undici interceptor Bun's built-in shim does not provide - see
// scripts/undici-shim.cjs for the details.
import "./scripts/undici-shim.cjs";
