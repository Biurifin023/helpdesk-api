import prisma from "./prisma.js";

export const availabilitySelect = {
  id: true,
  weekDay: true,
  startTime: true,
  endTime: true,
  createdAt: true,
  updatedAt: true,
};

const weekDayOrder = {
  SEG: 1,
  TER: 2,
  QUA: 3,
  QUI: 4,
  SEX: 5,
  SAB: 6,
  DOM: 7,
};

export function sortAvailability(slots) {
  return [...slots].sort((a, b) => {
    const dayDiff = weekDayOrder[a.weekDay] - weekDayOrder[b.weekDay];
    if (dayDiff !== 0) return dayDiff;
    return a.startTime.localeCompare(b.startTime);
  });
}

export async function getDefaultAvailabilitySlots(tx = prisma) {
  return tx.defaultAvailability.findMany({
    select: {
      weekDay: true,
      startTime: true,
      endTime: true,
    },
  });
}

export async function applyDefaultsToTechnician(userId, tx = prisma) {
  const defaults = await getDefaultAvailabilitySlots(tx);

  await tx.technicianAvailability.deleteMany({ where: { userId } });

  if (defaults.length === 0) {
    return [];
  }

  await tx.technicianAvailability.createMany({
    data: defaults.map((slot) => ({
      userId,
      weekDay: slot.weekDay,
      startTime: slot.startTime,
      endTime: slot.endTime,
    })),
  });

  const slots = await tx.technicianAvailability.findMany({
    where: { userId },
    select: availabilitySelect,
  });

  return sortAvailability(slots);
}
