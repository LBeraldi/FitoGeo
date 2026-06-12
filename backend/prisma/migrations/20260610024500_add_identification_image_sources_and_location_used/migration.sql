ALTER TABLE "identifications" ADD COLUMN     "imageSources" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "locationUsed" BOOLEAN NOT NULL DEFAULT false;
