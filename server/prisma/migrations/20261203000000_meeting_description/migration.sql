-- The calendar sends an optional description when creating or editing a meeting.
ALTER TABLE "meetings" ADD COLUMN "description" TEXT;
