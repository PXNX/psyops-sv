// drizzle.config.ts
import { defineConfig } from "drizzle-kit";

export default defineConfig({
	schema: [
		"./src/lib/server/schema.ts",
		"./src/lib/server/schema-investments.ts",
		"./src/lib/server/schema-chronicle.ts",
		"./src/lib/server/schema-play.ts"
	],
	out: "./drizzle",
	dialect: "postgresql",
	dbCredentials: {
		url: process.env.DATABASE_URL || "postgresql://localhost:5432/rw"
	}
});
