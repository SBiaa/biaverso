import { BusinessCover } from "@/components/modules/negocios/BusinessCover";
import { getCoverVersions } from "@/lib/business-cover";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Info } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { decryptCredentialLinks } from "@/lib/passwords";
import { Topbar } from "@/components/layout/Topbar";
import { BusinessTabs } from "@/components/modules/negocios/BusinessTabs";
import { ClientesTab } from "@/components/modules/negocios/ClientesTab";
import { AceFilterBar } from "@/components/modules/ace/AceFilterBar";
import {
  CalendarBoard,
  type CalendarItem,
} from "@/components/modules/ace/CalendarBoard";
import {
  KanbanBoard,
  type KanbanItem,
} from "@/components/modules/ace/KanbanBoard";
import { MonthlySummary } from "@/components/modules/ace/MonthlySummary";
import {
  ProjectsSection,
  type ProjectWithItems,
} from "@/components/modules/ace/ProjectsSection";
import { Card, CardTitle, MonthPicker, Skeleton, StatCard } from "@/components/ui";
import {
  getClientsOverview,
  getProspectsOverview,
  getKanbanColumn,
  syncMissedDeadlines,
  isPostOverdue,
  isTaskOverdue,
  scopeClientFilter,
  toPostRecord,
  toTaskRecord,
  contentStatusColors,
  productionStatusColors,
  postRecordSelect,
  taskRecordSelect,
  postWithClientSelect,
  taskWithClientSelect,
} from "@/lib/ace";
import {
  buildBusinessTabs,
  resolveTab,
  OVERVIEW_TAB,
  type BusinessTab,
} from "@/lib/business-modules";
import type { ModuleType } from "@/app/generated/prisma/client";
import { BusinessOverviewTab } from "@/components/modules/negocios/BusinessOverviewTab";
import { getBusinessOverview } from "@/lib/business-overview";
import { CredentialsPanel } from "@/components/modules/senhas/CredentialsPanel";
import { ProjectItems } from "@/components/modules/projetos/ProjectItems";
import { ProjectGrid } from "@/components/modules/projetos/ProjectGrid";
import { ProjectFilterBar } from "@/components/modules/projetos/ProjectFilterBar";
import { getProjectsOverview } from "@/lib/projects";
import { getClientColor } from "@/lib/client-visuals";
import { projectSortOptions, type ProjectSort } from "@/lib/projects-shared";
import {
  contentStatusLabels,
  productionStatusLabels,
  postTypeLabels,
  productionTypeLabels,
  transactionCategoryLabels,
} from "@/lib/labels";
import {
  formatCurrencyBRL,
  formatDateBR,
  todayUtc,
  getMonthRange,
  parseIntParam,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  tab?: string;
  status?: string;
  clientId?: string;
  scope?: string;
  itemType?: string;
  itemStatus?: string;
  month?: string;
  year?: string;
  sort?: string;
}>;

export default async function BusinessDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const sp = await searchParams;

  // Tudo o que não depende da aba sai junto, numa ida só ao banco. Antes era
  // uma fila (negócio → prazos → capa → clientes → aba), e com o servidor
  // longe do banco cada passo da fila custa caro.
  const businessPromise = prisma.business.findUnique({
    where: { id },
    include: { modules: { orderBy: { order: "asc" } } },
  });
  const coverPromise = getCoverVersions([id]);
  const shared = loadSharedData(id);

  const [business, covers] = await Promise.all([businessPromise, coverPromise]);
  if (!business) {
    // O resto já saiu; sem isto uma falha dele viraria "unhandled rejection".
    shared.catch(() => {});
    notFound();
  }

  const tabs = buildBusinessTabs(id, business.modules);
  const tab = resolveTab(tabs, sp.tab);

  return (
    <>
      <Topbar
        title={business.name}
        trail={[{ label: "Negócios", href: "/negocios" }]}
      />
      <main className="mx-auto w-full max-w-[1800px] flex-1 space-y-4 px-4 py-5 md:px-8 md:py-8 md:space-y-6">
        <BusinessCover
          businessId={id}
          color={business.color}
          version={covers[id] ?? null}
          editable
          className="h-28 rounded-xl md:h-40"
        />
        <BusinessTabs businessId={id} tabs={tabs} active={tab} />
        {/* Capa e abas pintam na hora; só o miolo espera o banco. A `key` faz
            a troca de aba mostrar o esqueleto em vez de congelar a aba antiga
            — já trocar filtro ou mês dentro da mesma aba mantém o conteúdo
            na tela até o novo chegar. */}
        <Suspense key={tab ?? "nenhuma"} fallback={<TabSkeleton />}>
          <BusinessTabContent
            id={id}
            sp={sp}
            tab={tab}
            tabs={tabs}
            activeModules={business.modules.filter((m) => m.active).map((m) => m.module)}
            shared={shared}
          />
        </Suspense>
      </main>
    </>
  );
}

/**
 * Prazos perdidos, clientes e projetos: toda aba usa. Disparado antes de saber
 * se o negócio existe, para correr junto com a consulta dele.
 */
async function loadSharedData(id: string) {
  const [, allClients, projects] = await Promise.all([
    // As abas mostram status, então a marcação de prazo perdido vem antes delas.
    syncMissedDeadlines(),
    // Todos os clientes, não só os deste negócio: a mesma pessoa costuma ser
    // cliente de mais de um. O select separa em dois grupos com a flag abaixo,
    // e escolher alguém sem vínculo faz a API criar o vínculo.
    prisma.client.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        color: true,
        businessLinks: { where: { businessId: id }, select: { id: true } },
      },
    }),
    prisma.project.findMany({
      where: { businessId: id },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, clientId: true, createdAt: true },
    }),
  ]);

  return {
    clients: allClients.map((c) => ({
      id: c.id,
      name: c.name,
      color: c.color,
      linked: c.businessLinks.length > 0,
    })),
    projectOptions: projects.map((p) => ({
      id: p.id,
      name: p.name,
      clientId: p.clientId,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}

function TabSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: 3 }, (_, i) => (
        <Card key={i} className="space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
          <Skeleton className="h-3 w-2/3" />
        </Card>
      ))}
    </div>
  );
}

async function BusinessTabContent({
  id,
  sp,
  tab,
  tabs,
  activeModules,
  shared,
}: {
  id: string;
  sp: Awaited<SearchParams>;
  tab: string | null;
  tabs: BusinessTab[];
  activeModules: ModuleType[];
  shared: ReturnType<typeof loadSharedData>;
}) {
  const { clients, projectOptions } = await shared;

  let content = null;

  if (tab === OVERVIEW_TAB) {
    // Só negócios com posts ou tarefas ligados ganham o card de cronograma —
    // o mesmo critério que faz o overview contar tarefas (PRODUCAO) e posts
    // (CRONOGRAMA). Decidido pelos módulos, as quatro consultas vão juntas.
    const showItems = activeModules.includes("PRODUCAO") || activeModules.includes("CRONOGRAMA");

    const [overview, { projects: projectCards }, allPosts, allTasks] = await Promise.all([
      getBusinessOverview(id, activeModules),
      getProjectsOverview(id),
      showItems
        ? prisma.contentPost.findMany({
            where: { businessId: id },
            orderBy: { publishDate: "asc" },
            select: postRecordSelect,
          })
        : [],
      showItems
        ? prisma.productionTask.findMany({
            where: { businessId: id },
            orderBy: { dueDate: "asc" },
            select: taskRecordSelect,
          })
        : [],
    ]);

    content = (
      <BusinessOverviewTab
        businessId={id}
        schedule={
          showItems ? (
            <Card>
              <CardTitle className="mb-3">Tarefas e posts</CardTitle>
              <ProjectItems
                businessId={id}
                posts={allPosts.map(toPostRecord)}
                tasks={allTasks.map(toTaskRecord)}
                clients={clients}
                projectOptions={projectOptions}
              />
            </Card>
          ) : null
        }
        overview={overview}
        // Só os que estão rolando — concluído e cancelado enchem a home.
        projects={projectCards.filter((p) => p.status === "EM_ANDAMENTO")}
        tabs={tabs.filter((t) => t.key !== OVERVIEW_TAB)}
      />
    );
  } else if (tab === "clientes") {
    const [overview, prospects] = await Promise.all([
      getClientsOverview(id, sp.status),
      getProspectsOverview(id),
    ]);
    content = <ClientesTab businessId={id} clients={overview} prospects={prospects} />;
  } else if (tab === "interno") {
    const [internalProjects, loosePosts, looseTasks, { projects: projectCards }] = await Promise.all([
      prisma.project.findMany({
        where: { businessId: id, isInternal: true },
        select: {
          id: true,
          name: true,
          description: true,
          status: true,
          startDate: true,
          endDate: true,
          contentPosts: {
            orderBy: { publishDate: "asc" },
            select: postRecordSelect,
          },
          productionTasks: {
            orderBy: { dueDate: "asc" },
            select: taskRecordSelect,
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.contentPost.findMany({
        where: { businessId: id, clientId: null, projectId: null },
        orderBy: { publishDate: "asc" },
        select: postRecordSelect,
      }),
      prisma.productionTask.findMany({
        where: { businessId: id, clientId: null, projectId: null },
        orderBy: { dueDate: "asc" },
        select: taskRecordSelect,
      }),
      // Mesmo grid da página /projetos, já filtrado neste negócio — inclui os
      // projetos de cliente, que a seção abaixo (só internos) não mostra.
      getProjectsOverview(id),
    ]);

    const projectsWithItems: ProjectWithItems[] = internalProjects.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      status: p.status,
      startDate: p.startDate ? p.startDate.toISOString() : null,
      endDate: p.endDate ? p.endDate.toISOString() : null,
      posts: p.contentPosts.map(toPostRecord),
      tasks: p.productionTasks.map(toTaskRecord),
    }));

    const sort: ProjectSort = projectSortOptions.includes(sp.sort as ProjectSort)
      ? (sp.sort as ProjectSort)
      : "prazo";
    const visibleCards = projectCards.filter((p) => {
      if (sp.status && p.status !== sp.status) return false;
      if (sp.scope === "interno" && !p.isInternal) return false;
      if (sp.scope === "cliente" && p.isInternal) return false;
      return true;
    });

    content = (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <CardTitle>
            Todos os projetos deste negócio
          </CardTitle>
          <ProjectFilterBar businesses={[]} showBusiness={false} />
          <ProjectGrid projects={visibleCards} sort={sort} showBusinessGroups={false} />
        </div>

        <ProjectsSection
          businessId={id}
          projects={projectsWithItems}
          clients={clients}
          projectOptions={projectOptions}
          loosePosts={loosePosts.map(toPostRecord)}
          looseTasks={looseTasks.map(toTaskRecord)}
        />
      </div>
    );
  } else if (tab === "calendario") {
    const today = todayUtc();
    const month = parseIntParam(sp.month, 1, 12) ?? today.getUTCMonth() + 1;
    const year = parseIntParam(sp.year, 1970, 2999) ?? today.getUTCFullYear();
    const { start, end } = getMonthRange(new Date(Date.UTC(year, month - 1, 1)));
    const clientFilter = sp.clientId || scopeClientFilter(sp.scope);

    const [posts, tasks] = await Promise.all([
      sp.itemType === "task"
        ? Promise.resolve([])
        : prisma.contentPost.findMany({
            where: {
              businessId: id,
              clientId: clientFilter,
              publishDate: { gte: start, lt: end },
            },
            select: postWithClientSelect,
          }),
      sp.itemType === "post"
        ? Promise.resolve([])
        : prisma.productionTask.findMany({
            where: {
              businessId: id,
              clientId: clientFilter,
              dueDate: { gte: start, lt: end },
            },
            select: taskWithClientSelect,
          }),
    ]);

    const items: CalendarItem[] = [
      ...posts
        .filter((p) => !sp.itemStatus || getKanbanColumn("post", p.status) === sp.itemStatus)
        .map((p) => ({
          id: p.id,
          kind: "post" as const,
          title: p.title,
          day: p.publishDate!.getUTCDate(),
          statusLabel: contentStatusLabels[p.status],
          statusColor: contentStatusColors[p.status],
          clientName: p.client?.name ?? null,
          clientColor: p.client ? getClientColor(p.client) : null,
          overdue: isPostOverdue(p),
          record: toPostRecord(p),
        })),
      ...tasks
        .filter((t) => !sp.itemStatus || getKanbanColumn("task", t.status) === sp.itemStatus)
        .map((t) => ({
          id: t.id,
          kind: "task" as const,
          title: t.title,
          day: t.dueDate!.getUTCDate(),
          statusLabel: productionStatusLabels[t.status],
          statusColor: productionStatusColors[t.status],
          clientName: t.client?.name ?? null,
          clientColor: t.client ? getClientColor(t.client) : null,
          overdue: isTaskOverdue(t),
          record: toTaskRecord(t),
        })),
    ];

    const postsByNetwork = posts.reduce<Record<string, number>>((acc, p) => {
      acc[p.network] = (acc[p.network] ?? 0) + 1;
      return acc;
    }, {});
    const postsByStatus = posts.reduce<Record<string, number>>((acc, p) => {
      acc[p.status] = (acc[p.status] ?? 0) + 1;
      return acc;
    }, {});

    content = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MonthPicker month={month} year={year} />
          <AceFilterBar clients={clients} />
        </div>
        <MonthlySummary
          postsByNetwork={postsByNetwork}
          postsByStatus={postsByStatus}
          totalPosts={posts.length}
          totalTasks={tasks.length}
        />
        <CalendarBoard
          businessId={id}
          month={month}
          year={year}
          items={items}
          clients={clients}
          projects={projectOptions}
        />
      </div>
    );
  } else if (tab === "kanban") {
    const clientFilter = sp.clientId || scopeClientFilter(sp.scope);

    const [posts, tasks] = await Promise.all([
      prisma.contentPost.findMany({
        where: { businessId: id, clientId: clientFilter },
        select: postWithClientSelect,
      }),
      prisma.productionTask.findMany({
        where: { businessId: id, clientId: clientFilter },
        select: taskWithClientSelect,
      }),
    ]);

    const items: KanbanItem[] = [
      ...posts.flatMap((p) => {
        const column = getKanbanColumn("post", p.status);
        if (!column) return [];
        return [{
          id: p.id,
          kind: "post" as const,
          title: p.title,
          typeLabel: postTypeLabels[p.type],
          clientName: p.client?.name ?? null,
          clientColor: p.client ? getClientColor(p.client) : null,
          date: p.publishDate ? p.publishDate.toISOString() : null,
          overdue: isPostOverdue(p),
          column,
          record: toPostRecord(p),
        }];
      }),
      ...tasks.flatMap((t) => {
        const column = getKanbanColumn("task", t.status);
        if (!column) return [];
        return [{
          id: t.id,
          kind: "task" as const,
          title: t.title,
          typeLabel: productionTypeLabels[t.type],
          clientName: t.client?.name ?? null,
          clientColor: t.client ? getClientColor(t.client) : null,
          date: t.dueDate ? t.dueDate.toISOString() : null,
          overdue: isTaskOverdue(t),
          column,
          record: toTaskRecord(t),
        }];
      }),
    ];

    content = (
      <div className="flex flex-col gap-4">
        <AceFilterBar clients={clients} showType={false} showStatus={false} />
        <KanbanBoard businessId={id} items={items} clients={clients} projects={projectOptions} />
      </div>
    );
  } else if (tab === "senhas") {
    const [rawCredentials, passwordOptions] = await Promise.all([
      prisma.businessCredential.findMany({
        where: { businessId: id },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          passwordEntry: {
            select: {
              id: true,
              name: true,
              login: true,
              password: true,
              url: true,
              category: true,
            },
          },
        },
      }),
      prisma.passwordEntry.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true, category: true },
      }),
    ]);

    const credentials = decryptCredentialLinks(rawCredentials);

    content = (
      <Card className="flex flex-col gap-3">
        <div className="flex items-start gap-2 rounded-lg border border-border bg-surface p-3 text-xs text-text-secondary">
          <Info size={16} className="mt-0.5 shrink-0" />
          <span>
            As senhas são as mesmas do cofre em{" "}
            <Link href="/senhas" className="font-medium underline">
              Senhas
            </Link>
            . Editar aqui altera lá também — é o mesmo registro.
          </span>
        </div>
        <CredentialsPanel
          endpoint={`/api/businesses/${id}/credentials`}
          initialCredentials={credentials}
          passwordOptions={passwordOptions}
          emptyLabel="Nenhuma credencial vinculada a este negócio."
          unlinkLabel="Desvincular do negócio"
        />
      </Card>
    );
  } else if (tab === "financeiro") {
    const { start, end } = getMonthRange(todayUtc());

    const [entradas, saidas, recent] = await Promise.all([
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { businessId: id, type: "ENTRADA", date: { gte: start, lt: end } },
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { businessId: id, type: "SAIDA", date: { gte: start, lt: end } },
      }),
      prisma.transaction.findMany({
        where: { businessId: id },
        orderBy: { date: "desc" },
        take: 10,
      }),
    ]);

    const totalIn = entradas._sum.amount ?? 0;
    const totalOut = saidas._sum.amount ?? 0;
    const saldo = totalIn - totalOut;

    content = (
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Entradas do mês" value={formatCurrencyBRL(totalIn)} />
          <StatCard label="Saídas do mês" value={formatCurrencyBRL(totalOut)} />
          <StatCard
            label="Saldo do mês"
            value={formatCurrencyBRL(saldo)}
            valueClassName={saldo >= 0 ? "text-success" : "text-danger"}
          />
        </div>

        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <CardTitle>Últimas transações</CardTitle>
            <Link href="/financeiro/transacoes" className="-my-2 py-2 text-xs font-medium text-accent-ink">
              Ver todas
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-text-secondary">
              Nenhuma transação vinculada a este negócio.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="text-text-primary">{t.name}</p>
                    <p className="text-xs text-text-secondary">
                      {formatDateBR(t.date)} · {transactionCategoryLabels[t.category]}
                    </p>
                  </div>
                  <span
                    className={
                      t.type === "ENTRADA"
                        ? "font-medium text-success"
                        : "font-medium text-danger"
                    }
                  >
                    {t.type === "ENTRADA" ? "+" : "−"}
                    {formatCurrencyBRL(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    );
  }

  return (
    content ?? (
      <p className="text-sm text-text-secondary">
        Nenhum módulo ligado neste negócio.{" "}
        <Link href={`/negocios/${id}/configuracoes`} className="font-medium text-accent-ink">
          Escolher os módulos
        </Link>
        .
      </p>
    )
  );
}
