CREATE TYPE "auth_method" AS ENUM('password', 'google', 'facebook', 'apple', 'magic_link');--> statement-breakpoint
CREATE TYPE "one_time_purpose" AS ENUM('password_reset', 'magic_link', 'email_change');--> statement-breakpoint
CREATE TYPE "registration_status" AS ENUM('pending', 'verified', 'expired', 'cancelled');--> statement-breakpoint
CREATE TYPE "sign_in_failure_reason" AS ENUM('bad_password', 'unknown_user', 'locked', 'unverified', 'suspended', 'mfa_failed');--> statement-breakpoint
CREATE TYPE "user_roles" AS ENUM('organizer', 'attendee', 'staff', 'admin');--> statement-breakpoint
CREATE TYPE "user_status" AS ENUM('active', 'pending', 'disabled', 'deleted');--> statement-breakpoint
CREATE TABLE "one_time_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"purpose" "one_time_purpose" NOT NULL,
	"token_hash" text NOT NULL UNIQUE,
	"expires_at" timestamp NOT NULL,
	"consumed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"session_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL UNIQUE,
	"issued_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"used_at" timestamp,
	"replaced_by" uuid,
	"revoked_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"device_name" text,
	"user_agent" text,
	"ip_address" inet,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_used_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"revoked_at" timestamp,
	"revoked_reason" text
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"user_id" uuid PRIMARY KEY,
	"first_name" varchar(255) NOT NULL,
	"middle_name" varchar(255),
	"last_name" varchar(255) NOT NULL,
	"gender" integer DEFAULT 4 NOT NULL,
	"birth_date" date,
	"phone_number" varchar(255),
	"image_url" varchar,
	"address_line_1" text,
	"address_line_2" text
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY,
	"username" varchar(255) NOT NULL UNIQUE,
	"email" varchar NOT NULL UNIQUE,
	"password" varchar(255) NOT NULL,
	"role" "user_roles" DEFAULT 'attendee'::"user_roles" NOT NULL,
	"token_version" integer DEFAULT 0 NOT NULL,
	"failed_logins" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "idx_ott_user_purpose" ON "one_time_tokens" ("user_id","purpose");--> statement-breakpoint
CREATE INDEX "idx_refresh_session" ON "refresh_tokens" ("session_id");--> statement-breakpoint
CREATE INDEX "idx_refresh_expires" ON "refresh_tokens" ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_sessions_user_active" ON "sessions" ("user_id") WHERE "revoked_at" IS NULL;--> statement-breakpoint
ALTER TABLE "one_time_tokens" ADD CONSTRAINT "one_time_tokens_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_session_id_sessions_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_replaced_by_refresh_tokens_id_fkey" FOREIGN KEY ("replaced_by") REFERENCES "refresh_tokens"("id");--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;