-- CreateTable
CREATE TABLE "limites_de_tentativa" (
    "chave" TEXT NOT NULL,
    "falhas" INTEGER NOT NULL,
    "janela_desde" TIMESTAMP(3) NOT NULL,
    "bloqueada_ate" TIMESTAMP(3),

    CONSTRAINT "limites_de_tentativa_pkey" PRIMARY KEY ("chave")
);
