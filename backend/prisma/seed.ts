import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const rawEmail = process.env.ADMIN_SEED_EMAIL ?? 'admin@bookmyspot.local';
  const email = rawEmail.trim().toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD ?? 'ChangeMe123!';
  const name = process.env.ADMIN_SEED_NAME ?? 'BookMySpot Admin';

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name,
      email,
      passwordHash,
      role: Role.ADMIN,
    },
  });
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
