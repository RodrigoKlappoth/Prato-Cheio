-- CreateTable
CREATE TABLE "revisoes_de_localidade" (
    "id" SERIAL NOT NULL,
    "conta_id" INTEGER NOT NULL,
    "revisada_por_id" INTEGER,
    "revisada_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "revisoes_de_localidade_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "revisoes_de_localidade_conta_id_idx" ON "revisoes_de_localidade"("conta_id");

-- AddForeignKey
ALTER TABLE "revisoes_de_localidade" ADD CONSTRAINT "revisoes_de_localidade_conta_id_fkey" FOREIGN KEY ("conta_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "revisoes_de_localidade" ADD CONSTRAINT "revisoes_de_localidade_revisada_por_id_fkey" FOREIGN KEY ("revisada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
