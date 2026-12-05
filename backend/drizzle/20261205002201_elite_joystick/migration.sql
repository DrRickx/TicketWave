CREATE TYPE "event_status" AS ENUM('draft', 'published', 'cancelled', 'completed');--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "created_by" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_users_id_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE;