-- CreateTable
CREATE TABLE "TicketAdditionalService" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TicketAdditionalService_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TicketAdditionalService_ticketId_idx" ON "TicketAdditionalService"("ticketId");

-- CreateIndex
CREATE INDEX "TicketAdditionalService_serviceId_idx" ON "TicketAdditionalService"("serviceId");

-- AddForeignKey
ALTER TABLE "TicketAdditionalService" ADD CONSTRAINT "TicketAdditionalService_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TicketAdditionalService" ADD CONSTRAINT "TicketAdditionalService_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
