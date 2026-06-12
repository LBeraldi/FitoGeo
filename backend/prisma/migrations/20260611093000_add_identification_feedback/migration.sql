CREATE TABLE "identification_feedback" (
    "id" TEXT NOT NULL,
    "identificationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "verdict" TEXT NOT NULL,
    "reason" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "identification_feedback_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "identification_feedback_identificationId_idx" ON "identification_feedback"("identificationId");
CREATE INDEX "identification_feedback_userId_idx" ON "identification_feedback"("userId");

ALTER TABLE "identification_feedback" ADD CONSTRAINT "identification_feedback_identificationId_fkey" FOREIGN KEY ("identificationId") REFERENCES "identifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "identification_feedback" ADD CONSTRAINT "identification_feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
