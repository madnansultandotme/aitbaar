-- Registration -> TicketType: NO ACTION instead of RESTRICT.
-- RESTRICT is checked immediately, so deleting an event (which cascades to both its registrations and its
-- ticket types) could fail depending on cascade order. NO ACTION is checked at the end of the statement:
-- the event delete succeeds, and deleting a ticket type that still has registrations is still refused.
ALTER TABLE "Registration" DROP CONSTRAINT "Registration_ticketTypeId_fkey";

ALTER TABLE "Registration"
  ADD CONSTRAINT "Registration_ticketTypeId_fkey"
  FOREIGN KEY ("ticketTypeId") REFERENCES "TicketType"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
