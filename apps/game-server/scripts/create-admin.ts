import { emailInput, passwordInput } from "../src/auth/auth.validation.js";
import { hashPassword } from "../src/auth/password-hash.js";
import { PrismaService } from "../src/database/prisma.service.js";
import { Prisma } from "../src/generated/prisma/client.js";

async function main(): Promise<void> {
  const email = emailInput(process.argv[2]);
  const db = new PrismaService();
  try {
    const existing = await db.user.findUnique({
      where: { normalizedEmail: email },
      select: { role: true, status: true },
    });
    if (existing?.role === 'ADMIN') {
      console.log(`Admin account already exists (${existing.status}).`);
      return;
    }
    if (existing) {
      console.error("Email belongs to an existing player. Use a dedicated admin email.");
      process.exitCode = 1;
      return;
    }

    const password = passwordInput(process.env.GEMORA_ADMIN_PASSWORD, true);
    const passwordHash = await hashPassword(password);
    await db.user.create({
      data: { normalizedEmail: email, role: 'ADMIN', status: 'ACTIVE', passwordHash },
      select: { id: true },
    });
    console.log(`Created admin account ${email}.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Prisma errors can reveal configuration or query details.
  const message = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
    ? 'Email already exists. Run the command again to check its account status.'
    : 'Unable to create admin. Check the email, GEMORA_ADMIN_PASSWORD (15–128 characters), and database connection.';
  console.error(message);
  process.exitCode = 1;
});
