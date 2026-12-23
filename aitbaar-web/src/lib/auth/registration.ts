/** Organizer (HOST) sign-up is open unless explicitly switched off with ALLOW_REGISTRATION=false. */
export function registrationOpen(): boolean {
  return process.env.ALLOW_REGISTRATION !== "false";
}
