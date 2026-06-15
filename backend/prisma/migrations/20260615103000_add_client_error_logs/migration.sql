-- CreateTable
CREATE TABLE IF NOT EXISTS "client_error_logs" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "level" TEXT NOT NULL DEFAULT 'error',
    "source" TEXT NOT NULL DEFAULT 'mobile',
    "event" TEXT,
    "message" TEXT NOT NULL,
    "stack" TEXT,
    "route" TEXT,
    "appVersion" TEXT,
    "platform" TEXT,
    "device" JSONB,
    "context" JSONB,
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_error_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "client_error_logs_createdAt_idx" ON "client_error_logs"("createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "client_error_logs_userId_idx" ON "client_error_logs"("userId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "client_error_logs_level_idx" ON "client_error_logs"("level");

-- AddForeignKey
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'client_error_logs_userId_fkey'
    ) THEN
        ALTER TABLE "client_error_logs"
        ADD CONSTRAINT "client_error_logs_userId_fkey"
        FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
