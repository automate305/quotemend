CREATE TABLE "approval_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"estimate_id" uuid NOT NULL,
	"user_id" text,
	"action" text NOT NULL,
	"original_body" text NOT NULL,
	"final_body" text NOT NULL,
	"character_changes" integer DEFAULT 0 NOT NULL,
	"review_duration_seconds" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pilot_baselines" (
	"workspace_id" uuid PRIMARY KEY NOT NULL,
	"baseline_close_rate_basis_points" integer NOT NULL,
	"default_gross_margin_basis_points" integer NOT NULL,
	"pilot_started_at" timestamp with time zone NOT NULL,
	"measurement_window_days" integer DEFAULT 30 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dispositions" ADD COLUMN "recorded_by_user_id" text;--> statement-breakpoint
ALTER TABLE "dispositions" ADD COLUMN "recovered_gross_profit_cents" integer;--> statement-breakpoint
ALTER TABLE "dispositions" ADD COLUMN "attributed_to_quotemend" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "dispositions" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_estimate_id_estimates_id_fk" FOREIGN KEY ("estimate_id") REFERENCES "public"."estimates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pilot_baselines" ADD CONSTRAINT "pilot_baselines_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dispositions" ADD CONSTRAINT "dispositions_recorded_by_user_id_users_id_fk" FOREIGN KEY ("recorded_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
DELETE FROM "dispositions" a USING "dispositions" b WHERE a."id" < b."id" AND a."workspace_id" = b."workspace_id" AND a."estimate_id" = b."estimate_id";--> statement-breakpoint
CREATE UNIQUE INDEX "dispositions_workspace_estimate_idx" ON "dispositions" USING btree ("workspace_id","estimate_id");
