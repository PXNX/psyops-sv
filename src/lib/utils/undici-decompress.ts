// Bun ships its own `undici` module, and it lacks the `decompress`
// interceptor that jsdom asks for when it builds a DOM. isomorphic-dompurify
// constructs that DOM at import time for server-side sanitising, so on Bun the
// post pages crashed with "undiciInterceptors.decompress is not a function".
//
// The interceptor only wraps undici's dispatcher, which nothing here uses, so a
// pass-through is enough. This module must be imported before
// isomorphic-dompurify (see safe-html.ts) - its side effect has to run first.
import { interceptors } from "undici";

type Interceptor = (dispatch: unknown) => unknown;

const shim = interceptors as unknown as Record<string, Interceptor | undefined>;
shim.decompress ??= () => (dispatch: unknown) => dispatch;
