import { jest } from "@jest/globals";

export function createPrismaMock() {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    service: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    ticket: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    ticketAdditionalService: {
      create: jest.fn(),
    },
    technicianAvailability: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    defaultAvailability: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
      createMany: jest.fn(),
      count: jest.fn(),
    },
  };

  prisma.$transaction = jest.fn(async (arg) => {
    if (typeof arg === "function") {
      return arg(prisma);
    }
    return Promise.all(arg);
  });

  return prisma;
}

export async function loadAppWithPrismaMock() {
  jest.resetModules();

  const prisma = createPrismaMock();

  await jest.unstable_mockModule("../../src/lib/prisma.js", () => ({
    default: prisma,
  }));

  const { default: app } = await import("../../src/app.js");
  const { signToken } = await import("../../src/lib/jwt.js");

  return { app, prisma, signToken };
}

export function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}
