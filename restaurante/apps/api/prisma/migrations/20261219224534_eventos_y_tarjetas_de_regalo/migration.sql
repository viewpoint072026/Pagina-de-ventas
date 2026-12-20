-- AlterTable
ALTER TABLE "EventRegistration" ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "holdUntil" TIMESTAMP(3),
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "providerTransactionId" TEXT;

-- AlterTable
ALTER TABLE "GiftCard" ADD COLUMN     "deliveredAt" TIMESTAMP(3),
ADD COLUMN     "issuedByAdmin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "locale" TEXT NOT NULL DEFAULT 'es',
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "providerTransactionId" TEXT,
ADD COLUMN     "sendAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "PrivateEventRequest" ADD COLUMN     "locale" TEXT NOT NULL DEFAULT 'es',
ADD COLUMN     "notes" TEXT;

-- CreateTable
CREATE TABLE "GiftCardTransaction" (
    "id" UUID NOT NULL,
    "giftCardId" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "balance" INTEGER NOT NULL,
    "note" TEXT,
    "actorId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GiftCardTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GiftCardTransaction_giftCardId_createdAt_idx" ON "GiftCardTransaction"("giftCardId", "createdAt");

-- CreateIndex
CREATE INDEX "GiftCard_status_createdAt_idx" ON "GiftCard"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PrivateEventRequest_status_createdAt_idx" ON "PrivateEventRequest"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "PrivateEventRequest" ADD CONSTRAINT "PrivateEventRequest_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftCardTransaction" ADD CONSTRAINT "GiftCardTransaction_giftCardId_fkey" FOREIGN KEY ("giftCardId") REFERENCES "GiftCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
