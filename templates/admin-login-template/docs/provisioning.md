# Owner credential provisioning

Run locally from the project root (or any Node.js environment) to generate values for the three required server-only Vercel environment variables.

```bash
node -e '
const { randomBytes, scryptSync, createHmac } = require("node:crypto");
const password = process.argv[1];
if (!password || password.length < 16) {
  console.error("Use a unique password of at least 16 characters.");
  process.exit(1);
}
const salt = randomBytes(16).toString("hex");
const hash = scryptSync(password, salt, 64).toString("hex");
const base32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const bytes = randomBytes(20);
let bits = "";
for (const b of bytes) bits += b.toString(2).padStart(8, "0");
let totp = "";
for (let i = 0; i + 5 <= bits.length; i += 5) totp += base32[parseInt(bits.slice(i, i + 5), 2)];
console.log("ADMIN_SESSION_SECRET=" + randomBytes(32).toString("hex"));
console.log("ADMIN_PASSWORD_HASH=scrypt$" + salt + "$" + hash);
console.log("ADMIN_TOTP_SECRET=" + totp);
' "REPLACE_WITH_A_UNIQUE_LONG_PASSWORD"
```

1. Add the three values as **Production** (and optionally Preview) env vars in Vercel → Project → Settings → Environment Variables.
2. Add `ADMIN_OWNER_EMAIL=owner@example.com` if you want to restrict the email field to one address.
3. Redeploy. Scan the `ADMIN_TOTP_SECRET` (or the `otpauth://` URI shown on first enrollment) into an authenticator app.
4. To rotate credentials: generate new values, update Vercel env vars, redeploy, and sign out any active session (cookie signature changes with `ADMIN_SESSION_SECRET`).

Never commit these values, never prefix them with `NEXT_PUBLIC_`, and store the password/secret in a password manager.
