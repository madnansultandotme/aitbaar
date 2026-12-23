import type { Role } from "@/generated/prisma/client";

/** Where each role's dashboard lives. Organizers: /organizer. Platform admin: /admin. */
export function dashboardPathFor(role: Role): "/admin" | "/organizer" {
  return role === "ADMIN" ? "/admin" : "/organizer";
}
