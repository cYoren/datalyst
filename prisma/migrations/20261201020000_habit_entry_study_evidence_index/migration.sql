-- The evidence export reads one participant's outcome entries by habit, user and date window.
-- The existing single-column indexes cannot serve that predicate together.
CREATE INDEX IF NOT EXISTS "HabitEntry_habitId_userId_logicalDate_idx" ON "HabitEntry"("habitId", "userId", "logicalDate");
