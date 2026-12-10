CREATE TABLE "venue_staffs" (
	"id" uuid PRIMARY KEY,
	"event_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"added_by" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "venue_staffs_event_staff_unique" UNIQUE("event_id","staff_id"),
	CONSTRAINT "venue_stafs_added_by_not_staff" CHECK ("added_by" <> "staff_id")
);
--> statement-breakpoint
ALTER TABLE "venue_staffs" ADD CONSTRAINT "venue_staffs_event_id_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "venue_staffs" ADD CONSTRAINT "venue_staffs_staff_id_users_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "venue_staffs" ADD CONSTRAINT "venue_staffs_added_by_users_id_fkey" FOREIGN KEY ("added_by") REFERENCES "users"("id") ON DELETE CASCADE;