CREATE TABLE "Medication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "genericName" TEXT,
    "rxCui" TEXT,
    "halfLifeHours" DOUBLE PRECISION,
    "halfLifeSource" TEXT,
    "doseUnit" TEXT NOT NULL DEFAULT 'mg',
    "supplyQuantity" DOUBLE PRECISION,
    "supplyUnit" TEXT,
    "symptomTrackerId" TEXT,
    "labTrackerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Medication_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MedicationDose" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "medicationId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "takenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MedicationDose_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Medication_userId_idx" ON "Medication"("userId");
CREATE INDEX "Medication_userId_name_idx" ON "Medication"("userId", "name");
CREATE INDEX "Medication_symptomTrackerId_idx" ON "Medication"("symptomTrackerId");
CREATE INDEX "Medication_labTrackerId_idx" ON "Medication"("labTrackerId");
CREATE INDEX "MedicationDose_userId_takenAt_idx" ON "MedicationDose"("userId", "takenAt");
CREATE INDEX "MedicationDose_medicationId_takenAt_idx" ON "MedicationDose"("medicationId", "takenAt");

ALTER TABLE "Medication" ADD CONSTRAINT "Medication_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MedicationDose" ADD CONSTRAINT "MedicationDose_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MedicationDose" ADD CONSTRAINT "MedicationDose_medicationId_fkey"
  FOREIGN KEY ("medicationId") REFERENCES "Medication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Medication" ADD CONSTRAINT "Medication_symptomTrackerId_fkey"
  FOREIGN KEY ("symptomTrackerId") REFERENCES "Habit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Medication" ADD CONSTRAINT "Medication_labTrackerId_fkey"
  FOREIGN KEY ("labTrackerId") REFERENCES "Habit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
