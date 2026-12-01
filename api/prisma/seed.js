import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL || "admin@email.com";
  const password = process.env.ADMIN_PASSWORD || "123456";
  const name = process.env.ADMIN_NAME || "Admin HelpDesk";

  const passwordHash = await bcrypt.hash(password, 10);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      role: "ADMIN",
    },
    create: {
      name,
      email,
      passwordHash,
      role: "ADMIN",
    },
  });

  console.log(`Admin pronto: ${admin.email} (${admin.role})`);

  const defaultsCount = await prisma.defaultAvailability.count();
  if (defaultsCount === 0) {
    const workDays = ["SEG", "TER", "QUA", "QUI", "SEX"];
    await prisma.defaultAvailability.createMany({
      data: workDays.flatMap((weekDay) => [
        { weekDay, startTime: "08:00", endTime: "12:00" },
        { weekDay, startTime: "14:00", endTime: "18:00" },
      ]),
    });
    console.log("Horários padrão criados: Seg–Sex 08:00–12:00 e 14:00–18:00");
  }
 
}

main()
  .catch((error) => {
    console.error("Seed falhou:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
