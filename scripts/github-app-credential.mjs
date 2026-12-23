// A git credential helper: trades the GitHub App's private key for a token that
// lasts an hour and reaches this repository only. scripts/push.sh sets it up.
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";

const APP_ID = "6356400";
const REPO = "commentware/commentware";
if (process.argv[2] !== "get") process.exit(0);

const asked = Object.fromEntries(
  readFileSync(0, "utf8").split("\n").filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);
if (asked.protocol !== "https" || asked.host !== "github.com" ||
    asked.path?.replace(/\.git$/, "") !== REPO) process.exit(0);

function fail(message) {
  console.error(`github-app-credential: ${message}`);
  console.log("quit=1");
  process.exit(1);
}

const pem = process.env.COMMENTWARE_GITHUB_APP_KEY;
if (!pem) fail("COMMENTWARE_GITHUB_APP_KEY is not set; push with scripts/push.sh");

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iat: now - 60, exp: now + 540, iss: APP_ID })}`;
const jwt = `${unsigned}.${sign("RSA-SHA256", Buffer.from(unsigned), createPrivateKey(pem)).toString("base64url")}`;

async function api(path, init = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${jwt}`,
      "user-agent": "github-app-credential",
    },
  });
  const body = await response.json();
  if (!response.ok) fail(`${path} answered ${response.status}: ${body.message}`);
  return body;
}

const installation = await api(`/repos/${REPO}/installation`);
const { token } = await api(`/app/installations/${installation.id}/access_tokens`, {
  method: "POST",
  body: JSON.stringify({ repositories: [REPO.split("/")[1]] }),
});
console.log(`username=x-access-token\npassword=${token}`);
