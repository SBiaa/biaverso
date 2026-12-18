import { z } from "zod";
import * as E from "@/app/generated/prisma/enums";

/**
 * Schemas de entrada das rotas de API. Os enums vêm do client gerado pelo
 * Prisma, então mudar o schema.prisma propaga a validação automaticamente.
 *
 * Convenção dos PATCH: campo ausente = "não mexe" (`undefined`), campo com
 * `null` explícito = "limpa". Antes vários PATCH tratavam ausente como null e
 * apagavam dados que a tela nem tinha enviado.
 */

// -------------------------------------------------------------- primitivos
const id = z.string().min(1);
const optionalId = z.string().min(1).nullish();
/** "YYYY-MM-DD" ou ISO — sempre vira meia-noite UTC. */
const dateOnly = z.coerce.date();
const text = z.string().trim().min(1, "não pode ficar vazio");
const optionalText = z.string().trim().nullish().transform((v) => v || null);
/**
 * Para PATCH: campo ausente continua ausente ("não mexe"). `optionalText` sozinho
 * transforma o ausente em `null` e apagaria o texto de quem só mudou outro campo.
 */
const optionalTextPatch = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v === undefined ? undefined : v || null));
/** Tempo estimado de uma tarefa, em minutos inteiros (até uma semana). */
const estimateMinutes = z.number().int().min(1).max(10080).nullish();
const money = z.coerce.number().finite().nonnegative();
const dayOfMonth = z.coerce.number().int().min(1).max(31);
const monthNumber = z.coerce.number().int().min(1).max(12);
const yearNumber = z.coerce.number().int().min(1970).max(2999);

/** Aceita "" como "sem filtro" — os selects mandam string vazia. */
const filter = <T extends z.ZodType>(inner: T) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), inner.optional());

// ------------------------------------------------------------------- dia
export const dayPatchSchema = z.object({
  mood: optionalText,
  energy: z.enum(E.Energy).nullish(),
  notes: z.string().nullish(),
  type: z.enum(E.DayType).optional(),
  /** Ela confirma que preencheu o dia (true) ou desfaz (false). */
  reviewed: z.boolean().optional(),
});

export const habitCreateSchema = z.object({ name: text });
export const habitPatchSchema = z.object({
  name: text.optional(),
  active: z.boolean().optional(),
});
export const habitLogPatchSchema = z.object({ done: z.boolean() });

export const waterLogSchema = z.object({
  dayId: id,
  count: z.coerce.number().int().min(0).max(30),
});

export const dayFocusSchema = z.object({
  dayId: id,
  kind: z.enum(["task", "production", "collection", "prospect", "post"]),
  taskId: id,
  focused: z.boolean(),
});

/** Ordem de execução das tarefas em andamento: a lista inteira, já na ordem nova. */
export const workTaskOrderSchema = z.object({
  items: z
    .array(
      z.object({
        kind: z.enum(["production", "collection", "prospect", "lesson", "study", "task", "post"]),
        taskId: id,
      }),
    )
    .min(1)
    .max(500),
});

export const taskCreateSchema = z.object({
  title: text,
  origin: z.enum(E.Origin).default("PESSOAL"),
  dayId: optionalId,
  dueDate: dateOnly.nullish(),
});
// Campo ausente = "não mexe". `dueDate` com data reancora a tarefa naquele dia
// (é o "trazer para hoje" do radar); com `null` explícito, tira o prazo.
export const taskPatchSchema = z.object({
  title: text.optional(),
  done: z.boolean().optional(),
  status: z.enum(E.TaskStatus).optional(),
  dueDate: dateOnly.nullish(),
  scheduledDate: dateOnly.nullish(),
});

// Uma subtarefa pende de UMA tarefa — do dia, de produção ou de coleção. O
// banco aceita os três campos nulos; aqui não.
export const subtaskCreateSchema = z
  .object({
    title: text,
    // Só as tarefas de produção agrupam os passos em etapas.
    stage: text.optional(),
    taskId: optionalId,
    productionTaskId: optionalId,
    collectionTaskId: optionalId,
    contentPostId: optionalId,
  })
  .refine(
    (v) =>
      [v.taskId, v.productionTaskId, v.collectionTaskId, v.contentPostId].filter(Boolean)
        .length === 1,
    { message: "informe a tarefa dona da subtarefa", path: ["taskId"] },
  );

export const subtaskPatchSchema = z.object({
  title: text.optional(),
  done: z.boolean().optional(),
  // `null` tira o passo da etapa.
  stage: text.nullish(),
});

export const routineCreateSchema = z.object({
  title: text,
  type: z.enum(["ROTINA_NORMAL", "ROTINA_FAXINA"]),
  order: z.coerce.number().int().min(0).optional(),
});
export const routinePatchSchema = z.object({
  title: text.optional(),
  order: z.coerce.number().int().min(0).optional(),
});

// -------------------------------------------------------------- cardápio
/** Um ingrediente da receita, pelo nome: o servidor acha (ou cria) na despensa. */
export const recipeItemSchema = z.object({
  name: text,
  quantity: optionalText,
  role: z.enum(E.IngredientRole).default("PRECISA"),
  /** Só vale quando o ingrediente é criado agora; um existente mantém o tipo. */
  kind: z.enum(E.IngredientKind).optional(),
});

export const recipeSchema = z.object({
  title: text,
  categories: z.array(z.enum(E.RecipeCategory)).min(1, "escolha pelo menos uma refeição"),
  description: optionalText,
  ingredientsText: optionalText,
  items: z.array(recipeItemSchema).default([]),
  steps: optionalText,
  prepTime: z.coerce.number().int().positive().nullish(),
});

export const ingredientCreateSchema = z.object({
  name: text,
  inStock: z.boolean().default(false),
  kind: z.enum(E.IngredientKind).default("OUTRO"),
  alwaysHave: z.boolean().default(false),
  notes: optionalText,
});
export const ingredientPatchSchema = z.object({
  name: text.optional(),
  inStock: z.boolean().optional(),
  kind: z.enum(E.IngredientKind).optional(),
  alwaysHave: z.boolean().optional(),
  notes: z.string().trim().nullable().optional(),
});

export const mealPlanSchema = z.object({
  weekStart: dateOnly,
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  mealType: z.enum(E.MealType),
  recipeId: optionalId,
  optionIngredientId: optionalId,
});

/** "Preencher a semana": vários horários gravados de uma vez. */
export const mealPlanBatchSchema = z.object({
  plans: z.array(mealPlanSchema).min(1).max(21),
});

export const mealLogCreateSchema = z.object({
  dayId: id,
  mealType: z.enum(E.MealType),
  eaten: z.boolean().default(true),
});
export const mealLogPatchSchema = z.object({ eaten: z.boolean() });

// ------------------------------------------------------------- avaliação
export const weekReviewPatchSchema = z.object({
  effectiveness: z.enum(E.Stars).nullish(),
  energy: z.enum(E.Energy).nullish(),
  biggestBlock: z.enum(E.Block).nullish(),
  executedPlan: z.enum(E.Execution).nullish(),
  foodHydration: z.enum(E.Quality).nullish(),
  houseUpToDate: z.boolean().optional(),
  notes: z.string().nullish(),
  nextWeekFocus: z.string().nullish(),
  visionAlignment: z.string().nullish(),
});

export const monthReviewPatchSchema = z.object({
  effectiveness: z.enum(E.Stars).nullish(),
  highlights: z.string().nullish(),
  improvements: z.string().nullish(),
  nextMonthGoal: z.string().nullish(),
});

export const quarterReviewPatchSchema = z.object({
  highlights: z.string().nullish(),
  improvements: z.string().nullish(),
  nextQuarterGoal: z.string().nullish(),
});

// ------------------------------------------------------------ financeiro
export const transactionSchema = z.object({
  name: text,
  type: z.enum(E.TransactionType),
  amount: money,
  date: dateOnly,
  category: z.enum(E.TransactionCategory),
  payMethod: z.enum(E.PayMethod).nullish(),
  businessId: optionalId,
  notes: optionalText,
  // Entrada prevista nasce `false` e só conta no saldo depois de marcada.
  received: z.boolean().default(true),
});

/** Linha do orçamento de um mês. */
export const budgetItemSchema = z.object({
  month: monthNumber,
  year: yearNumber,
  name: text,
  planned: money,
  category: z.enum(E.TransactionCategory).default("OUTRO"),
  businessId: optionalId,
  notes: optionalText,
});

/** Edição de uma linha: só o que mudou. Mês e ano não mudam. */
export const budgetItemPatchSchema = z.object({
  name: text.optional(),
  planned: money.optional(),
  category: z.enum(E.TransactionCategory).optional(),
  businessId: optionalId,
  notes: optionalTextPatch,
});

/** Copia as linhas do mês anterior que ainda não existem neste. */
export const budgetCopySchema = z.object({
  month: monthNumber,
  year: yearNumber,
});

/** Gasto lançado a partir de uma linha do orçamento. */
export const budgetSpendSchema = z.object({
  amount: money.positive(),
  date: dateOnly,
  name: optionalText,
  payMethod: z.enum(E.PayMethod).nullish(),
});

/** Marcar que a entrada caiu na conta (ou desmarcar). */
export const transactionReceivedSchema = z.object({ received: z.boolean() });

export const fixedBillSchema = z.object({
  name: text,
  amount: money,
  dueDay: dayOfMonth,
  type: z.enum(E.FixedBillType),
  paymentMethod: z.enum(E.PayMethod).default("PIX_DEBITO"),
  notes: optionalText,
});

export const fixedBillLogPatchSchema = z.object({
  status: z.enum(E.BillStatus).optional(),
  dueDate: dateOnly.optional(),
  // `null` explícito volta a valer o valor padrão da conta.
  amountOverride: money.nullish(),
});

/** Mês/ano de fatura vindos da query string das telas do financeiro. */
export const invoiceMonthQuerySchema = z.object({
  month: monthNumber,
  year: yearNumber,
});

/** Marcar/desmarcar a fatura do mês como paga. */
export const invoicePaymentSchema = z.object({
  month: monthNumber,
  year: yearNumber,
  status: z.enum(E.InvoiceStatus),
  paidAt: dateOnly.optional(),
  paidAmount: money.optional(),
  /** Lança junto a saída no caixa, ligada a esta fatura. */
  createTransaction: z.boolean().default(false),
});

export const creditCardSchema = z.object({
  name: optionalText,
  closingDay: dayOfMonth.nullish(),
  dueDay: dayOfMonth,
});

export const creditCardEntryCreateSchema = z.object({
  description: text,
  amount: money.positive(),
  purchaseDate: dateOnly,
  invoiceMonth: monthNumber,
  invoiceYear: yearNumber,
  // Teto real: mais que isso é engano de digitação, e cada parcela vira uma linha.
  installments: z.coerce.number().int().min(1).max(72).default(1),
  category: z.enum(E.TransactionCategory),
  businessId: optionalId,
  notes: optionalText,
});

export const creditCardEntryPatchSchema = z.object({
  description: text,
  amount: money.positive(),
  purchaseDate: dateOnly,
  invoiceMonth: monthNumber,
  invoiceYear: yearNumber,
  installment: optionalText,
  category: z.enum(E.TransactionCategory),
  businessId: optionalId,
  notes: optionalText,
});

/** Compra parcelada: uma chamada gera a parcela de cada fatura futura. */
export const installmentPurchaseSchema = z.object({
  description: text,
  totalAmount: money.positive(),
  installments: z.coerce.number().int().min(2).max(72),
  firstInvoiceMonth: monthNumber,
  firstInvoiceYear: yearNumber,
  purchaseDate: dateOnly.optional(),
  category: z.enum(E.TransactionCategory),
  businessId: optionalId,
  notes: optionalText,
});

export const financialRecordCreateSchema = z.object({
  name: text,
  type: z.enum(E.FinancialRecordType),
  totalAmount: money.positive(),
  installments: z.coerce.number().int().positive().nullish(),
  dueDay: dayOfMonth.nullish(),
  notes: optionalText,
});

/** Só um abatimento — o servidor recalcula o saldo e o status. */
export const financialRecordPaymentSchema = z.object({
  payment: money.positive(),
});

export const financialRecordPatchSchema = z.object({
  name: text.optional(),
  totalAmount: money.positive().optional(),
  paidAmount: money.optional(),
  installments: z.coerce.number().int().positive().nullish(),
  dueDay: dayOfMonth.nullish(),
  notes: z.string().nullish(),
});

// ------------------------------------------------------ lista de desejos
export const wishlistItemCreateSchema = z.object({
  name: text,
  description: optionalText,
  url: optionalText,
  imageUrl: optionalText,
  price: money.nullish(),
  priority: z.enum(E.WishPriority).default("QUERO"),
  category: z.enum(E.WishCategory).default("OUTRO"),
  targetDate: dateOnly.nullish(),
  notes: optionalText,
  // Nulo = pessoal/casa, como no resto do app.
  businessId: optionalId,
});

export const wishlistItemPatchSchema = wishlistItemCreateSchema.partial().extend({
  status: z.enum(E.WishStatus).optional(),
});

/** Marcar como comprado, com o preço que de fato saiu. */
export const wishlistPurchaseSchema = z.object({
  boughtPrice: money.optional(),
  boughtAt: dateOnly.optional(),
  /** Lança a saída no financeiro junto. */
  createTransaction: z.boolean().default(false),
});

// -------------------------------------------------------------- negócios
export const businessCreateSchema = z.object({
  name: text,
  description: optionalText,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "precisa ser uma cor #RRGGBB").optional(),
  icon: optionalText,
  // Ausente = deixa como está (no create, cai nos módulos padrão).
  modules: z.array(z.enum(E.ModuleType)).optional(),
  // Pilares da Central de Visão que este negócio alimenta. Lista inteira:
  // ausente = não mexe; `[]` = tira de todos.
  pillarIds: z.array(id).optional(),
});
export const businessPatchSchema = businessCreateSchema.partial().extend({
  active: z.boolean().optional(),
  showInNav: z.boolean().optional(),
});

/** Lista inteira dos módulos do negócio: a ordem do array vira `order`. */
export const businessModulesPatchSchema = z.object({
  modules: z.array(
    z.object({
      module: z.enum(E.ModuleType),
      active: z.boolean(),
    }),
  ),
});

export const clientCreateSchema = z.object({
  name: text,
  email: z.email("e-mail inválido").nullish().or(z.literal("").transform(() => null)),
  phone: optionalText,
  instagram: optionalText,
  niche: optionalText,
  notes: optionalText,
  // Cor no calendário. Só hexadecimal, porque vai direto num `style` do card.
  // Vazio/nulo = volta pra cor automática.
  color: z
    .string()
    .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Use uma cor em hexadecimal.")
    .nullish()
    .or(z.literal("").transform(() => null)),
  // Foto de perfil: data URL de imagem já reduzida no navegador. O teto de
  // ~400 KB barra qualquer coisa que não passou pelo redimensionamento.
  photo: z
    .string()
    .max(400_000, "Foto grande demais.")
    .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Foto inválida.")
    .nullish()
    .or(z.literal("").transform(() => null)),
  // O cadastro global cria o cliente solto ou já ligado a vários negócios; o
  // form de dentro do negócio continua mandando um `businessId` só. Os dois
  // caminhos são aceitos e a rota junta tudo.
  businessId: optionalId,
  businessIds: z.array(id).optional(),
  // Status aplicado ao(s) vínculo(s) criado(s) agora — o quadro de prospecção
  // cadastra já como PROSPECT. Ausente = ATIVO, o padrão de sempre.
  status: z.enum(E.ClientStatus).optional(),
  source: z.enum(E.LeadSource).nullish(),
});
export const clientPatchSchema = clientCreateSchema
  .omit({ businessId: true, businessIds: true, status: true, source: true })
  .partial();

export const prospectTaskCreateSchema = z.object({
  clientBusinessId: id,
  title: text,
  dueDate: dateOnly.nullish(),
  scheduledDate: dateOnly.nullish(),
  priorityLevelId: optionalId,
  estimateMinutes,
});
export const prospectTaskPatchSchema = prospectTaskCreateSchema
  .omit({ clientBusinessId: true })
  .partial()
  .extend({ done: z.boolean().optional(), progress: z.enum(E.TaskProgress).optional() });
export const prospectTaskDefaultsSchema = z.object({ clientBusinessId: id });
export const prospectNoteCreateSchema = z.object({ clientBusinessId: id, text });

export const businessLinkSchema = z.object({ businessId: id });
// Convenção de PATCH ausente-não-mexe vale aqui também: o quadro de
// prospecção manda só o que mudou (etapa, sem tocar em status; ou os dois
// juntos ao ganhar/perder).
export const clientBusinessPatchSchema = z.object({
  status: z.enum(E.ClientStatus).optional(),
  prospectStage: z.enum(E.ProspectStage).nullish(),
  source: z.enum(E.LeadSource).nullish(),
  nextFollowUpAt: dateOnly.nullish(),
  lastContactAt: dateOnly.nullish(),
  proposalValue: money.nullish(),
  lostReason: optionalText,
  notes: optionalText,
});

export const projectCreateSchema = z.object({
  name: text,
  description: optionalText,
  status: z.enum(E.ProjectStatus).default("EM_ANDAMENTO"),
  startDate: dateOnly.nullish(),
  endDate: dateOnly.nullish(),
  businessId: id,
  clientId: optionalId,
  isInternal: z.boolean().default(false),
});
export const projectPatchSchema = projectCreateSchema
  .omit({ businessId: true, clientId: true })
  .partial()
  // A documentação é texto livre: string vazia é um valor legítimo ("limpei o
  // conteúdo"), então aqui não vale o `optionalText` que troca "" por null.
  .extend({ content: z.string().nullish(), clientId: optionalId });

export const projectTaskCreateSchema = z.object({
  title: text,
  dueDate: dateOnly.nullish(),
});

/**
 * Contagem regressiva de lançamento: as tarefas já vêm calculadas (e talvez
 * ajustadas) pela modal; aqui só se grava. `label` e `date` vão para a
 * descrição de cada tarefa, para saber de qual celebração ela é.
 */
export const projectCountdownSchema = z.object({
  label: text,
  date: dateOnly,
  tasks: z
    .array(
      z.object({
        title: text,
        dueDate: dateOnly,
        type: z.enum(E.ProductionType),
      }),
    )
    .min(1)
    .max(30),
});

// ------------------------------------------------- documentos do projeto
export const projectDocumentCreateSchema = z.object({
  title: text,
  url: text,
  type: z.enum(E.DocumentType).default("LINK"),
  notes: optionalText,
});
export const projectDocumentPatchSchema = projectDocumentCreateSchema.partial();

// ------------------------------------ diário de desenvolvimento do projeto
export const projectLogCreateSchema = z.object({
  date: dateOnly.optional(),
  kind: z.enum(E.DevLogKind).default("FUNCIONALIDADE"),
  title: text,
  body: optionalText,
  version: optionalText,
  url: optionalText,
});
export const projectLogPatchSchema = z.object({
  date: dateOnly.optional(),
  kind: z.enum(E.DevLogKind).optional(),
  title: text.optional(),
  body: optionalTextPatch,
  version: optionalTextPatch,
  url: optionalTextPatch,
});

// -------------------------------- credenciais (projeto e negócio) do cofre
export const credentialLinkSchema = z.object({
  passwordEntryId: id,
});
export const projectCredentialCreateSchema = credentialLinkSchema;
export const businessCredentialCreateSchema = credentialLinkSchema;

// -------------------------------------------- tabela de preços do projeto
export const projectPriceCreateSchema = z.object({
  name: text,
  description: optionalText,
  price: money,
  unit: optionalText,
});
export const projectPricePatchSchema = projectPriceCreateSchema
  .partial()
  .extend({ order: z.coerce.number().int().min(0).optional() });

// ------------------------------------------------- tarefas das coleções
export const collectionTaskCreateSchema = z.object({
  title: text,
  description: optionalText,
  dueDate: dateOnly.nullish(),
  scheduledDate: dateOnly.nullish(),
  priorityLevelId: optionalId,
  estimateMinutes,
});
export const collectionTaskPatchSchema = collectionTaskCreateSchema
  .partial()
  .extend({
    done: z.boolean().optional(),
    progress: z.enum(E.TaskProgress).optional(),
    order: z.coerce.number().int().min(0).optional(),
  });

/** Reordenação por drag-and-drop: a lista inteira na ordem nova. */
export const reorderSchema = z.object({
  ids: z.array(id).min(1),
});

export const projectsOverviewQuerySchema = z.object({
  businessId: filter(id),
});

// -------------------------------------------------------------------- ace
export const contentPostCreateSchema = z.object({
  title: text,
  type: z.enum(E.PostType),
  network: z.enum(E.SocialNetwork),
  status: z.enum(E.ContentStatus).default("PLANEJADO"),
  publishDate: dateOnly.nullish(),
  completedAt: z.coerce.date().nullish(),
  businessId: id,
  // Sem cliente = conteúdo interno do próprio negócio.
  clientId: optionalId,
  projectId: optionalId,
  caption: optionalText,
  notes: optionalText,
  // Preenchidos só quando o post vem de um gerador externo de conteúdo.
  pilar: z.enum(E.ContentPilar).nullish(),
  objective: optionalText,
  hook: optionalText,
  cta: optionalText,
  hashtags: z.array(z.string()).optional(),
  slides: z.any().nullish(),
  script: z.any().nullish(),
  visualBrief: z.any().nullish(),
  storySupport: optionalText,
  externalSource: optionalText,
  externalId: optionalText,
  // O post como tarefa: data de fazer, prioridade e tempo (o andamento nasce A_FAZER).
  scheduledDate: dateOnly.nullish(),
  priorityLevelId: optionalId,
  estimateMinutes,
});
export const contentPostPatchSchema = contentPostCreateSchema
  .omit({ businessId: true, status: true })
  .partial()
  .extend({
    status: z.enum(E.ContentStatus).optional(),
    // Feed: fixar grava a hora (o Instagram ordena os fixados por ela).
    pinned: z.boolean().optional(),
    gridGroupId: optionalTextPatch,
    // O post como tarefa no Dia: andamento (data, prioridade e tempo vêm do create).
    progress: z.enum(E.TaskProgress).optional(),
  });

export const productionTaskCreateSchema = z.object({
  title: text,
  type: z.enum(E.ProductionType),
  description: optionalText,
  priority: z.enum(E.Priority).default("NORMAL"),
  status: z.enum(E.ProductionStatus).default("A_FAZER"),
  dueDate: dateOnly.nullish(),
  scheduledDate: dateOnly.nullish(),
  completedAt: z.coerce.date().nullish(),
  businessId: id,
  // Sem cliente = tarefa interna do próprio negócio.
  clientId: optionalId,
  projectId: optionalId,
  notes: optionalText,
  priorityLevelId: optionalId,
  estimateMinutes,
});
/**
 * Criação com os passos já digitados na modal: a tarefa ainda não tem id, então
 * os títulos vêm junto e nascem na mesma gravação. Fica fora do schema base de
 * propósito — o PATCH deriva dele, e passos se editam um a um em /api/subtasks.
 */
export const productionTaskCreateWithStepsSchema = productionTaskCreateSchema.extend({
  // Texto puro = passo sem etapa; com `stage`, entra agrupado.
  steps: z
    .array(z.union([text, z.object({ title: text, stage: text.optional() })]))
    .max(50)
    .default([]),
});
export const productionTaskPatchSchema = productionTaskCreateSchema
  .omit({ businessId: true, status: true })
  .partial()
  // `priority` é refeito sem o `default` do create: com ele, qualquer PATCH
  // (até um que só muda o tempo estimado) devolvia a tarefa urgente para NORMAL.
  .extend({
    status: z.enum(E.ProductionStatus).optional(),
    progress: z.enum(E.TaskProgress).optional(),
    priority: z.enum(E.Priority).optional(),
  });

export const aceListQuerySchema = z.object({
  businessId: filter(id),
  clientId: filter(id),
  projectId: filter(id),
  status: filter(z.string()),
  type: filter(z.string()),
  network: filter(z.enum(E.SocialNetwork)),
  priority: filter(z.enum(E.Priority)),
  from: filter(dateOnly),
  to: filter(dateOnly),
  scope: filter(z.enum(["clientes", "interno"])),
});

/**
 * Espelha o `CalendarioMes` do gerador externo de cronograma de conteúdo
 * (JSON colado pela dona, igual ela já faz hoje noutra ferramenta). Os enums
 * em português são validados como literais próprios, sem depender dos enums
 * do Prisma — o formato de origem não tem por que mudar junto com o nosso.
 */
const botSlide = z.object({ numero: z.number(), texto: z.string() });
const botRoteiroItem = z.object({ tempo: z.string(), acao: z.string(), fala: z.string() });
const botBriefingVisual = z.object({
  conceito: z.string(),
  elementos: z.array(z.string()),
  texto_na_arte: z.string(),
  paleta: z.string(),
  referencia: z.string().nullable(),
  prompt_imagem: z.string().nullable(),
});
const botPost = z.object({
  id: z.string(),
  data: z.string(),
  dia_semana: z.string().optional(),
  formato: z.enum(["carrossel", "estatico", "reels", "story"]),
  pilar: z.enum(["Autoridade", "Prova", "Oferta", "Humano", "Conversa"]),
  objetivo: z.string(),
  gancho: z.string(),
  copy: z.string(),
  cta: z.string(),
  hashtags: z.array(z.string()),
  slides: z.array(botSlide),
  roteiro: z.array(botRoteiroItem),
  briefing_visual: botBriefingVisual,
  story_apoio: z.string().nullable(),
  status: z.enum(["rascunho", "aprovado", "produzido", "agendado", "publicado"]),
  observacao: z.string().nullable(),
});

export const importCalendarioSchema = z.object({
  businessId: id,
  clientId: optionalId,
  projectId: optionalId,
  network: z.enum(E.SocialNetwork).default("INSTAGRAM"),
  calendario: z.object({
    cliente: z.object({
      nome: z.string(),
      nicho: z.string().optional(),
      cidade: z.string().nullish(),
      plano: z.string().nullish(),
      tom_de_voz: z.string().nullish(),
      oferta_do_mes: z.string().nullish(),
    }),
    periodo: z.object({ inicio: z.string(), fim: z.string(), total_posts: z.number() }),
    pilares: z.array(z.unknown()).optional(),
    posts: z.array(botPost),
    lacunas: z.array(z.string()).optional(),
  }),
});

// ------------------------------------------------------------------- loja
// A linha do pedido. Preço e custo chegam prontos da tela porque são um
// retrato do dia: recalcular a partir do catálogo aqui apagaria justamente o
// histórico que o congelamento existe para guardar.
export const orderItemSchema = z.object({
  name: text,
  quantity: z.coerce.number().int().min(1).max(9999),
  unitPrice: money,
  unitCost: money.default(0),
  // A cor escolhida, copiada do produto como o nome: um retrato do dia.
  colorName: optionalText,
  colorHex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "cor inválida")
    .nullish()
    .transform((v) => v || null),
  notes: optionalText,
  productId: optionalId,
  collectionProductId: optionalId,
});

export const orderCreateSchema = z.object({
  orderNumber: optionalText,
  customerName: text,
  customerContact: optionalText,
  items: z.array(orderItemSchema).default([]),
  status: z.enum(E.OrderStatus).default("PENDENTE"),
  orderDate: dateOnly,
  dueDate: dateOnly.nullish(),
  completedAt: z.coerce.date().nullish(),
  notes: optionalText,
  businessId: id,
  collectionId: optionalId,
});
export const orderPatchSchema = orderCreateSchema
  .omit({ businessId: true, status: true, orderDate: true, items: true })
  .partial()
  .extend({
    status: z.enum(E.OrderStatus).optional(),
    orderDate: dateOnly.optional(),
    // Ausente = não mexe nos itens (arrastar no kanban só muda o status).
    // Presente = substitui a lista inteira, que é como o formulário salva.
    items: z.array(orderItemSchema).optional(),
  });

export const orderListQuerySchema = z.object({
  businessId: filter(id),
  collectionId: filter(id),
  status: filter(z.enum(E.OrderStatus)),
});

export const collectionCreateSchema = z.object({
  name: text,
  description: optionalText,
  season: optionalText,
  status: z.enum(E.CollectionStatus).default("IDEIA"),
  launchDate: dateOnly.nullish(),
  businessId: id,
});
export const collectionPatchSchema = collectionCreateSchema
  .omit({ businessId: true, status: true })
  .partial()
  .extend({ status: z.enum(E.CollectionStatus).optional() });

export const collectionListQuerySchema = z.object({
  businessId: filter(id),
  status: filter(z.enum(E.CollectionStatus)),
});

// Só http(s) ou foto enviada pelo app (JPEG/PNG/WebP em base64): um
// "javascript:" aqui viraria src executável no card do produto.
const uploadedPhoto = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const imageUrl = z
  .union([
    z.url(),
    // ~1,5 MB de texto: folgado para a foto de 400px que o app gera.
    z.string().max(1_500_000).regex(uploadedPhoto, "foto inválida"),
    z.literal(""),
  ])
  .nullish()
  .transform((v) => v || null)
  .refine(
    (v) => !v || /^https?:\/\//i.test(v) || uploadedPhoto.test(v),
    "o link precisa começar com http:// ou https://",
  );

/** Margem em %: acima de 99 o preço sugerido explode, abaixo de 0 é prejuízo. */
const marginPercent = z.coerce.number().min(0).max(99);

// A peça da coleção: só a arte e o preço da temporada. O que ela custa vem do
// produto base — por isso não existe `cost` aqui, só o extra desta peça.
export const collectionProductCreateSchema = z.object({
  productId: id,
  name: optionalText,
  description: optionalText,
  price: money.nullish(),
  extraCost: money.nullish(),
  imageUrl,
  notes: optionalText,
});
export const collectionProductPatchSchema = collectionProductCreateSchema
  .omit({ productId: true })
  .partial();

// ----------------------------------------------------- central de produtos
export const productCreateSchema = z.object({
  name: text,
  description: optionalText,
  category: optionalText,
  imageUrl,
  basePrice: money.nullish(),
  targetMargin: marginPercent.nullish(),
  active: z.boolean().default(true),
  notes: optionalText,
  // Nulo = produto de todos os negócios, que é o caso normal.
  businessId: optionalId,
});
export const productPatchSchema = productCreateSchema.partial();

// Uma cor do produto. O código vai no formato do <input type="color">.
export const productColorCreateSchema = z.object({
  name: text,
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "cor inválida"),
  imageUrl,
});
export const productColorPatchSchema = productColorCreateSchema.partial();

export const productListQuerySchema = z.object({
  businessId: filter(id),
  category: filter(z.string()),
  active: filter(z.enum(["true", "false"])),
});

export const productCostItemCreateSchema = z.object({
  label: text,
  kind: z.enum(E.ProductCostKind).default("MATERIAL"),
  mode: z.enum(E.ProductCostMode).default("FIXO"),
  // Percentual, minutos e quantidade de insumo passam pelo mesmo campo — o modo
  // diz o que ele é.
  amount: z.coerce.number().finite().nonnegative(),
  // Só no modo INSUMO; nos outros fica nulo.
  materialId: optionalId,
});
export const productCostItemPatchSchema = productCostItemCreateSchema.partial();

// ---------------------------------------------------- biblioteca de insumos
export const materialCreateSchema = z.object({
  name: text,
  unit: optionalText,
  packPrice: money,
  // Pacote com 0 unidades tornaria o custo por unidade uma divisão por zero.
  packQuantity: z.coerce.number().finite().positive(),
  supplier: optionalText,
  notes: optionalText,
});
export const materialPatchSchema = materialCreateSchema.partial();

// ---------------------------------------------------------- configurações
export const settingsPatchSchema = z.object({
  // Tetos de sanidade: mais que isso é engano de digitação.
  waterGoal: z.coerce.number().int().min(1).max(30).optional(),
  waterUnitMl: z.coerce.number().int().min(50).max(2000).optional(),
  // Vazio = "ainda não defini": os custos por tempo ficam avisando na tela.
  // A string vazia vem primeiro na união porque `z.coerce.number()` engoliria
  // "" como 0 — e 0/hora não é a mesma coisa que "sem valor definido".
  hourlyRate: z
    .union([z.literal(""), z.coerce.number().finite().nonnegative()])
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional(),
  targetMargin: marginPercent.optional(),
  // So hexadecimal: a cor entra num bloco de CSS gerado pelo servidor, entao
  // qualquer coisa fora deste formato seria texto solto dentro de uma folha
  // de estilo.
  accentColor: z
    .string()
    .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Use uma cor em hexadecimal.")
    .optional(),
});

// -------------------------------------------------------------- biblioteca
export const bookCreateSchema = z.object({
  title: text,
  author: optionalText,
  status: z.enum(E.BookStatus).default("QUERO_LER"),
  totalPages: z.coerce.number().int().positive().nullish(),
  currentPage: z.coerce.number().int().positive().nullish(),
});
export const bookPatchSchema = z.object({
  status: z.enum(E.BookStatus).optional(),
  rating: z.coerce.number().int().min(1).max(5).nullish(),
  notes: z.string().nullish(),
  totalPages: z.coerce.number().int().positive().nullish(),
  currentPage: z.coerce.number().int().min(0).nullish(),
});

export const knowledgeCreateSchema = z.object({
  title: text,
  source: optionalText,
  type: z.enum(E.KnowledgeType),
  area: z.enum(E.KnowledgeArea),
  status: z.enum(E.KnowledgeStudyStatus).default("QUERO_ESTUDAR"),
  summary: optionalText,
  link: optionalText,
  subjectId: optionalId,
});

export const knowledgePatchSchema = z.object({
  title: text.optional(),
  source: optionalText,
  type: z.enum(E.KnowledgeType).optional(),
  area: z.enum(E.KnowledgeArea).optional(),
  status: z.enum(E.KnowledgeStudyStatus).optional(),
  summary: optionalText,
  link: optionalText,
  // null desliga do assunto (volta a ser material solto); ausente não mexe.
  subjectId: optionalId,
});

// ---------------------------------------------- estudos: área/assunto/curso/aula
export const studyAreaCreateSchema = z.object({
  name: text,
  emoji: optionalText,
});

export const studyAreaPatchSchema = z.object({
  name: text.optional(),
  emoji: optionalTextPatch,
});

export const studySubjectCreateSchema = z.object({
  areaId: id,
  name: text,
  description: optionalText,
});

export const studySubjectPatchSchema = z.object({
  name: text.optional(),
  description: optionalTextPatch,
  status: z.enum(E.KnowledgeStudyStatus).optional(),
});

export const studyCourseCreateSchema = z.object({
  subjectId: id,
  title: text,
  instructor: optionalText,
  platform: optionalText,
  link: optionalText,
});

export const studyCoursePatchSchema = z.object({
  title: text.optional(),
  instructor: optionalTextPatch,
  platform: optionalTextPatch,
  link: optionalTextPatch,
  notes: optionalTextPatch,
  status: z.enum(E.KnowledgeStudyStatus).optional(),
});

export const studyLessonCreateSchema = z.object({
  courseId: id,
  // Várias aulas de uma vez: uma por linha, como se cola de uma lista de curso.
  titles: z.array(text).min(1).max(200),
});

export const studyCourseScheduleSchema = z.object({ startDate: dateOnly });

/** Reordenar assuntos de uma área ou aulas de um curso: a lista toda na ordem nova. */
export const studyReorderSchema = z.object({
  parentId: id,
  ids: z.array(id).min(1),
});

export const studyLessonPatchSchema = z.object({
  title: text.optional(),
  link: optionalTextPatch,
  notes: optionalTextPatch,
  done: z.boolean().optional(),
  // Execução = o dia que quer fazer; prazo = o máximo. Ausente não mexe, null limpa.
  scheduledDate: dateOnly.nullish(),
  dueDate: dateOnly.nullish(),
  priorityLevelId: optionalId,
  estimateMinutes,
});

export const ideaCreateSchema = z.object({
  title: text,
  description: optionalText,
  businessId: optionalId,
});
export const ideaPatchSchema = z.object({
  title: text.optional(),
  description: z.string().nullish(),
  status: z.enum(E.IdeaStatus).optional(),
  businessId: optionalId,
});

export const passwordSchema = z.object({
  name: text,
  login: optionalText,
  password: z.string().min(1, "não pode ficar vazia"),
  // Só http(s): um "javascript:" aqui viraria link executável na lista.
  url: z
    .union([z.url(), z.literal("")])
    .nullish()
    .transform((v) => v || null)
    .refine((v) => !v || /^https?:\/\//i.test(v), "o link precisa começar com http:// ou https://"),
  category: z.enum(E.PasswordCategory).default("OUTRO"),
  notes: optionalText,
});
export const passwordPatchSchema = passwordSchema.partial();

// ------------------------------------------------------------------ visão
const pillarColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "precisa ser uma cor #RRGGBB");

export const pillarCreateSchema = z.object({
  name: text,
  description: optionalText,
  color: pillarColor.optional(),
  icon: optionalText,
  order: z.coerce.number().int().min(0).default(0),
  status: z.enum(E.PillarStatus).default("ATIVO"),
  kind: z.enum(E.PillarKind).default("PESSOAL"),
});
// Sem `.partial()` do create: ele reaplicaria `order`, `status` e `kind` padrão e
// anularia a descrição em qualquer PATCH — trocar só o status zerava o resto.
export const pillarPatchSchema = z.object({
  name: text.optional(),
  description: optionalTextPatch,
  color: pillarColor.optional(),
  icon: optionalTextPatch,
  order: z.coerce.number().int().min(0).optional(),
  status: z.enum(E.PillarStatus).optional(),
  kind: z.enum(E.PillarKind).optional(),
  // Lista inteira dos negócios ligados ao pilar; ausente = não mexe.
  businessIds: z.array(id).optional(),
});

export const principleSchema = z.object({
  title: text,
  body: z.string().nullish(),
  pillarId: optionalId,
});
export const principlePatchSchema = principleSchema.partial();

export const desireSchema = z.object({
  title: text,
  description: z.string().nullish(),
  pillarId: optionalId,
});
export const desirePatchSchema = desireSchema.partial();

export const conceptualGoalCreateSchema = z.object({
  title: text,
  description: z.string().nullish(),
  status: z.enum(E.MeasuredGoalStatus).default("EM_ANDAMENTO"),
  category: optionalText,
  challenge: optionalText,
  priorityLevelId: optionalId,
  pillarId: id,
});
export const conceptualGoalPatchSchema = z.object({
  title: text.optional(),
  description: z.string().nullish(),
  status: z.enum(E.MeasuredGoalStatus).optional(),
  category: optionalTextPatch,
  challenge: optionalTextPatch,
  priorityLevelId: optionalId,
  pillarId: id.optional(),
});

/** Meta e valor atual: números de verdade. `z.number()` e não `z.coerce`, para
 *  `null` (sem meta) não virar 0. */
const goalAmount = z.number().finite().min(0);

export const measuredGoalCreateSchema = z.object({
  title: text,
  target: optionalText,
  deadline: dateOnly.nullish(),
  status: z.enum(E.MeasuredGoalStatus).default("EM_ANDAMENTO"),
  progress: z.coerce.number().int().min(0).max(100).default(0),
  term: z.enum(E.GoalTerm).nullish(),
  targetValue: goalAmount.nullish(),
  currentValue: goalAmount.default(0),
  unit: optionalText,
  lesson: optionalText,
  businessId: optionalId,
  conceptualGoalId: id,
});
// Mesma razão do pilar: o `.partial()` do create reaplicava `status` e `progress`
// padrão e apagava `target`, então mudar só o status zerava o progresso.
export const measuredGoalPatchSchema = z.object({
  title: text.optional(),
  target: optionalTextPatch,
  deadline: dateOnly.nullish(),
  status: z.enum(E.MeasuredGoalStatus).optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  term: z.enum(E.GoalTerm).nullish(),
  targetValue: goalAmount.nullish(),
  currentValue: goalAmount.optional(),
  unit: optionalTextPatch,
  lesson: optionalTextPatch,
  businessId: optionalId,
  conceptualGoalId: id.optional(),
});

/**
 * Renovar = encerrar a meta atual com o resultado real e abrir a próxima no
 * mesmo objetivo conceitual. A antiga fica como histórico, nunca é editada
 * para virar a nova. Termo, unidade e empresa vêm da antiga.
 */
export const measuredGoalRenewSchema = z.object({
  close: z.object({
    status: z.enum(["CONCLUIDO", "NAO_ATINGIDO"]),
    // Com meta numérica o resultado é o valor completado; sem ela, o percentual.
    currentValue: goalAmount.optional(),
    progress: z.coerce.number().int().min(0).max(100).optional(),
    lesson: optionalText,
  }),
  next: z.object({
    title: text,
    target: optionalText,
    targetValue: goalAmount.nullish(),
    deadline: dateOnly.nullish(),
  }),
});

export const moodboardCreateSchema = z.object({
  type: z.enum(E.MoodboardType),
  content: text,
  caption: optionalText,
});
export const moodboardPatchSchema = moodboardCreateSchema.partial().extend({
  order: z.coerce.number().int().min(0).optional(),
});

export const pillarIdQuerySchema = z.object({ pillarId: filter(id) });
export const conceptualGoalIdQuerySchema = z.object({ conceptualGoalId: filter(id) });

// ---------------------------------------------------------------- agenda
/**
 * "HH:mm" no fuso do app. Aceita o que os `<input type="time">` mandam
 * ("9:05", "09:05:30") e trata string vazia como "sem hora". Campo ausente
 * continua `undefined`, para o PATCH saber a diferença entre limpar e não mexer.
 */
const timeOfDay = z
  .string()
  .trim()
  .nullish()
  .transform((value) => {
    if (value === undefined) return undefined;
    if (!value) return null;

    const match = /^(\d{1,2}):(\d{2})/.exec(value);
    if (!match) return null;

    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return null;

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  });

/** Ausente = não mexe; `null` ou "" = limpa. */
const patchText = z
  .string()
  .trim()
  .nullish()
  .transform((value) => (value === undefined ? undefined : value || null));

export const eventCreateSchema = z.object({
  title: text,
  description: optionalText,
  date: dateOnly,
  time: timeOfDay,
  endTime: timeOfDay,
  allDay: z.boolean().default(false),
  category: z.enum(E.EventCategory).default("PESSOAL"),
});

export const eventPatchSchema = z.object({
  title: text.optional(),
  description: patchText,
  date: dateOnly.optional(),
  time: timeOfDay,
  endTime: timeOfDay,
  allDay: z.boolean().optional(),
  category: z.enum(E.EventCategory).optional(),
});

// ------------------------------------------------------- controle de horas
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, "precisa ser uma cor #RRGGBB");

/**
 * "HH:mm" obrigatório — diferente de `timeOfDay` (usado pelo Event, que aceita
 * vazio/ausente), bloco e registro de tempo sempre têm início e fim.
 */
const requiredTimeOfDay = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "hora inválida (HH:mm)");

export const priorityLevelCreateSchema = z.object({
  name: text,
  color: hexColor.optional(),
});

export const priorityLevelPatchSchema = z.object({
  name: text.optional(),
  color: hexColor.optional(),
  order: z.coerce.number().int().min(0).optional(),
});

export const activityCategoryCreateSchema = z.object({
  name: text,
  color: hexColor.optional(),
});

export const activityCategoryPatchSchema = z.object({
  name: text.optional(),
  color: hexColor.optional(),
  active: z.boolean().optional(),
  order: z.coerce.number().int().optional(),
});

export const timeBlockCreateSchema = z.object({
  dayId: id,
  categoryId: id,
  title: optionalText,
  description: optionalText,
  projectId: optionalId.transform((v) => v ?? null),
  taskId: optionalId.transform((v) => v ?? null),
  startTime: requiredTimeOfDay,
  endTime: requiredTimeOfDay,
});

export const timeBlockPatchSchema = z.object({
  categoryId: id.optional(),
  title: patchText,
  startTime: requiredTimeOfDay.optional(),
  endTime: requiredTimeOfDay.optional(),
});

/** Inicia o cronômetro "agora" — sempre no dia de hoje. */
export const timeEntryStartSchema = z.object({
  categoryId: id,
  title: optionalText,
  description: optionalText,
  projectId: optionalId.transform((v) => v ?? null),
  taskId: optionalId.transform((v) => v ?? null),
  productionTaskId: optionalId.transform((v) => v ?? null),
  pomodoro: z.boolean().optional().default(false),
});

/** Encerrar: `endedAt` é o fim real quando o ciclo acabou com a aba fechada. */
export const timeEntryStopSchema = z.object({
  endedAt: z.coerce.date().optional(),
});

export const pomodoroSettingsSchema = z.object({
  focusMinutes: z.number().int().min(1).max(240),
  shortBreakMinutes: z.number().int().min(1).max(120),
  longBreakMinutes: z.number().int().min(1).max(240),
  cyclesBeforeLongBreak: z.number().int().min(1).max(12),
  autoStartBreaks: z.boolean(),
  autoStartFocus: z.boolean(),
  sound: z.boolean(),
});

/** Registro manual de tempo já concluído (esqueceu de apertar iniciar). */
export const timeEntryCreateSchema = z.object({
  dayId: id,
  categoryId: id,
  title: optionalText,
  description: optionalText,
  projectId: optionalId.transform((v) => v ?? null),
  taskId: optionalId.transform((v) => v ?? null),
  productionTaskId: optionalId.transform((v) => v ?? null),
  startTime: requiredTimeOfDay,
  endTime: requiredTimeOfDay,
});

export const timeEntryPatchSchema = z.object({
  categoryId: id.optional(),
  title: patchText,
  description: patchText,
  projectId: optionalId,
  taskId: optionalId,
  productionTaskId: optionalId,
  startTime: requiredTimeOfDay.optional(),
  endTime: requiredTimeOfDay.optional(),
});

// ------------------------------------------------------------------ beleza
/** Tetos de sanidade: intervalo de cuidado em dias e PAO em meses. */
const intervalDays = z.coerce.number().int().min(1).max(365);
const paoMonths = z.coerce.number().int().min(1).max(120);
const orderIndex = z.coerce.number().int().min(0);

/**
 * Gasto de beleza pode virar lançamento no financeiro. É opt-in: só cria a
 * Transaction quando a tela marca a caixinha, para registrar custo não sair
 * mexendo no caixa sem a dona pedir.
 */
const createTransaction = z.boolean().default(false);

export const careRoutineCreateSchema = z.object({
  name: text,
  timeOfDay: z.enum(E.RoutineTime).default("QUALQUER"),
  checklist: z.boolean().optional(),
});
export const careRoutinePatchSchema = z.object({
  name: text.optional(),
  timeOfDay: z.enum(E.RoutineTime).optional(),
  active: z.boolean().optional(),
  checklist: z.boolean().optional(),
  order: orderIndex.optional(),
});

export const careRoutineStepCreateSchema = z.object({
  title: text,
  notes: optionalText,
  productId: optionalId,
});
export const careRoutineStepPatchSchema = careRoutineStepCreateSchema
  .partial()
  .extend({ order: orderIndex.optional() });

/** Reordenação por arrastar: a posição no array vira o `order`. */
export const stepsReorderSchema = z.object({ ids: z.array(id).min(1) });

/** Marcar a rotina do dia. Sem `date`, o servidor usa hoje. */
export const careRoutineLogSchema = z.object({
  date: dateOnly.optional(),
  done: z.boolean().default(true),
});

export const careScheduleCreateSchema = z.object({
  name: text,
  description: optionalText,
});
export const careSchedulePatchSchema = careScheduleCreateSchema.partial().extend({
  active: z.boolean().optional(),
  currentStep: orderIndex.optional(),
});

export const careScheduleStepCreateSchema = z.object({
  title: text,
  description: optionalText,
  intervalDays: intervalDays.default(7),
  productId: optionalId,
});
export const careScheduleStepPatchSchema = careScheduleStepCreateSchema
  .partial()
  .extend({ order: orderIndex.optional() });

/**
 * Registrar a etapa atual do ciclo. `stepId` só é aceito para corrigir a mão —
 * sem ele vale o `currentStep` gravado no cronograma.
 */
export const careScheduleLogSchema = z.object({
  date: dateOnly.optional(),
  stepId: optionalId,
  notes: optionalText,
});

export const careAppointmentCreateSchema = z.object({
  name: text,
  type: z.enum(E.CareType).default("OUTRO"),
  intervalDays,
  lastDoneAt: dateOnly.nullish(),
  notes: optionalText,
});
export const careAppointmentPatchSchema = careAppointmentCreateSchema
  .partial()
  .extend({ active: z.boolean().optional() });

export const careAppointmentLogSchema = z.object({
  date: dateOnly.optional(),
  cost: money.nullish(),
  notes: optionalText,
  createTransaction,
});

export const beautyProductCreateSchema = z.object({
  name: text,
  brand: optionalText,
  category: z.enum(E.ProductCategory).default("OUTRO"),
  openedAt: dateOnly.nullish(),
  // Ignorado quando `openedAt` + `pao` existem: aí a validade é derivada.
  expiresAt: dateOnly.nullish(),
  pao: paoMonths.nullish(),
  cost: money.nullish(),
  notes: optionalText,
  createTransaction,
});
export const beautyProductPatchSchema = beautyProductCreateSchema
  .omit({ createTransaction: true })
  .partial()
  .extend({
    finished: z.boolean().optional(),
    runningLow: z.boolean().optional(),
  });

export const beautyProductQuerySchema = z.object({
  category: filter(z.enum(E.ProductCategory)),
  status: filter(z.enum(["ativos", "acabados", "todos"])),
});

// ------------------------------------------------------------- espiritual

const clockTime = z
  .string()
  .regex(/^\d{2}:\d{2}$/, "precisa estar no formato HH:MM")
  .nullish();

export const covenMeetingCreateSchema = z.object({
  title: text,
  kind: z.enum(E.CovenMeetingKind).default("COVEN"),
  date: dateOnly,
  time: clockTime,
  endTime: clockTime,
  place: optionalText,
  agenda: optionalText,
  notes: optionalText,
});
export const covenMeetingPatchSchema = covenMeetingCreateSchema
  .partial()
  // Tri-estado de propósito: nulo é "o encontro ainda não chegou", e não
  // "faltei". Só depois é que vira true ou false.
  .extend({ attended: z.boolean().nullish() });

export const spiritualStudyCreateSchema = z.object({
  title: text,
  kind: z.enum(E.StudyKind).default("TEXTO"),
  status: z.enum(E.StudyStatus).default("A_FAZER"),
  receivedAt: dateOnly.nullish(),
  dueDate: dateOnly.nullish(),
  scheduledDate: dateOnly.nullish(),
  content: z.string().nullish(),
  notes: z.string().nullish(),
  link: optionalText,
  meetingId: optionalId,
});
// `deliveredAt` não entra: quem o preenche é a rota, no momento em que o
// status vira ENTREGUE. Uma data de entrega digitada à mão poderia contradizer
// o status e as duas ficariam brigando na tela.
export const spiritualStudyPatchSchema = spiritualStudyCreateSchema.partial();

export const ritualLogCreateSchema = z.object({
  title: text,
  date: dateOnly,
  kind: z.enum(E.RitualKind).default("RITUAL"),
  intention: z.string().nullish(),
  elements: z.string().nullish(),
  notes: z.string().nullish(),
  outcome: z.string().nullish(),
});
export const ritualLogPatchSchema = ritualLogCreateSchema.partial();

export const divinationCreateSchema = z.object({
  date: dateOnly,
  method: z.enum(E.DivinationMethod).default("TAROT"),
  deck: optionalText,
  question: z.string().nullish(),
  spread: optionalText,
  // Uma carta por linha na tela; a rota manda a lista já separada.
  cards: z.array(z.string().trim().min(1)).default([]),
  reading: z.string().nullish(),
  outcome: z.string().nullish(),
});
export const divinationPatchSchema = divinationCreateSchema.partial();

export const altarItemCreateSchema = z.object({
  name: text,
  category: z.enum(E.AltarCategory).default("ERVA"),
  quantity: optionalText,
  properties: optionalText,
  notes: z.string().nullish(),
});
export const altarItemPatchSchema = altarItemCreateSchema
  .partial()
  .extend({ runningLow: z.boolean().optional() });

// ----------------------------------------------------------------- ciclo

/**
 * Registro de um dia do ciclo. Campo ausente = "não mexe" (para não apagar o
 * que já estava salvo num PATCH parcial); `null` explícito limpa. `date` é
 * sempre obrigatório: é ele que identifica o dia a gravar.
 */
export const cycleLogUpsertSchema = z.object({
  date: dateOnly,
  flow: z.enum(E.CycleFlow).nullish(),
  symptoms: z.array(z.enum(E.CycleSymptom)).optional(),
  mood: z.enum(E.CycleMood).nullish(),
  notes: optionalText,
});

// ------------------------------------------------- capa do negócio
// JPEG já reduzido no navegador (lib/client-photo): ~1600x400 fica abaixo de
// 300 KB. O teto protege a coluna de uma foto enviada sem passar pela redução.
export const businessCoverSchema = z.object({
  image: z
    .string()
    .startsWith("data:image/", "Imagem inválida.")
    .max(1_500_000, "Imagem grande demais."),
});

// ------------------------------------------------------------------ feed
// Capa do post: JPEG 1080x1350 reduzido no navegador, ~200–400 KB.
export const postCoverSchema = businessCoverSchema;

/** Foto ou capa pequena (256px) que mora na própria linha. */
const smallImage = z
  .string()
  .startsWith("data:image/", "Imagem inválida.")
  .max(300_000, "Imagem grande demais.")
  .nullish();

const profileCount = z.number().int().min(0).nullish();

export const instagramProfileSchema = z.object({
  handle: optionalTextPatch,
  displayName: optionalTextPatch,
  category: optionalTextPatch,
  bio: z
    .string()
    .nullish()
    .transform((v) => (v === undefined ? undefined : v?.trim() ? v.replace(/\s+$/, "") : null)),
  link: optionalTextPatch,
  photo: smallImage,
  postsCount: profileCount,
  followersCount: profileCount,
  followingCount: profileCount,
});

export const instagramHighlightCreateSchema = z.object({
  name: text,
  cover: smallImage,
});
export const instagramHighlightPatchSchema = instagramHighlightCreateSchema.partial();

/** O trio do grid: 3 posts que formam uma imagem lado a lado. */
export const gridGroupSchema = z.object({
  ids: z.array(id).length(3, "Um conjunto tem 3 posts."),
});

export const yearPlanSchema = z
  .object({
    word: z.string().max(200).nullable(),
    retro: z.object({
      deuCerto: z.string().max(10000).optional(),
      naoDeuCerto: z.string().max(10000).optional(),
      aprendi: z.string().max(10000).optional(),
    }),
    pillarNotes: z.record(z.string(), z.string().max(10000)),
    dates: z
      .array(
        z.object({
          id: z.string(),
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          title: z.string().max(300),
        }),
      )
      .max(500),
    incomeTarget: z.number().nonnegative().nullable(),
    savingsTarget: z.number().nonnegative().nullable(),
    budgetNotes: z.string().max(10000).nullable(),
  })
  .partial();

// ---------------------------------------------------------- despejo do ano
const planYear = z.coerce.number().int().min(2000).max(2100);

/** Cria itens do despejo: vários textos de uma vez, ou um item "Depois" trazido do ano anterior. */
export const brainstormCreateSchema = z
  .object({
    year: planYear,
    texts: z.array(z.string().trim().max(500)).max(200).optional(),
    // Anotado direto na página de um pilar.
    pillarId: id.optional(),
    carriedFromId: id.optional(),
  })
  .refine((v) => v.carriedFromId || v.texts?.some((t) => t), "escreva pelo menos um item");

export const brainstormPatchSchema = z.object({
  text: text.optional(),
  pillarId: optionalId,
  decision: z.enum(E.BrainstormDecision).nullish(),
  // "Já organizei": colocado no lugar por outro caminho. false desfaz.
  organized: z.boolean().optional(),
});

/** "Virar meta": num objetivo conceitual existente ou num novo, criado no pilar do item. */
export const brainstormGoalSchema = z
  .object({
    title: text,
    conceptualGoalId: id.optional(),
    newConceptualTitle: z.string().trim().max(300).optional(),
    // Só o objetivo conceitual: a meta com número fica para depois.
    onlyConceptual: z.boolean().optional(),
    targetValue: goalAmount.nullish(),
    unit: optionalText,
    deadline: dateOnly.nullish(),
  })
  .refine(
    (v) => v.conceptualGoalId || v.newConceptualTitle,
    "escolha um objetivo conceitual ou dê nome a um novo",
  );
