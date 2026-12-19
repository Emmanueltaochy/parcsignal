-- CreateEnum
CREATE TYPE "SpinKind" AS ENUM ('EXTERIOR', 'INTERIOR');

-- CreateTable
CREATE TABLE "Spin" (
    "id" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "kind" "SpinKind" NOT NULL,
    "frameCount" INTEGER NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Spin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Spin_vehicleId_kind_key" ON "Spin"("vehicleId", "kind");

-- AddForeignKey
ALTER TABLE "Spin" ADD CONSTRAINT "Spin_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

