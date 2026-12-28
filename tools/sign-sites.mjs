// Signs the public TrustLink artifacts with demo-only EIP-191 keys and writes one
// signatures/agent-manifest.sig.json next to each site's public files.
// Usage: node tools/sign-sites.mjs
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { privateKeyToAccount } from "viem/accounts";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

// Well-known Hardhat demo keys. PUBLIC, DEMO ONLY. Never send real assets to them.
const SITES = [
  {
    key: "payroll",
    site: "TrustLink Payroll",
    network: "trustlink_payroll",
    privateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  },
  {
    key: "audit",
    site: "TrustLink Audit",
    network: "trustlink_audit",
    privateKey: "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
  },
];

function messageFor(artifactPath, sha256) {
  return `TrustLink signed site identity v1\nartifact: ${artifactPath}\nsha256: ${sha256}`;
}

for (const site of SITES) {
  const dir = path.join(root, site.key);
  const account = privateKeyToAccount(site.privateKey);
  const paths = ["agent-manifest.json", `${site.network}.network.json`];
  const artifacts = [];
  for (const artifactPath of paths) {
    const bytes = await readFile(path.join(dir, artifactPath));
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const signature = await account.signMessage({ message: messageFor(artifactPath, sha256) });
    artifacts.push({ path: artifactPath, sha256, signature });
  }
  const doc = {
    version: "trustlink-signature/v1",
    site: site.site,
    network: site.network,
    signer: account.address,
    scheme: "EIP-191 personal_sign over a SHA-256 digest statement",
    issuedAt: new Date().toISOString(),
    note: "Signed with a public demo-only key. Never use these keys for real assets.",
    artifacts,
  };
  const outDir = path.join(dir, "signatures");
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, "agent-manifest.sig.json"), JSON.stringify(doc, null, 2) + "\n");
  console.log(`${site.site}: signer ${account.address}`);
  for (const artifact of artifacts) {
    console.log(`  ${artifact.path} sha256=${artifact.sha256}`);
  }
}