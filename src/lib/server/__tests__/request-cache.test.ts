// src/lib/server/__tests__/request-cache.test.ts
import { describe, expect, it } from "@rstest/core";
import { cached, runWithRequestCache } from "../request-cache";

describe("request cache", () => {
	it("runs the loader once per key inside one request", async () => {
		let calls = 0;
		const load = async () => {
			calls++;
			return 42;
		};
		const [a, b] = await runWithRequestCache(() => Promise.all([cached("k", load), cached("k", load)]));
		expect(a).toBe(42);
		expect(b).toBe(42);
		expect(calls).toBe(1);
	});

	it("keeps different keys apart", async () => {
		let calls = 0;
		const load = async (n: number) => {
			calls++;
			return n;
		};
		const [a, b] = await runWithRequestCache(() =>
			Promise.all([cached("x:1", () => load(1)), cached("x:2", () => load(2))])
		);
		expect([a, b]).toEqual([1, 2]);
		expect(calls).toBe(2);
	});

	it("never leaks values between requests", async () => {
		let calls = 0;
		const load = async () => ++calls;
		const first = await runWithRequestCache(() => cached("k", load));
		const second = await runWithRequestCache(() => cached("k", load));
		expect(first).toBe(1);
		expect(second).toBe(2);
	});

	it("calls the loader directly outside a request", async () => {
		let calls = 0;
		const load = async () => ++calls;
		await cached("k", load);
		await cached("k", load);
		expect(calls).toBe(2);
	});

	it("does not keep a failed load", async () => {
		let calls = 0;
		await runWithRequestCache(async () => {
			const failing = async () => {
				calls++;
				throw new Error("boom");
			};
			await expect(cached("k", failing)).rejects.toThrow("boom");
			await expect(cached("k", async () => "ok")).resolves.toBe("ok");
		});
		expect(calls).toBe(1);
	});
});
