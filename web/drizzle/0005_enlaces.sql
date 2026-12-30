CREATE TABLE "link" (
	"activation_id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "link_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "link" ADD CONSTRAINT "link_activation_id_activation_id_fk" FOREIGN KEY ("activation_id") REFERENCES "public"."activation"("id") ON DELETE cascade ON UPDATE no action;