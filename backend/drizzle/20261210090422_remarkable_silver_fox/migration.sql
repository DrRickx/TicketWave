CREATE TYPE "discount_type" AS ENUM('percentage', 'fixed');--> statement-breakpoint
CREATE TYPE "ticket_types" AS ENUM('general', 'vip', 'vvip', 'early_bird');--> statement-breakpoint
CREATE TABLE "event_tickets" (
	"id" uuid PRIMARY KEY,
	"event_id" uuid NOT NULL,
	"type" "ticket_types" DEFAULT 'general'::"ticket_types" NOT NULL,
	"price_in_cents" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'PHP' NOT NULL,
	"total_quantity" integer NOT NULL,
	"quantity_sold" integer DEFAULT 0 NOT NULL,
	"max_per_order" integer DEFAULT 1 NOT NULL,
	"sale_start" timestamp with time zone NOT NULL,
	"sale_end" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "price_non_negative" CHECK ("price_in_cents" >= 0),
	CONSTRAINT "quantity_valid" CHECK ("total_quantity" > 0 AND "quantity_sold" >= 0 AND "quantity_sold" <= "total_quantity"),
	CONSTRAINT "max_per_order_valid" CHECK ("max_per_order" > 0),
	CONSTRAINT "sale_window_valid" CHECK ("sale_end" > "sale_start")
);
--> statement-breakpoint
CREATE TABLE "promo_codes" (
	"id" uuid PRIMARY KEY,
	"event_id" uuid NOT NULL,
	"code" text NOT NULL,
	"discount_type" "discount_type" NOT NULL,
	"discount_value" integer NOT NULL,
	"usage_limit" integer,
	"used_count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone,
	CONSTRAINT "promo_event_code_unique" UNIQUE("event_id","code"),
	CONSTRAINT "discount_valid" CHECK ("discount_value" > 0 AND ("discount_type" <> 'percentage' OR "discount_value" <= 100))
);
--> statement-breakpoint
CREATE TABLE "user_tickets" (
	"id" uuid PRIMARY KEY,
	"ticket_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "venue_staffs" RENAME TO "events_staffs";--> statement-breakpoint
ALTER TABLE "events_staffs" RENAME CONSTRAINT "venue_stafs_added_by_not_staff" TO "events_staffs_added_by_not_staff";--> statement-breakpoint
ALTER TABLE "events_staffs" RENAME CONSTRAINT "venue_staffs_event_staff_unique" TO "events_staffs_event_staff_unique";--> statement-breakpoint
CREATE INDEX "event_tickets_event_id_idx" ON "event_tickets" ("event_id");--> statement-breakpoint
ALTER TABLE "event_tickets" ADD CONSTRAINT "event_tickets_event_id_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_event_id_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD CONSTRAINT "user_tickets_ticket_id_event_tickets_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "event_tickets"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD CONSTRAINT "user_tickets_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;