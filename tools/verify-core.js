// Browser verifier for TrustLink signed site identities. Bundled into payroll/vendor/trustlink-verify.js.
import { verifyMessage } from "viem";

export function trustLinkMessage(path, sha256) {
  return `TrustLink signed site identity v1\nartifact: ${path}\nsha256: ${sha256}`;
}

export async function sha256Hex(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyTrustLinkSignature({ signer, path, sha256, signature }) {
  try {
    return await verifyMessage({
      address: signer,
      message: trustLinkMessage(path, sha256),
      signature,
    });
  } catch {
    return false;
  }
}