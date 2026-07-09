/**
 * Quick database connection test.
 *
 * Run: npx tsx --require dotenv/config test-db-connection.ts dotenv_config_path=.env.local
 */
import { prisma } from "./lib/prisma";

async function main() {
  console.log("🔌 Connecting to Supabase via Prisma...");

  // Test 1: Create a user
  const user = await prisma.user.create({
    data: { email: "test@pakhelper.com", name: "Test User" },
  });
  console.log("  ✅ User created:", user.id, user.email);

  // Test 2: Create a 1:1 profile
  const profile = await prisma.userProfile.create({
    data: {
      userId: user.id,
      phone: "0300-1234567",
      city: "Karachi",
      profession: "Software Engineer",
      skills: ["TypeScript", "React", "Next.js"],
    },
  });
  console.log("  ✅ Profile created:", profile.id);

  // Test 3: Relation query
  const userWithProfile = await prisma.user.findUnique({
    where: { id: user.id },
    include: { profile: true },
  });
  console.log(
    "  ✅ Relation query:",
    userWithProfile?.name,
    "→",
    userWithProfile?.profile?.city
  );

  // Test 4: Application
  const app = await prisma.application.create({
    data: {
      userId: user.id,
      title: "Software Engineer",
      company: "Tech Corp",
      location: "Karachi",
      status: "Applied",
      fields: { experience: "3 years" },
    },
  });
  console.log("  ✅ Application created:", app.id, app.status);

  // Test 5: Activity log
  await prisma.activityLog.create({
    data: {
      userId: user.id,
      action: "test",
      category: "profile",
      description: "Database connection test",
    },
  });
  console.log("  ✅ Activity log created");

  // Cleanup
  await prisma.user.delete({ where: { id: user.id } });
  console.log("  ✅ Test data cleaned up");

  // List tables
  const tables: { table_name: string }[] = await prisma
    .$queryRaw`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`;
  console.log("\n📊 Database tables:");
  for (const t of tables) console.log("   •", t.table_name);

  await prisma.$disconnect();
  console.log("\n✅ Connection test PASSED!");
}

main().catch((e) => {
  console.error("\n❌ Connection test FAILED:", e);
  process.exit(1);
});
