/*
  Warnings:

  - The primary key for the `unit_population` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - Changed the type of `d9Code` on the `unit_population` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- AlterTable
ALTER TABLE "unit_population" DROP CONSTRAINT "unit_population_pkey",
DROP COLUMN "d9Code",
ADD COLUMN     "d9Code" INTEGER NOT NULL,
ADD CONSTRAINT "unit_population_pkey" PRIMARY KEY ("d8Code", "d9Code");
