DO $$
DECLARE
	dupes text;
BEGIN
	SELECT string_agg("email" || ' (ids ' || ids || ')', E'\n') INTO dupes
	FROM (
		SELECT lower(btrim("email")) AS "email", string_agg("id"::text, ', ' ORDER BY "id") AS ids
		FROM "users"
		WHERE "email" IS NOT NULL
		GROUP BY lower(btrim("email"))
		HAVING count(*) > 1
	) d("email", ids);
	IF dupes IS NOT NULL THEN
		RAISE EXCEPTION E'Cannot make user emails unique: these emails exist more than once (ignoring case and spaces). Merge or remove the extra users by hand, then restart:\n%', dupes;
	END IF;
END $$;--> statement-breakpoint
UPDATE "users" SET "email" = lower(btrim("email")) WHERE "email" IS NOT NULL AND "email" <> lower(btrim("email"));--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "users_email_unique" ON "users" USING btree ("email");
