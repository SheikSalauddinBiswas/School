import { PrismaClient } from "@prisma/client";
import { seedDatabaseIfEmpty } from "../lib/prisma-store";

const prisma = new PrismaClient();

async function main() {
  const seeded = await seedDatabaseIfEmpty();
  console.log(seeded ? "Seeded demo data." : "Database already has data — seed skipped.");
  console.log("Demo logins: admin@campusmark.edu/admin123, teacher@campusmark.edu/teacher123,");
  console.log("student@campusmark.edu/student123, guardian@campusmark.edu/guardian123");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
