import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  CalendarX,
  ChevronRight,
  FileText,
  FolderKanban,
  ListTodo,
  Package,
  Users,
  Wallet,
} from "lucide-react";
import { Card, CardTitle, StatCard } from "@/components/ui";
import { BusinessGoalsCard } from "./BusinessGoalsCard";
import { BusinessProjectsCard } from "./BusinessProjectsCard";
import { cn, formatCurrencyBRL, formatDateBR } from "@/lib/utils";
import { transactionCategoryLabels } from "@/lib/labels";
import type { BusinessOverview } from "@/lib/business-overview";
import type { ProjectCard } from "@/lib/projects-shared";

const kindLabels: Record<string, string> = {
  post: "Post",
  task: "Tarefa",
  order: "Pedido",
};

const kindIcons: Record<string, typeof FileText> = {
  post: FileText,
  task: ListTodo,
  order: Package,
};

/**
 * O que ficou sem fazer: tarefas e posts que passaram de uma semana do prazo,
 * por mês em que deveriam ter saído. Vira uma linha que abre o gráfico — um
 * card inteiro para uma barra só era espaço demais na home. Barras em CSS,
 * sem biblioteca: são seis números.
 */
function MissedChart({ missed }: { missed: NonNullable<BusinessOverview["missed"]> }) {
  const max = Math.max(1, ...missed.months.map((m) => m.tasks + m.posts));

  return (
    <Card className="py-3">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-text-secondary hover:text-text-primary">
          <CalendarX size={15} className="shrink-0" />
          <span>
            <span className="font-medium text-text-primary">{missed.total}</span>{" "}
            {missed.total === 1 ? "prazo perdido" : "prazos perdidos"} nos últimos 6 meses
          </span>
          <ChevronRight size={14} className="transition-transform group-open:rotate-90" />
        </summary>

        <div className="mt-4 flex flex-col gap-3">
          <div className="flex h-28 items-end gap-3" role="img" aria-label="Prazos perdidos por mês">
            {missed.months.map((m) => {
              const total = m.tasks + m.posts;
              return (
                <div
                  key={m.label}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                  title={`${m.label}: ${m.posts} posts, ${m.tasks} tarefas`}
                >
                  <span className="text-xs text-text-secondary">{total > 0 ? total : ""}</span>
                  <div
                    className="flex w-full max-w-10 flex-col justify-end overflow-hidden rounded-t-md"
                    style={{ height: `${(total / max) * 80}%` }}
                  >
                    <div className="bg-red-500" style={{ flexGrow: m.posts }} />
                    <div className="bg-red-300" style={{ flexGrow: m.tasks }} />
                  </div>
                  <span className="text-xs capitalize text-text-secondary">{m.label}</span>
                </div>
              );
            })}
          </div>
          <div className="flex gap-4 text-xs text-text-secondary">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-red-500" /> Posts
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-red-300" /> Tarefas
            </span>
          </div>
        </div>
      </details>
    </Card>
  );
}

/**
 * Home do negócio: o resumo de tudo antes de entrar nas abas de trabalho.
 * Cada bloco só aparece se o módulo correspondente estiver ligado — um negócio
 * só de loja não precisa ver card de cronograma vazio.
 */
export function BusinessOverviewTab({
  businessId,
  overview,
  projects,
  clientColors,
  schedule,
}: {
  businessId: string;
  /** Card de tarefas e posts (atrasados + próximos 7 dias), já montado pela página. */
  schedule?: React.ReactNode;
  overview: BusinessOverview;
  projects: ProjectCard[];
  clientColors: Record<string, string | null>;
}) {
  const { stats, deadlines, overdueCount, missed, recentTransactions, vision } = overview;

  // Com o card de tarefas e posts, ele já mostra o que vence; aqui sobram só os
  // pedidos. Sem ele (negócio sem cronograma nem produção), a lista é tudo.
  const deadlineList = schedule ? deadlines.filter((d) => d.kind === "order") : deadlines;
  const deadlineAnchor = schedule ? "tarefas-e-posts" : "proximos-prazos";

  const cards = [
    {
      label: "Atrasados",
      value: overdueCount,
      icon: <AlertTriangle size={16} className={overdueCount > 0 ? "text-danger" : "text-text-secondary"} />,
      valueClassName: overdueCount > 0 ? "text-danger" : undefined,
      href: overdueCount > 0 ? `#${deadlineAnchor}` : undefined,
    },
    stats.openTasks !== null && {
      label: "Tarefas em aberto",
      value: stats.openTasks,
      icon: <ListTodo size={16} className="text-text-secondary" />,
    },
    stats.plannedPosts !== null && {
      label: "Posts a publicar",
      value: stats.plannedPosts,
      icon: <FileText size={16} className="text-text-secondary" />,
    },
    stats.openOrders !== null && {
      label: "Pedidos em aberto",
      value: stats.openOrders,
      icon: <Package size={16} className="text-text-secondary" />,
    },
    stats.activeProjects !== null && {
      label: "Projetos ativos",
      value: stats.activeProjects,
      icon: <FolderKanban size={16} className="text-text-secondary" />,
    },
    stats.activeClients !== null && {
      label: "Clientes ativos",
      value: stats.activeClients,
      icon: <Users size={16} className="text-text-secondary" />,
    },
    stats.monthBalance !== null && {
      label: "Saldo do mês",
      value: formatCurrencyBRL(stats.monthBalance),
      icon: <Wallet size={16} className="text-text-secondary" />,
      valueClassName: stats.monthBalance >= 0 ? "text-success" : "text-danger",
    },
  ].filter(Boolean) as {
    label: string;
    value: string | number;
    icon: React.ReactNode;
    valueClassName?: string;
    href?: string;
  }[];

  const showProjects = projects.length > 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Os números de bater o olho vêm primeiro; o atrasado substitui o aviso
          vermelho que repetia a mesma conta. */}
      {/* No celular, uma fileira só que rola para o lado: em grade, seis números
          ocupavam a tela inteira e empurravam as tarefas para baixo. */}
      <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 *:w-36 *:shrink-0 *:snap-start sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] sm:overflow-visible sm:px-0 sm:pb-0 sm:*:w-auto">
        {cards.map((card) => {
          const stat = (
            <StatCard
              label={card.label}
              value={card.value}
              icon={card.icon}
              valueClassName={card.valueClassName}
              className={cn(
                "h-full",
                card.href && "border-danger/30 transition-colors group-hover:bg-hover",
              )}
            />
          );
          return card.href ? (
            <a key={card.label} href={card.href} className="group block rounded-xl">
              {stat}
            </a>
          ) : (
            <div key={card.label}>{stat}</div>
          );
        })}
      </div>

      {schedule && (
        <div id="tarefas-e-posts" className="scroll-mt-20">
          {schedule}
        </div>
      )}

      {(deadlineList.length > 0 || !schedule) && (
        <Card id="proximos-prazos" className="flex scroll-mt-20 flex-col gap-3">
          <CardTitle className="flex items-center gap-2">
            <CalendarClock size={15} className="text-text-secondary" />
            {schedule ? "Pedidos com prazo" : "Próximos prazos"}
          </CardTitle>
          {deadlineList.length === 0 ? (
            <p className="text-sm text-text-secondary">
              Nada atrasado nem com prazo nos próximos 7 dias.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {deadlineList.map((item) => {
                const Icon = kindIcons[item.kind] ?? ListTodo;
                return (
                  <li
                    key={`${item.kind}-${item.id}`}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon size={14} className="shrink-0 text-text-secondary" />
                      <div className="min-w-0">
                        <p className="truncate text-text-primary">{item.title}</p>
                        <p className="text-xs text-text-secondary">
                          {kindLabels[item.kind]}
                          {item.subtitle && item.subtitle !== kindLabels[item.kind] &&
                            ` · ${item.subtitle}`}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 whitespace-nowrap text-xs",
                        item.overdue ? "font-medium text-danger" : "text-text-secondary",
                      )}
                    >
                      {formatDateBR(new Date(item.date))}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}

      {missed && missed.total > 0 && <MissedChart missed={missed} />}

      <div className={cn("grid items-start gap-4", showProjects && "lg:grid-cols-2")}>
        {showProjects && (
          <BusinessProjectsCard
            businessId={businessId}
            projects={projects}
            clientColors={clientColors}
          />
        )}
        <BusinessGoalsCard businessId={businessId} vision={vision} />
      </div>

      {recentTransactions.length > 0 && (
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <CardTitle>Últimas transações</CardTitle>
            <Link
              href={`/negocios/${businessId}?tab=financeiro`}
              className="-my-2 py-2 text-xs font-medium text-accent-ink hover:underline"
            >
              Ver financeiro
            </Link>
          </div>
          <ul className="flex flex-col gap-2">
            {recentTransactions.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-text-primary">{t.name}</p>
                  <p className="text-xs text-text-secondary">
                    {formatDateBR(new Date(t.date))} ·{" "}
                    {transactionCategoryLabels[t.category] ?? t.category}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 font-medium",
                    t.type === "ENTRADA" ? "text-success" : "text-danger",
                  )}
                >
                  {t.type === "ENTRADA" ? "+" : "−"}
                  {formatCurrencyBRL(t.amount)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
