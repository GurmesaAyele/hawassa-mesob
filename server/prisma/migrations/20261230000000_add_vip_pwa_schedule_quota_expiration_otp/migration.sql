-- Add EXPIRED status to TicketStatus enum
ALTER TYPE "TicketStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

-- Add validity & expiration fields to vip_tickets
ALTER TABLE "vip_tickets"
  ADD COLUMN IF NOT EXISTS "validFrom" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "expiredAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "vip_tickets_expiresAt_status_idx" ON "vip_tickets"("expiresAt", "status");

-- Manager-controlled dynamic VIP quota and operating schedule settings
CREATE TABLE IF NOT EXISTS "vip_settings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "dailyQuota" INTEGER NOT NULL DEFAULT 30,
  "openTime" TEXT NOT NULL DEFAULT '08:00',
  "closeTime" TEXT NOT NULL DEFAULT '17:00',
  "workingDays" INTEGER[] NOT NULL DEFAULT ARRAY[1, 2, 3, 4, 5]::INTEGER[],
  "isOrderingEnabled" BOOLEAN NOT NULL DEFAULT true,
  "disabledReason" TEXT,
  "updatedById" TEXT,
  "updatedByName" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "vip_settings_pkey" PRIMARY KEY ("id")
);

INSERT INTO "vip_settings" ("id", "dailyQuota", "openTime", "closeTime", "workingDays", "isOrderingEnabled")
VALUES ('default', 30, '08:00', '17:00', ARRAY[1, 2, 3, 4, 5]::INTEGER[], true)
ON CONFLICT ("id") DO NOTHING;

-- Secure Phone OTP & customer tracking verification sessions
CREATE TABLE IF NOT EXISTS "vip_phone_otps" (
  "id" TEXT NOT NULL,
  "normalizedPhone" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "sessionTokenHash" TEXT,
  "sessionExpiresAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "vip_phone_otps_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "vip_phone_otps_normalizedPhone_idx" ON "vip_phone_otps"("normalizedPhone");
CREATE INDEX IF NOT EXISTS "vip_phone_otps_sessionTokenHash_idx" ON "vip_phone_otps"("sessionTokenHash");
CREATE INDEX IF NOT EXISTS "vip_phone_otps_expiresAt_idx" ON "vip_phone_otps"("expiresAt");
