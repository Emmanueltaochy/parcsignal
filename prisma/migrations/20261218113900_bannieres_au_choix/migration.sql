-- AlterTable
ALTER TABLE "Brand" ADD COLUMN     "bannerStyle" TEXT NOT NULL DEFAULT 'signature';

-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "bannerOnSite" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "bannerOnSocial" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "bannerStyle" TEXT;
