-- Reset a reminder only when the actual scheduled time changes, even if the
-- caller is an older route or direct SQL client. Works inside the same transaction.
CREATE FUNCTION reset_task_reminder() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.deadline IS DISTINCT FROM OLD.deadline THEN
    NEW.reminded_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER task_reminder_reschedule BEFORE UPDATE ON tasks
FOR EACH ROW EXECUTE FUNCTION reset_task_reminder();

CREATE FUNCTION reset_meeting_reminder() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.start_time IS DISTINCT FROM OLD.start_time THEN
    NEW.reminded_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER meeting_reminder_reschedule BEFORE UPDATE ON meetings
FOR EACH ROW EXECUTE FUNCTION reset_meeting_reminder();
