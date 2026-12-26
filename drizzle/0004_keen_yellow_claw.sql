CREATE TYPE "public"."trainer_client_status" AS ENUM('pending', 'active', 'revoked');--> statement-breakpoint
CREATE TABLE "assigned_workout" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" text NOT NULL,
	"client_id" text NOT NULL,
	"title" text NOT NULL,
	"scheduled_date" date,
	"notes" text,
	"exercises_json" text NOT NULL,
	"is_completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assigned_workout" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "body_weight_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"logged_date" date NOT NULL,
	"weight_kg" numeric(5, 2) NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "body_weight_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "message" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" text NOT NULL,
	"client_id" text NOT NULL,
	"sender_user_id" text NOT NULL,
	"body" text NOT NULL,
	"read_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "message" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "trainer_client" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trainer_id" text NOT NULL,
	"client_id" text NOT NULL,
	"status" "trainer_client_status" DEFAULT 'pending' NOT NULL,
	"share_medical_notes" boolean DEFAULT false NOT NULL,
	"share_medical_notes_updated_at" timestamp,
	"invited_at" timestamp DEFAULT now() NOT NULL,
	"accepted_at" timestamp,
	"revoked_at" timestamp,
	"revoked_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trainer_client" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "assigned_workout" ADD CONSTRAINT "assigned_workout_trainer_id_user_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assigned_workout" ADD CONSTRAINT "assigned_workout_client_id_user_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "body_weight_log" ADD CONSTRAINT "body_weight_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_trainer_id_user_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_client_id_user_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_sender_user_id_user_id_fk" FOREIGN KEY ("sender_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trainer_client" ADD CONSTRAINT "trainer_client_trainer_id_user_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trainer_client" ADD CONSTRAINT "trainer_client_client_id_user_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trainer_client" ADD CONSTRAINT "trainer_client_revoked_by_user_id_user_id_fk" FOREIGN KEY ("revoked_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assigned_workout_client_date_idx" ON "assigned_workout" USING btree ("client_id","scheduled_date");--> statement-breakpoint
CREATE INDEX "assigned_workout_trainer_client_idx" ON "assigned_workout" USING btree ("trainer_id","client_id");--> statement-breakpoint
CREATE INDEX "body_weight_log_user_date_idx" ON "body_weight_log" USING btree ("user_id","logged_date");--> statement-breakpoint
CREATE INDEX "message_thread_created_idx" ON "message" USING btree ("trainer_id","client_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "trainer_client_pair_uidx" ON "trainer_client" USING btree ("trainer_id","client_id");--> statement-breakpoint
CREATE INDEX "trainer_client_trainer_status_idx" ON "trainer_client" USING btree ("trainer_id","status");--> statement-breakpoint
CREATE INDEX "trainer_client_client_status_idx" ON "trainer_client" USING btree ("client_id","status");