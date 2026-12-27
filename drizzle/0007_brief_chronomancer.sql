ALTER TABLE "user" ADD COLUMN "privacy_consent_accepted_at" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "privacy_consent_version" text;--> statement-breakpoint
CREATE INDEX "workout_set_user_exercise_name_idx" ON "workout_set" USING btree ("user_id","exercise_name");--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "food_item_name_trgm_idx" ON "food_item" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "exercise_name_trgm_idx" ON "exercise" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_name_trgm_idx" ON "user" USING gin ("name" gin_trgm_ops);
