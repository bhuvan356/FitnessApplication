CREATE TABLE "assigned_diet" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" text NOT NULL,
	"client_id" text NOT NULL,
	"title" text NOT NULL,
	"scheduled_date" date,
	"notes" text,
	"items_json" text NOT NULL,
	"is_completed" boolean DEFAULT false NOT NULL,
	"logged_food_ids_json" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assigned_diet" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "assigned_workout" ADD COLUMN "logged_session_id" uuid;--> statement-breakpoint
ALTER TABLE "assigned_diet" ADD CONSTRAINT "assigned_diet_trainer_id_user_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assigned_diet" ADD CONSTRAINT "assigned_diet_client_id_user_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assigned_diet_client_date_idx" ON "assigned_diet" USING btree ("client_id","scheduled_date");--> statement-breakpoint
CREATE INDEX "assigned_diet_trainer_client_idx" ON "assigned_diet" USING btree ("trainer_id","client_id");--> statement-breakpoint
ALTER TABLE "assigned_workout" ADD CONSTRAINT "assigned_workout_logged_session_id_workout_session_id_fk" FOREIGN KEY ("logged_session_id") REFERENCES "public"."workout_session"("id") ON DELETE set null ON UPDATE no action;