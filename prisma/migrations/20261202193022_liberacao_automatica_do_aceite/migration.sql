-- CreateEnum
CREATE TYPE "TipoDeEventoDaDoacao" AS ENUM ('aceite_liberado');

-- CreateTable
CREATE TABLE "eventos_de_doacao" (
    "id" SERIAL NOT NULL,
    "doacao_id" INTEGER NOT NULL,
    "tipo" "TipoDeEventoDaDoacao" NOT NULL,
    "ong_id" INTEGER,
    "aceita_em" TIMESTAMP(3),
    "ocorrido_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "eventos_de_doacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "eventos_de_doacao_doacao_id_idx" ON "eventos_de_doacao"("doacao_id");

-- CreateIndex
CREATE INDEX "eventos_de_doacao_ong_id_idx" ON "eventos_de_doacao"("ong_id");

-- CreateIndex
CREATE INDEX "doacoes_status_aceita_em_idx" ON "doacoes"("status", "aceita_em");

-- AddForeignKey
ALTER TABLE "eventos_de_doacao" ADD CONSTRAINT "eventos_de_doacao_doacao_id_fkey" FOREIGN KEY ("doacao_id") REFERENCES "doacoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos_de_doacao" ADD CONSTRAINT "eventos_de_doacao_ong_id_fkey" FOREIGN KEY ("ong_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
