-- Orçamento do mês: linhas com valor separado para gastos sem vencimento
-- fixo, e o gasto lançado a partir delas. Mais quatro categorias.

-- AlterEnum


ALTER TYPE "TransactionCategory" ADD VALUE 'TRANSPORTE';
ALTER TYPE "TransactionCategory" ADD VALUE 'IMPOSTO';
ALTER TYPE "TransactionCategory" ADD VALUE 'PRESENTES';
ALTER TYPE "TransactionCategory" ADD VALUE 'PAGAMENTO_DIVIDA';

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "budgetItemId" TEXT;

-- CreateTable
CREATE TABLE "BudgetItem" (
    "id" TEXT NOT NULL,
    "month" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "planned" DOUBLE PRECISION NOT NULL,
    "category" "TransactionCategory" NOT NULL DEFAULT 'OUTRO',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "businessId" TEXT,

    CONSTRAINT "BudgetItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BudgetItem_year_month_idx" ON "BudgetItem"("year", "month");

-- CreateIndex
CREATE INDEX "BudgetItem_businessId_idx" ON "BudgetItem"("businessId");

-- CreateIndex
CREATE INDEX "Transaction_budgetItemId_idx" ON "Transaction"("budgetItemId");

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_budgetItemId_fkey" FOREIGN KEY ("budgetItemId") REFERENCES "BudgetItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetItem" ADD CONSTRAINT "BudgetItem_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE SET NULL ON UPDATE CASCADE;

