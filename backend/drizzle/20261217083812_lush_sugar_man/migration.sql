CREATE TYPE "order_status" AS ENUM('pending', 'paid', 'expired', 'cancelled', 'refund_pending', 'refunded', 'refund_failed');--> statement-breakpoint
CREATE TYPE "user_ticket_status" AS ENUM('held', 'valid', 'cancelled', 'checked_in');--> statement-breakpoint
CREATE TABLE "email_outbox" (
	"id" uuid PRIMARY KEY,
	"order_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY,
	"order_id" uuid NOT NULL,
	"ticket_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_in_cents" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY,
	"event_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "order_status" DEFAULT 'pending'::"order_status" NOT NULL,
	"total_in_cents" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'PHP' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"maya_checkout_id" text UNIQUE,
	"maya_payment_id" text,
	"refund_id" text,
	"refund_attemps" integer DEFAULT 0 NOT NULL,
	"paid_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "event_tickets" ADD COLUMN "quantity_held" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD COLUMN "order_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD COLUMN "code" text NOT NULL;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD COLUMN "attendee_name" text NOT NULL;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD COLUMN "attendee_email" text NOT NULL;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD COLUMN "status" "user_ticket_status" DEFAULT 'held'::"user_ticket_status" NOT NULL;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD COLUMN "checked_in_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD CONSTRAINT "user_tickets_code_key" UNIQUE("code");--> statement-breakpoint
CREATE INDEX "email_outbox_due_idx" ON "email_outbox" ("status","next_attempt_at");--> statement-breakpoint
CREATE INDEX "order_status_expires_dix" ON "orders" ("status","expires_at");--> statement-breakpoint
CREATE INDEX "order_status_idx" ON "orders" ("user_id");--> statement-breakpoint
ALTER TABLE "email_outbox" ADD CONSTRAINT "email_outbox_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_ticket_id_event_tickets_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "event_tickets"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_event_id_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_tickets" ADD CONSTRAINT "user_tickets_order_id_orders_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "event_tickets" DROP CONSTRAINT "quantity_valid", ADD CONSTRAINT "quantity_valid" CHECK ("total_quantity" > 0
          AND "quantity_sold" >= 0
          AND "quantity_held" >= 0
          AND "quantity_sold" + "quantity_held" <= "total_quantity");