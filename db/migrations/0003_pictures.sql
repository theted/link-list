CREATE TABLE "pictures" (
	"link_id" integer NOT NULL,
	"kind" varchar(8) NOT NULL,
	"type" varchar(64),
	"bytes" "bytea",
	"fetched_at" timestamp NOT NULL,
	CONSTRAINT "pictures_link_id_kind_pk" PRIMARY KEY("link_id","kind")
);
--> statement-breakpoint
ALTER TABLE "pictures" ADD CONSTRAINT "pictures_link_id_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."links"("id") ON DELETE cascade ON UPDATE no action;