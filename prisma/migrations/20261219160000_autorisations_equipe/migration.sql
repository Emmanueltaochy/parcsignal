-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[];


-- Les vendeurs déjà invités gardent tout ce qu'ils avaient (le gérant peut ensuite retirer).
UPDATE "Membership" SET "permissions" = ARRAY['scan', 'stock', 'publish', 'status', 'leads', 'stats'] WHERE "role" = 'SELLER';
