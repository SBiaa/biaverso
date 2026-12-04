import { prisma } from "@/lib/prisma";
import type { TransactionCategory } from "@/app/generated/prisma/enums";
import {
  addInvoiceMonths,
  billAmountForMonth,
  compareInvoiceMonths,
  splitInstallments,
  unpaidStatus,
  utcDate,
} from "@/lib/finance-calc";
import { formatMonthYearBR, getMonthRange, todayUtc } from "@/lib/utils";

// Só existe um cartão — a configuração fica sempre nesta linha.
export const CREDIT_CARD_ID = "single";

// ---------------------------------------------------------------- contas fixas

export async function ensureFixedBillLogsForMonth(month: number, year: number) {
  const activeBills = await prisma.fixedBill.findMany({
    where: { active: true },
    select: { id: true, dueDay: true },
  });

  const existingLogs = await prisma.fixedBillLog.findMany({
    where: { month, year, fixedBillId: { in: activeBills.map((b) => b.id) } },
    select: { fixedBillId: true },
  });
  const existingIds = new Set(existingLogs.map((l) => l.fixedBillId));

  const missing = activeBills.filter((b) => !existingIds.has(b.id));

  if (missing.length > 0) {
    // `skipDuplicates`: abrir o mesmo mês em duas abas (ou o prefetch do Next
    // junto com o clique) faz os dois lados lerem a mesma lista de faltantes e
    // tentarem criar os mesmos logs. Sem isso o segundo estoura o único
    // (fixedBillId, month, year) — e como isto roda dentro de server
    // components, o P2002 não passa por `route()`: a tela cai no error boundary.
    await prisma.fixedBillLog.createMany({
      data: missing.map((b) => ({
        fixedBillId: b.id,
        month,
        year,
        dueDate: utcDate(year, month, b.dueDay),
      })),
      skipDuplicates: true,
    });
  }

  await syncOverdueFixedBillLogs(month, year);
}

/** Marca como ATRASADO o que passou do vencimento e ainda não foi pago. */
export async function syncOverdueFixedBillLogs(month: number, year: number) {
  const today = todayUtc();

  await prisma.fixedBillLog.updateMany({
    where: { month, year, status: "PENDENTE", dueDate: { lt: today } },
    data: { status: "ATRASADO" },
  });
  await prisma.fixedBillLog.updateMany({
    where: { month, year, status: "ATRASADO", dueDate: { gte: today } },
    data: { status: "PENDENTE" },
  });
}

/**
 * Reaplica o dia de vencimento da conta nos logs do mês atual em diante.
 * Os meses passados ficam com a data que valia na época.
 */
export async function resyncFixedBillDueDates(
  fixedBillId: string,
  dueDay: number,
) {
  const today = todayUtc();
  const currentMonth = today.getUTCMonth() + 1;
  const currentYear = today.getUTCFullYear();

  const logs = await prisma.fixedBillLog.findMany({
    where: {
      fixedBillId,
      OR: [
        { year: { gt: currentYear } },
        { year: currentYear, month: { gte: currentMonth } },
      ],
    },
    select: { id: true, month: true, year: true, status: true },
  });

  await prisma.$transaction(
    logs.map((log) => {
      const dueDate = utcDate(log.year, log.month, dueDay);
      return prisma.fixedBillLog.update({
        where: { id: log.id },
        data: {
          dueDate,
          status: log.status === "PAGO" ? log.status : unpaidStatus(dueDate),
        },
      });
    }),
  );
}

// --------------------------------------------------------------------- cartão

export function getCreditCard() {
  return prisma.creditCard.findUnique({ where: { id: CREDIT_CARD_ID } });
}

/**
 * Cria a compra parcelada e uma parcela por fatura, a partir da fatura
 * escolhida. Cada parcela já nasce sabendo que é a "n de total", que é o que
 * permite a projeção somar os meses futuros sem interpretar o rótulo.
 */
export async function createInstallmentPurchase(data: {
  description: string;
  totalAmount: number;
  installments: number;
  firstInvoiceMonth: number;
  firstInvoiceYear: number;
  purchaseDate: Date;
  category: TransactionCategory;
  businessId?: string | null;
  notes?: string | null;
}) {
  const amounts = splitInstallments(data.totalAmount, data.installments);
  const shared = {
    description: data.description,
    purchaseDate: data.purchaseDate,
    category: data.category,
    businessId: data.businessId ?? null,
    notes: data.notes ?? null,
  };

  return prisma.$transaction(async (tx) => {
    // A compra vem primeiro porque o grupo das parcelas é o id dela — um
    // `create` aninhado não conseguiria enxergar esse id.
    const purchase = await tx.creditCardPurchase.create({
      data: {
        ...shared,
        totalAmount: data.totalAmount,
        installments: data.installments,
      },
    });

    await tx.creditCardEntry.createMany({
      data: amounts.map((amount, index) => {
        const invoice = addInvoiceMonths(
          data.firstInvoiceMonth,
          data.firstInvoiceYear,
          index,
        );
        return {
          ...shared,
          amount,
          invoiceMonth: invoice.month,
          invoiceYear: invoice.year,
          installment: `${index + 1}/${data.installments}`,
          installmentGroupId: purchase.id,
          installmentNumber: index + 1,
          installmentTotal: data.installments,
          purchaseId: purchase.id,
        };
      }),
    });

    return tx.creditCardPurchase.findUniqueOrThrow({
      where: { id: purchase.id },
      include: { entries: { orderBy: { installmentNumber: "asc" } } },
    });
  });
}

/**
 * Item da fatura já unificado: compra avulsa/parcela e assinatura no cartão
 * moram na mesma lista, e o `kind` diz de onde cada linha veio.
 */
export type InvoiceItem = {
  kind: "AVULSO" | "ASSINATURA";
  /** Id do CreditCardEntry ou do FixedBillLog, conforme o `kind`. */
  id: string;
  description: string;
  amount: number;
  /** Data que ordena a lista: compra do avulso, vencimento da assinatura. */
  date: string;
  category: string | null;
  installment: string | null;
  business: { id: string; name: string; color: string } | null;
  notes: string | null;
  /** Só em AVULSO: se veio de compra parcelada, o id da compra. */
  purchaseId: string | null;
  /** Daqui para baixo, só em ASSINATURA. */
  fixedBillId: string | null;
  fixedBillType: string | null;
  dueDay: number | null;
  defaultAmount: number | null;
  amountOverride: number | null;
  status: string | null;
};

export type Invoice = {
  month: number;
  year: number;
  items: InvoiceItem[];
  /** Só compras avulsas e parcelas. */
  entriesTotal: number;
  /** Só assinaturas cobradas no cartão. */
  subscriptionsTotal: number;
  total: number;
  status: "ABERTA" | "PAGA";
  paidAt: string | null;
  /** O quanto saiu de fato — pode diferir do total (pagamento parcial). */
  paidAmount: number | null;
  /** Id da transação de saída lançada junto com o pagamento, se houve. */
  paymentTransactionId: string | null;
};

/**
 * Fatura do mês somando as duas origens: os lançamentos avulsos e as contas
 * fixas marcadas como pagas no cartão. Assinatura no cartão não tem (nem deve
 * ter) lançamento manual — ela entra por aqui.
 */
export async function getInvoice(month: number, year: number): Promise<Invoice> {
  // Abrir a fatura de um mês materializa os logs daquele mês, então uma conta
  // cadastrada depois passa a valer para os meses já visitados também.
  await ensureFixedBillLogsForMonth(month, year);

  const [entries, subscriptionLogs, record] = await Promise.all([
    prisma.creditCardEntry.findMany({
      where: { invoiceMonth: month, invoiceYear: year },
      include: { business: true },
    }),
    prisma.fixedBillLog.findMany({
      where: {
        month,
        year,
        fixedBill: { paymentMethod: "CARTAO_CREDITO", active: true },
      },
      include: { fixedBill: true },
    }),
    // Fatura sem linha nenhuma nunca foi paga — não vale criar a linha só para
    // gravar "aberta".
    prisma.creditCardInvoice.findUnique({ where: { month_year: { month, year } } }),
  ]);

  const paid = record?.status === "PAGA";

  const entryItems: InvoiceItem[] = entries.map((entry) => ({
    kind: "AVULSO",
    id: entry.id,
    description: entry.description,
    amount: entry.amount,
    date: entry.purchaseDate.toISOString(),
    category: entry.category,
    installment: entry.installment,
    business: entry.business
      ? {
          id: entry.business.id,
          name: entry.business.name,
          color: entry.business.color,
        }
      : null,
    notes: entry.notes,
    purchaseId: entry.purchaseId,
    fixedBillId: null,
    fixedBillType: null,
    dueDay: null,
    defaultAmount: null,
    amountOverride: null,
    status: null,
  }));

  const subscriptionItems: InvoiceItem[] = subscriptionLogs.map((log) => ({
    kind: "ASSINATURA",
    id: log.id,
    description: log.fixedBill.name,
    amount: billAmountForMonth(log.amountOverride, log.fixedBill.amount),
    date: log.dueDate.toISOString(),
    category: null,
    installment: null,
    business: null,
    notes: log.fixedBill.notes,
    purchaseId: null,
    fixedBillId: log.fixedBillId,
    fixedBillType: log.fixedBill.type,
    dueDay: log.fixedBill.dueDay,
    defaultAmount: log.fixedBill.amount,
    amountOverride: log.amountOverride,
    // Assinatura no cartão não é paga sozinha: quem manda é a fatura, e só ela.
    // O status do próprio log é ignorado de propósito — contas que já foram
    // marcadas na mão antes de virarem "cartão" ficariam pagas para sempre.
    status: paid ? "PAGO" : unpaidStatus(log.dueDate),
  }));

  const items = [...entryItems, ...subscriptionItems].sort(
    (a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description),
  );

  const sum = (list: InvoiceItem[]) => list.reduce((acc, i) => acc + i.amount, 0);
  const entriesTotal = sum(entryItems);
  const subscriptionsTotal = sum(subscriptionItems);

  return {
    month,
    year,
    items,
    entriesTotal,
    subscriptionsTotal,
    total: entriesTotal + subscriptionsTotal,
    status: paid ? "PAGA" : "ABERTA",
    paidAt: record?.paidAt?.toISOString() ?? null,
    paidAmount: record?.paidAmount ?? null,
    paymentTransactionId: record?.paymentTransactionId ?? null,
  };
}

/**
 * Marca a fatura do mês como paga. `paymentTransaction` lança junto a saída no
 * caixa — ela fica ligada à fatura para o "desmarcar" conseguir desfazer.
 *
 * A saída não entra nos totais do mês (quem conta é a fatura, não a
 * transferência para o banco); ela existe para o extrato de transações bater
 * com o que saiu da conta de verdade.
 */
export async function payInvoice(
  month: number,
  year: number,
  options: { paidAmount: number; paidAt: Date; createTransaction: boolean },
) {
  return prisma.$transaction(async (tx) => {
    const payment = options.createTransaction
      ? await tx.transaction.create({
          data: {
            name: `Fatura do cartão — ${formatMonthYearBR(month, year)}`,
            type: "SAIDA",
            amount: options.paidAmount,
            date: options.paidAt,
            category: "CARTAO_CREDITO",
          },
        })
      : null;

    const data = {
      status: "PAGA" as const,
      paidAt: options.paidAt,
      paidAmount: options.paidAmount,
      paymentTransactionId: payment?.id ?? null,
    };

    return tx.creditCardInvoice.upsert({
      where: { month_year: { month, year } },
      create: { month, year, ...data },
      update: data,
    });
  });
}

/** Desfaz o pagamento — inclusive a transação lançada junto, se houve. */
export async function reopenInvoice(month: number, year: number) {
  const record = await prisma.creditCardInvoice.findUnique({
    where: { month_year: { month, year } },
  });
  if (!record) return null;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.creditCardInvoice.update({
      where: { id: record.id },
      data: {
        status: "ABERTA",
        paidAt: null,
        paidAmount: null,
        paymentTransactionId: null,
      },
    });

    if (record.paymentTransactionId) {
      await tx.transaction.delete({ where: { id: record.paymentTransactionId } });
    }

    return updated;
  });
}

// --------------------------------------------------------------- planejamento

export type PlanTransaction = {
  id: string;
  name: string;
  amount: number;
  date: string;
  category: string;
  business: { id: string; name: string; color: string } | null;
  /** Em ENTRADA: já caiu na conta. Previsão não recebida não entra no saldo. */
  received: boolean;
};

export type PlanFixedBill = {
  logId: string;
  fixedBillId: string;
  name: string;
  amount: number;
  defaultAmount: number;
  amountOverride: number | null;
  dueDay: number;
  dueDate: string;
  type: string;
  paymentMethod: string;
  status: string;
};

export type PlanBudgetSpend = {
  id: string;
  name: string;
  amount: number;
  date: string;
};

export type PlanBudgetItem = {
  id: string;
  name: string;
  planned: number;
  category: string;
  notes: string | null;
  business: { id: string; name: string; color: string } | null;
  spends: PlanBudgetSpend[];
  spent: number;
  /** O que ainda está separado: planejado menos gasto, nunca negativo. */
  remaining: number;
};

export type MonthPlan = {
  month: number;
  year: number;
  /** Mês ainda por vir: os números são previsão, não o que já aconteceu. */
  isFuture: boolean;
  isCurrent: boolean;
  incomes: PlanTransaction[];
  /** Entradas que já caíram na conta — é o que entra no saldo. */
  incomeReceivedTotal: number;
  /** Entradas previstas que ainda não caíram. Fora do saldo, de propósito. */
  incomePendingTotal: number;
  /** As duas somadas, para quando interessa o quanto o mês vale no total. */
  incomeTotal: number;
  expenses: PlanTransaction[];
  expenseTransactionsTotal: number;
  fixedBills: PlanFixedBill[];
  fixedBillsTotal: number;
  invoice: Invoice;
  /** Orçamento do mês: dinheiro separado para gastos sem vencimento fixo. */
  budget: PlanBudgetItem[];
  budgetPlannedTotal: number;
  budgetSpentTotal: number;
  /** Separado e ainda não gasto — já tem destino, então não é sobra. */
  budgetRemainingTotal: number;
  expenseTotal: number;
  balance: number;
  /** O que sobra no fim do mês se o previsto cair e o orçamento for cumprido. */
  projectedLeftover: number;
  /** A mesma sobra contando só o dinheiro que já caiu. */
  projectedLeftoverReceivedOnly: number;
};

/**
 * Fecha o mês em previsão: o que já está lançado mais o que se repete todo mês.
 *
 * Duas coisas seriam contadas duas vezes se somadas cruas, e por isso ficam de
 * fora do total (mas continuam visíveis na tela):
 * - assinatura no cartão aparece na lista de contas fixas E na fatura — do
 *   cartão só entra o que é compra avulsa/parcela;
 * - transação de categoria "Cartão de crédito" é o pagamento da fatura, que já
 *   entra inteira pela projeção do cartão.
 */
export async function getMonthPlan(
  month: number,
  year: number,
): Promise<MonthPlan> {
  const { start, end } = getMonthRange(new Date(Date.UTC(year, month - 1, 1)));
  const today = todayUtc();
  const diff = compareInvoiceMonths(
    { month, year },
    { month: today.getUTCMonth() + 1, year: today.getUTCFullYear() },
  );

  // Antes das outras leituras, e não junto: getInvoice é quem cria os
  // FixedBillLog do mês. Em paralelo, a busca dos logs logo abaixo rodava antes
  // de eles existirem e o mês aberto pela primeira vez vinha sem contas fixas.
  const invoice = await getInvoice(month, year);

  const [transactions, logs, budgetItems] = await Promise.all([
    prisma.transaction.findMany({
      where: { date: { gte: start, lt: end } },
      include: { business: true },
      orderBy: { date: "asc" },
    }),
    prisma.fixedBillLog.findMany({
      where: { month, year, fixedBill: { active: true } },
      include: { fixedBill: true },
      orderBy: { dueDate: "asc" },
    }),
    prisma.budgetItem.findMany({
      where: { month, year },
      include: {
        business: true,
        transactions: { where: { type: "SAIDA" }, orderBy: { date: "asc" } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const toPlanTransaction = (t: (typeof transactions)[number]): PlanTransaction => ({
    id: t.id,
    name: t.name,
    amount: t.amount,
    date: t.date.toISOString(),
    category: t.category,
    business: t.business
      ? { id: t.business.id, name: t.business.name, color: t.business.color }
      : null,
    received: t.received,
  });

  const incomes = transactions
    .filter((t) => t.type === "ENTRADA")
    .map(toPlanTransaction);
  // Gasto lançado numa linha do orçamento conta dentro dela, não aqui.
  const expenses = transactions
    .filter(
      (t) =>
        t.type === "SAIDA" &&
        t.category !== "CARTAO_CREDITO" &&
        t.budgetItemId === null,
    )
    .map(toPlanTransaction);

  const budget: PlanBudgetItem[] = budgetItems.map((item) => {
    const spent = item.transactions.reduce((acc, t) => acc + t.amount, 0);
    return {
      id: item.id,
      name: item.name,
      planned: item.planned,
      category: item.category,
      notes: item.notes,
      business: item.business
        ? { id: item.business.id, name: item.business.name, color: item.business.color }
        : null,
      spends: item.transactions.map((t) => ({
        id: t.id,
        name: t.name,
        amount: t.amount,
        date: t.date.toISOString(),
      })),
      spent,
      remaining: Math.max(item.planned - spent, 0),
    };
  });

  const fixedBills: PlanFixedBill[] = logs.map((log) => ({
    logId: log.id,
    fixedBillId: log.fixedBillId,
    name: log.fixedBill.name,
    amount: billAmountForMonth(log.amountOverride, log.fixedBill.amount),
    defaultAmount: log.fixedBill.amount,
    amountOverride: log.amountOverride,
    dueDay: log.fixedBill.dueDay,
    dueDate: log.dueDate.toISOString(),
    type: log.fixedBill.type,
    paymentMethod: log.fixedBill.paymentMethod,
    // Assinatura no cartão segue a fatura; o resto tem status próprio.
    status:
      log.fixedBill.paymentMethod === "CARTAO_CREDITO"
        ? invoice.status === "PAGA"
          ? "PAGO"
          : unpaidStatus(log.dueDate)
        : log.status,
  }));

  const total = (list: { amount: number }[]) =>
    list.reduce((acc, i) => acc + i.amount, 0);

  // Previsão que ainda não caiu fica fora do saldo: o mês só "tem" o dinheiro
  // depois que ele entra na conta de verdade.
  const incomeReceivedTotal = total(incomes.filter((i) => i.received));
  const incomePendingTotal = total(incomes.filter((i) => !i.received));
  const expenseTransactionsTotal = total(expenses);
  const fixedBillsTotal = total(fixedBills);
  // Do cartão entra só `entriesTotal`: as assinaturas já vieram em fixedBills.
  const budgetPlannedTotal = budget.reduce((acc, i) => acc + i.planned, 0);
  const budgetSpentTotal = budget.reduce((acc, i) => acc + i.spent, 0);
  const budgetRemainingTotal = budget.reduce((acc, i) => acc + i.remaining, 0);
  const expenseTotal =
    fixedBillsTotal +
    expenseTransactionsTotal +
    invoice.entriesTotal +
    budgetSpentTotal;
  const incomeTotal = incomeReceivedTotal + incomePendingTotal;

  return {
    month,
    year,
    isFuture: diff > 0,
    isCurrent: diff === 0,
    incomes,
    incomeReceivedTotal,
    incomePendingTotal,
    incomeTotal,
    expenses,
    expenseTransactionsTotal,
    fixedBills,
    fixedBillsTotal,
    invoice,
    budget,
    budgetPlannedTotal,
    budgetSpentTotal,
    budgetRemainingTotal,
    expenseTotal,
    balance: incomeReceivedTotal - expenseTotal,
    projectedLeftover: incomeTotal - expenseTotal - budgetRemainingTotal,
    projectedLeftoverReceivedOnly:
      incomeReceivedTotal - expenseTotal - budgetRemainingTotal,
  };
}
