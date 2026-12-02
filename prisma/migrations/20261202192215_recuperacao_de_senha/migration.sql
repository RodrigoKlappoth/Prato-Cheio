-- CreateTable
CREATE TABLE "recuperacoes_de_senha" (
    "id" SERIAL NOT NULL,
    "conta_id" INTEGER NOT NULL,
    "token_hash" TEXT NOT NULL,
    "criada_em" TIMESTAMP(3) NOT NULL,
    "expira_em" TIMESTAMP(3) NOT NULL,
    "usada_em" TIMESTAMP(3),

    CONSTRAINT "recuperacoes_de_senha_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "recuperacoes_de_senha_token_hash_key" ON "recuperacoes_de_senha"("token_hash");

-- CreateIndex
CREATE INDEX "recuperacoes_de_senha_conta_id_idx" ON "recuperacoes_de_senha"("conta_id");

-- AddForeignKey
ALTER TABLE "recuperacoes_de_senha" ADD CONSTRAINT "recuperacoes_de_senha_conta_id_fkey" FOREIGN KEY ("conta_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
