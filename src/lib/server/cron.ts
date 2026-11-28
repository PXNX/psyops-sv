// src/lib/server/cron.ts
// How scheduled jobs (/api/cron/*) report back. The scheduler only looks at
// the HTTP status, so a run where anything failed must answer with an error
// status; otherwise it is listed as completed and the failure goes unnoticed.

/** Summary of a finished run. Any failure turns it into a 500. */
export function cronResponse(job: string, summary: Record<string, unknown>, failures: number): Response {
	const ok = failures === 0;
	if (!ok) console.error(`[cron:${job}] run finished with ${failures} failure(s)`, summary);
	return Response.json(
		{ success: ok, job, timestamp: new Date().toISOString(), failures, ...summary },
		{ status: ok ? 200 : 500 }
	);
}

/**
 * True only in the job's original UTC slot. While the platform fires every
 * hour, daily and weekly jobs check here so they keep their real cadence.
 * `weekday` uses Date.getUTCDay(): 0 = Sunday, 1 = Monday.
 */
export function cronSlot(hour: number, weekday?: number, now = new Date()): boolean {
	if (now.getUTCHours() !== hour) return false;
	return weekday === undefined || now.getUTCDay() === weekday;
}

/** True on a fixed interval of hours since midnight (e.g. every 6 h). */
export function cronEveryHours(hours: number, now = new Date()): boolean {
	return hours > 0 && now.getUTCHours() % hours === 0;
}

/** A run that fired but was not due yet. */
export function cronSkipped(job: string, reason: string): Response {
	return cronResponse(job, { skipped: true, reason }, 0);
}

/** The run crashed before it could finish. */
export function cronCrash(job: string, error: unknown): Response {
	console.error(`[cron:${job}] run crashed:`, error);
	return Response.json(
		{
			success: false,
			job,
			timestamp: new Date().toISOString(),
			error: error instanceof Error ? error.message : "Unknown error"
		},
		{ status: 500 }
	);
}
