import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const WORK_DAYS = ["SEG", "TER", "QUA", "QUI", "SEX"];

const DEFAULT_SLOTS = WORK_DAYS.flatMap((weekDay) => [
  { weekDay, startTime: "08:00", endTime: "12:00" },
  { weekDay, startTime: "14:00", endTime: "18:00" },
]);

const TECHNICIANS = [
  {
    name: "Ana Souza",
    email: "ana.tecnico@email.com",
    password: "123456",
    slots: WORK_DAYS.map((weekDay) => ({
      weekDay,
      startTime: "08:00",
      endTime: "12:00",
    })),
  },
  {
    name: "Bruno Lima",
    email: "bruno.tecnico@email.com",
    password: "123456",
    slots: WORK_DAYS.map((weekDay) => ({
      weekDay,
      startTime: "13:00",
      endTime: "17:00",
    })),
  },
  {
    name: "Carla Mendes",
    email: "carla.tecnico@email.com",
    password: "123456",
    slots: WORK_DAYS.flatMap((weekDay) => [
      { weekDay, startTime: "08:00", endTime: "12:00" },
      { weekDay, startTime: "14:00", endTime: "18:00" },
    ]),
  },
];

const SERVICES = [
  { name: "Instalação de software", price: 180, active: true },
  { name: "Manutenção de hardware", price: 120, active: true },
  { name: "Suporte de rede", price: 150, active: true },
  { name: "Recuperação de dados", price: 250, active: true },
  { name: "Configuração de e-mail", price: 80, active: true },
];

async function ensureDefaultAvailability() {
  const defaultsCount = await prisma.defaultAvailability.count();
  if (defaultsCount > 0) {
    return;
  }

  await prisma.defaultAvailability.createMany({ data: DEFAULT_SLOTS });
  console.log("Horários padrão criados: Seg–Sex 08:00–12:00 e 14:00–18:00");
}

async function upsertTechnician({ name, email, password, slots }) {
  const passwordHash = await bcrypt.hash(password, 10);

  const technician = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash,
      role: "TECNICO",
    },
    create: {
      name,
      email,
      passwordHash,
      role: "TECNICO",
    },
  });

  await prisma.technicianAvailability.deleteMany({
    where: { userId: technician.id },
  });

  await prisma.technicianAvailability.createMany({
    data: slots.map((slot) => ({
      userId: technician.id,
      weekDay: slot.weekDay,
      startTime: slot.startTime,
      endTime: slot.endTime,
    })),
  });

  return technician;
}

async function ensureService({ name, price, active }) {
  const existing = await prisma.service.findFirst({ where: { name } });

  if (existing) {
    return prisma.service.update({
      where: { id: existing.id },
      data: { price, active },
    });
  }

  return prisma.service.create({
    data: { name, price, active },
  });
}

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

  await ensureDefaultAvailability();

  for (const technician of TECHNICIANS) {
    const created = await upsertTechnician(technician);
    console.log(
      `Técnico pronto: ${created.email} — ${technician.slots.length} faixas de horário`
    );
  }

  for (const service of SERVICES) {
    const created = await ensureService(service);
    console.log(
      `Serviço pronto: ${created.name} — R$ ${Number(created.price).toFixed(2)}`
    );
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
