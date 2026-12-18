import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { donePostStatuses, doneTaskStatuses } from "@/lib/ace-shared";
import { addUtcDays, toDateInputValue, todayUtc } from "@/lib/utils";
import {
  contentStatusLabels,
  postTypeLabels,
  priorityLabels,
  productionStatusLabels,
  productionTypeLabels,
  projectStatusLabels,
  socialNetworkLabels,
} from "@/lib/labels";
import { contentStatusColors, productionStatusColors } from "@/lib/ace-shared";
import type { ProjectItem } from "@/components/modules/projetos/ProjectCalendar";
import { getWeekStart } from "@/lib/cardapio";

// Server-only: importa "@/lib/prisma", então nunca pode ser importado de um
// componente "use client" — veja "@/lib/projects-shared" para a parte client-safe.
export * from "@/lib/projects-shared";

import type { ProjectCard, ProjectsOverview } from "@/lib/projects-shared";

/**
 * Projetos em andamento de todos os negócios, só o básico pra ligar uma
 * tarefa a um projeto (painel da tarefa do dia). Cacheada pelo mesmo motivo
 * que getActiveBusinesses. Invalidada em app/api/projects/route.ts e
 * app/api/projects/[id]/route.ts.
 */
export const getActiveProjectsLookup = unstable_cache(
  async () =>
    prisma.project.findMany({
      where: { status: "EM_ANDAMENTO" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, businessId: true },
    }),
  ["active-projects-lookup"],
  { tags: ["projects-active"] },
);

/**
 * Alimenta a página /projetos e a aba Projetos do negócio.
 *
 * Uma consulta só, com os itens de cada projeto embutidos: contar tarefas
 * projeto a projeto seria um N+1 que cresce junto com a lista.
 */
export async function getProjectsOverview(
  businessId?: string,
): Promise<ProjectsOverview> {
  const today = todayUtc();
  const weekStart = getWeekStart(today);
  const weekEnd = addUtcDays(weekStart, 7);

  const projects = await prisma.project.findMany({
    where: businessId ? { businessId } : undefined,
    select: {
      id: true,
      name: true,
      description: true,
      status: true,
      isInternal: true,
      startDate: true,
      endDate: true,
      businessId: true,
      business: { select: { name: true, color: true } },
      client: { select: { id: true, name: true } },
      productionTasks: { select: { status: true, dueDate: true } },
      contentPosts: { select: { status: true, publishDate: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  let pendingTasks = 0;
  let dueThisWeek = 0;
  let missedItems = 0;

  const cards: ProjectCard[] = projects.map((project) => {
    // Posts e tarefas de produção contam junto: é o que a tela do projeto lista.
    const items = [
      ...project.productionTasks.map((t) => ({
        date: t.dueDate,
        done: doneTaskStatuses.includes(t.status),
        missed: t.status === "PRAZO_PERDIDO",
      })),
      ...project.contentPosts.map((p) => ({
        date: p.publishDate,
        done: donePostStatuses.includes(p.status),
        missed: p.status === "PRAZO_PERDIDO",
      })),
    ];

    const total = items.length;
    const doneCount = items.filter((i) => i.done).length;
    // "Prazo perdido" fica de fora do que está pendente e do que está
    // atrasado: é um story que passou há mais de uma semana e quase nunca vai
    // ser feito. Contado junto, um único item esquecido deixava o projeto
    // "atrasado" para sempre — chegou a 17 de 17 projetos ativos. Ele ganha a
    // contagem própria (`missedItems`) para ela decidir o que fazer com eles.
    const open = items.filter((i) => !i.done && !i.missed);
    const missed = items.filter((i) => !i.done && i.missed).length;
    const active = project.status === "EM_ANDAMENTO";

    const openDates = open
      .map((i) => i.date)
      .filter((d): d is Date => d !== null)
      .sort((a, b) => a.getTime() - b.getTime());

    const nextDeadline = openDates[0] ?? null;
    // Concluído, pausado ou cancelado não está "atrasado", mesmo com item velho.
    const overdue = active && openDates.some((d) => d.getTime() < today.getTime());

    pendingTasks += open.length;
    if (active) missedItems += missed;
    dueThisWeek += openDates.filter(
      (d) => d.getTime() >= weekStart.getTime() && d.getTime() < weekEnd.getTime(),
    ).length;

    return {
      id: project.id,
      name: project.name,
      status: project.status,
      isInternal: project.isInternal,
      businessId: project.businessId,
      businessName: project.business.name,
      businessColor: project.business.color,
      clientName: project.client?.name ?? null,
      description: project.description,
      startDate: project.startDate ? project.startDate.toISOString() : null,
      endDate: project.endDate ? project.endDate.toISOString() : null,
      clientId: project.client?.id ?? null,
      totalItems: total,
      doneItems: doneCount,
      // Projeto sem nenhum item fica em 0% em vez de dividir por zero.
      progress: total === 0 ? 0 : Math.round((doneCount / total) * 100),
      nextDeadline: nextDeadline ? nextDeadline.toISOString() : null,
      overdue,
      missedItems: missed,
    };
  });

  return {
    projects: cards,
    summary: {
      activeProjects: cards.filter((p) => p.status === "EM_ANDAMENTO").length,
      pendingTasks,
      dueThisWeek,
      overdueProjects: cards.filter((p) => p.overdue).length,
      missedItems,
    },
  };
}

/**
 * Itens do calendário geral: tarefas e posts dos projetos informados, mais o
 * fim de cada projeto. Já vêm no formato do calendário, com o projeto de origem.
 */
export async function getProjectsCalendarItems(
  projects: ProjectCard[],
): Promise<ProjectItem[]> {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const ids = [...byId.keys()];
  if (ids.length === 0) return [];

  const [tasks, posts] = await Promise.all([
    prisma.productionTask.findMany({
      where: { projectId: { in: ids } },
      select: {
        id: true, title: true, type: true, status: true,
        dueDate: true, completedAt: true, projectId: true,
        description: true, priority: true, estimateMinutes: true, notes: true,
        subtasks: { select: { done: true } },
      },
    }),
    prisma.contentPost.findMany({
      where: { projectId: { in: ids } },
      select: {
        id: true, title: true, type: true, status: true,
        publishDate: true, completedAt: true, projectId: true,
        network: true, caption: true, notes: true,
      },
    }),
  ]);

  const contextOf = (projectId: string | null) => {
    const p = projectId ? byId.get(projectId) : undefined;
    if (!p) return undefined;
    return {
      projectName: p.name,
      businessName: p.businessName,
      color: p.businessColor,
      href: `/negocios/${p.businessId}/projetos/${p.id}`,
    };
  };
  const day = (d: Date | null) => (d ? toDateInputValue(d) : null);

  const items: ProjectItem[] = [
    ...tasks.map<ProjectItem>((t) => ({
      key: `task-${t.id}`,
      kind: "task",
      id: t.id,
      title: t.title,
      typeLabel: productionTypeLabels[t.type] ?? t.type,
      statusLabel: productionStatusLabels[t.status] ?? t.status,
      statusColor: productionStatusColors[t.status] ?? "",
      date: day(t.dueDate),
      finishedOn: day(t.completedAt),
      done: doneTaskStatuses.includes(t.status),
      missed: t.status === "PRAZO_PERDIDO",
      steps: t.subtasks.length
        ? { done: t.subtasks.filter((s) => s.done).length, total: t.subtasks.length }
        : undefined,
      detail: {
        priorityLabel: priorityLabels[t.priority] ?? t.priority,
        description: t.description,
        notes: t.notes,
        estimateMinutes: t.estimateMinutes,
      },
      context: contextOf(t.projectId),
    })),
    ...posts.map<ProjectItem>((p) => ({
      key: `post-${p.id}`,
      kind: "post",
      id: p.id,
      title: p.title,
      typeLabel: postTypeLabels[p.type] ?? p.type,
      postType: p.type,
      statusLabel: contentStatusLabels[p.status] ?? p.status,
      statusColor: contentStatusColors[p.status] ?? "",
      date: day(p.publishDate),
      finishedOn: day(p.completedAt),
      done: donePostStatuses.includes(p.status),
      missed: p.status === "PRAZO_PERDIDO",
      detail: {
        networkLabel: socialNetworkLabels[p.network] ?? p.network,
        description: p.caption,
        notes: p.notes,
      },
      context: contextOf(p.projectId),
    })),
    // Fim do projeto, só dos que ainda estão rolando.
    ...projects
      .filter((p) => p.endDate && p.status !== "CONCLUIDO" && p.status !== "CANCELADO")
      .map<ProjectItem>((p) => ({
        key: `project-${p.id}`,
        kind: "project",
        id: p.id,
        title: p.name,
        typeLabel: "Projeto",
        statusLabel: projectStatusLabels[p.status] ?? p.status,
        statusColor: "bg-surface border border-border text-text-primary",
        date: toDateInputValue(p.endDate!),
        finishedOn: null,
        done: false,
        detail: {
          description: p.description,
          clientName: p.isInternal ? null : p.clientName,
          startDate: p.startDate ? p.startDate.slice(0, 10) : null,
          itemsDone: p.totalItems ? { done: p.doneItems, total: p.totalItems } : undefined,
        },
        context: contextOf(p.id),
      })),
  ];

  return items.filter((i) => i.date);
}
