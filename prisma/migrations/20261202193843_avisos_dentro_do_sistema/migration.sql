-- CreateEnum
CREATE TYPE "TipoDeAviso" AS ENUM ('doacao_nova', 'aceite_liberado');

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "avisos_por_email" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "avisos" (
    "id" SERIAL NOT NULL,
    "conta_id" INTEGER NOT NULL,
    "tipo" "TipoDeAviso" NOT NULL,
    "texto" TEXT NOT NULL,
    "doacao_id" INTEGER,
    "criado_em" TIMESTAMP(3) NOT NULL,
    "lido_em" TIMESTAMP(3),

    CONSTRAINT "avisos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "avisos_conta_id_lido_em_idx" ON "avisos"("conta_id", "lido_em");

-- AddForeignKey
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_conta_id_fkey" FOREIGN KEY ("conta_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "avisos" ADD CONSTRAINT "avisos_doacao_id_fkey" FOREIGN KEY ("doacao_id") REFERENCES "doacoes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
