-- CreateEnum
CREATE TYPE "LeadKind" AS ENUM ('FORM', 'CALL', 'WHATSAPP', 'DIRECTIONS');

-- AlterTable
ALTER TABLE "Garage" ADD COLUMN     "publicEmail" TEXT,
ADD COLUMN     "siteEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "whatsapp" TEXT;

-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "onSite" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "onSiteSince" TIMESTAMP(3),
ADD COLUMN     "siteViews" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "soldAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "garageId" TEXT NOT NULL,
    "vehicleId" TEXT,
    "kind" "LeadKind" NOT NULL,
    "name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "message" TEXT,
    "handledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Lead_garageId_createdAt_idx" ON "Lead"("garageId", "createdAt");

-- CreateIndex
CREATE INDEX "Lead_vehicleId_kind_idx" ON "Lead"("vehicleId", "kind");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_garageId_fkey" FOREIGN KEY ("garageId") REFERENCES "Garage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE SET NULL ON UPDATE CASCADE;
