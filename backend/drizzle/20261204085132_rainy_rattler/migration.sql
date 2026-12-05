CREATE TABLE "barangays" (
	"code" varchar(10) PRIMARY KEY,
	"name" varchar NOT NULL,
	"city_code" varchar(10) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY,
	"name" varchar NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"code" varchar(10) PRIMARY KEY,
	"name" varchar NOT NULL,
	"province_code" varchar(10),
	"region_code" varchar(10) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY,
	"title" varchar NOT NULL,
	"description" varchar,
	"banner_url" varchar,
	"category" uuid NOT NULL,
	"venue" uuid NOT NULL,
	"date_from" date NOT NULL,
	"date_to" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "check_events_date_range" CHECK ("date_from" <= "date_to")
);
--> statement-breakpoint
CREATE TABLE "provinces" (
	"code" varchar(10) PRIMARY KEY,
	"name" varchar NOT NULL,
	"region_code" varchar(10) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "venues" (
	"id" uuid PRIMARY KEY,
	"name" varchar NOT NULL,
	"description" text,
	"venue_url" varchar,
	"street_address" text NOT NULL,
	"province_code" varchar(10),
	"city_code" varchar(10) NOT NULL,
	"barangay_code" varchar(10) NOT NULL,
	"postal_code" varchar(10),
	"latitude" double precision,
	"longitude" double precision,
	"timezone" varchar DEFAULT 'Asia/Manila' NOT NULL,
	"capacity" integer NOT NULL,
	"contact_email" varchar,
	"contact_phone" varchar,
	"website" varchar,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "check_venues_capacity" CHECK ("capacity" >= 0)
);
--> statement-breakpoint
CREATE INDEX "idx_barangays_city_code" ON "barangays" ("city_code");--> statement-breakpoint
CREATE INDEX "idx_categories_name" ON "categories" ("name");--> statement-breakpoint
CREATE INDEX "idx_cities_province_code" ON "cities" ("province_code");--> statement-breakpoint
CREATE INDEX "idx_events_title" ON "events" ("title");--> statement-breakpoint
CREATE INDEX "idx_events_category" ON "events" ("category");--> statement-breakpoint
CREATE INDEX "idx_events_venue" ON "events" ("venue");--> statement-breakpoint
CREATE INDEX "idx_events_date_range" ON "events" ("date_from","date_to");--> statement-breakpoint
CREATE INDEX "idx_venues_name" ON "venues" ("name");--> statement-breakpoint
CREATE INDEX "idx_venues_location" ON "venues" ("province_code","city_code","barangay_code");--> statement-breakpoint
ALTER TABLE "barangays" ADD CONSTRAINT "barangays_city_code_cities_code_fkey" FOREIGN KEY ("city_code") REFERENCES "cities"("code");--> statement-breakpoint
ALTER TABLE "cities" ADD CONSTRAINT "cities_province_code_provinces_code_fkey" FOREIGN KEY ("province_code") REFERENCES "provinces"("code");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_category_categories_id_fkey" FOREIGN KEY ("category") REFERENCES "categories"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_venue_venues_id_fkey" FOREIGN KEY ("venue") REFERENCES "venues"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_province_code_provinces_code_fkey" FOREIGN KEY ("province_code") REFERENCES "provinces"("code");--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_city_code_cities_code_fkey" FOREIGN KEY ("city_code") REFERENCES "cities"("code");--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_barangay_code_barangays_code_fkey" FOREIGN KEY ("barangay_code") REFERENCES "barangays"("code");