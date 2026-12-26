import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { Problem } from "./core.mjs";
// Only this public identifier can be sent to the Google Identity Services UI.
export function googleWebClient(value) {
  return typeof value === "string" &&
    /^[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(value)
    ? value
    : undefined;
}
const keys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
export async function googleIdentity(token, clientId, nonce, resolve = keys) {
  try {
    const { payload } = await jwtVerify(token, resolve, {
      algorithms: ["RS256"],
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: clientId,
      requiredClaims: ["exp", "iat", "sub", "nonce"],
      maxTokenAge: "10m",
    });
    if (
      !nonce ||
      payload.nonce !== nonce ||
      payload.email_verified !== true ||
      (payload.azp && payload.azp !== clientId)
    )
      throw Error();
    const email = z.email().max(254).parse(payload.email).toLowerCase();
    return {
      realm: "google",
      subject: z.string().min(1).max(255).parse(payload.sub),
      email,
      // A verified third-party email alone is not sufficient for an owner role.
      authoritative:
        email.endsWith("@gmail.com") || (typeof payload.hd === "string" && !!payload.hd),
      ttl: 12 * 3600000,
    };
  } catch {
    throw new Problem("Google could not verify your sign-in. Please try again.", 401);
  }
}
