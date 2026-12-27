"use client";

import { createAuthClient } from "better-auth/react";
import { twoFactorClient, magicLinkClient } from "better-auth/client/plugins";

/** The login form handles the second step itself, so no global redirect is configured. */
export const authClient = createAuthClient({ plugins: [twoFactorClient(), magicLinkClient()] });
