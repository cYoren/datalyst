CREATE TABLE IF NOT EXISTS "CancelledDoseRequest" (
  "userId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("userId", "requestId"),
  CONSTRAINT "CancelledDoseRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
ALTER TABLE "CancelledDoseRequest" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "CancelledDoseRequest" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON TABLE "CancelledDoseRequest" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON TABLE "CancelledDoseRequest" FROM authenticated; END IF;
END $$;
