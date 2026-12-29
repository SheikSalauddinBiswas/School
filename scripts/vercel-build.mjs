import { execSync } from "node:child_process";

const run = (cmd) => {
  console.log(`[vercel-build] ${cmd}`);
  execSync(cmd, { stdio: "inherit" });
};

run("npx prisma generate");
if (process.env.DATABASE_URL) {
  // Apply migrations when a database is connected; demo seed runs on first
  // request if tables are empty (see lib/prisma-store.ts).
  run("npx prisma migrate deploy");
} else {
  console.log("[vercel-build] DATABASE_URL not set — building in demo mode.");
}
run("npx next build");
