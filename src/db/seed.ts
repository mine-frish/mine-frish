import "dotenv/config";
import { runSeed } from "./seed-core";
import { pool } from "./index";

async function main() {
  console.log("Seeding Mine Frish database...");
  await runSeed();
  console.log("Seed completed successfully!");
  await pool.end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
