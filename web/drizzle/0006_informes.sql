CREATE TABLE "report" (
	"id" text PRIMARY KEY NOT NULL,
	"message" text NOT NULL,
	"email" text,
	"details" text NOT NULL,
	"version" text NOT NULL,
	"locale" text NOT NULL,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "report_created_idx" ON "report" USING btree ("created_at");