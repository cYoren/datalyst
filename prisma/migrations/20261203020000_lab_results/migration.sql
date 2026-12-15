CREATE TYPE "LabResultSource" AS ENUM ('RECORDED', 'IMPORTED', 'MODELED');

CREATE TABLE "LabResult" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "unit" TEXT,
    "referenceRange" TEXT,
    "collectedAt" TIMESTAMP(3) NOT NULL,
    "timeZone" TEXT NOT NULL,
    "source" "LabResultSource" NOT NULL DEFAULT 'RECORDED',
    "provenance" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LabResult_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LabResult_userId_collectedAt_idx" ON "LabResult"("userId", "collectedAt");
CREATE INDEX "LabResult_userId_source_idx" ON "LabResult"("userId", "source");
ALTER TABLE "LabResult" ADD CONSTRAINT "LabResult_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
