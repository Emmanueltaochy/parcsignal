-- CreateTable
CREATE TABLE "Boost" (
    "id" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "dailyBudgetCents" INTEGER NOT NULL,
    "days" INTEGER NOT NULL,
    "radiusKm" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "externalId" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Boost_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Boost" ADD CONSTRAINT "Boost_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "Publication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
