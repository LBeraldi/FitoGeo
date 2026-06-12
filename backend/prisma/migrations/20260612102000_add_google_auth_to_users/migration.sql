ALTER TABLE "users"
  ADD COLUMN "googleId" TEXT,
  ADD COLUMN "avatarUrl" TEXT,
  ADD COLUMN "authProvider" TEXT NOT NULL DEFAULT 'password',
  ADD COLUMN "lastLoginAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "users_googleId_key" ON "users"("googleId");
