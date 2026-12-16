import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

if (existsSync(".env")) {
  console.log("Keeping the existing .env file.");
} else {
  const template = readFileSync(".env.example", "utf8");
  const secret = randomBytes(32).toString("hex");
  writeFileSync(
    ".env",
    template.replace("replace-with-a-random-secret", secret),
    { flag: "wx", mode: 0o600 },
  );
  console.log("Created .env for this computer.");
}
