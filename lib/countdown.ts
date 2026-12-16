/**
 * Contagem regressiva de lançamento: a partir da data da celebração (Sabbat,
 * dia de orixá, data comemorativa) monta as tarefas de preparo para trás.
 *
 * Duas âncoras: a maioria das etapas conta a partir do dia em que a coleção
 * entra no ar (por padrão 2 semanas antes da data; 1 mês para quem precisa de
 * encomenda de terreiro), e as de encomenda contam a partir da própria data.
 * Fica fora do servidor de propósito: a modal calcula as datas na tela, antes
 * de gravar, para dar para conferir e ajustar.
 */

export type CountdownKind = "completa" | "capsula" | "terreiro" | "kit";

type Step = {
  title: string;
  /** Dias antes da âncora. */
  days: number;
  anchor: "noAr" | "data";
  type: "OUTRO" | "FOTOGRAFIA" | "CRIACAO_ARTE";
  /** O próprio lançamento: quem já tem a tarefa de "no ar" pode tirar. */
  launch?: boolean;
};

export const countdownKinds: Record<
  CountdownKind,
  { label: string; noArDays: number; steps: Step[] }
> = {
  completa: {
    label: "Coleção completa (Sabbat)",
    noArDays: 14,
    steps: [
      { title: "Definir peças e moodboard", days: 42, anchor: "noAr", type: "OUTRO" },
      { title: "Comprar materiais", days: 35, anchor: "noAr", type: "OUTRO" },
      { title: "Produzir as peças", days: 21, anchor: "noAr", type: "OUTRO" },
      { title: "Fotografar a coleção", days: 10, anchor: "noAr", type: "FOTOGRAFIA" },
      { title: "Montar a campanha e as artes", days: 4, anchor: "noAr", type: "CRIACAO_ARTE" },
      { title: "Teaser nos stories", days: 2, anchor: "noAr", type: "CRIACAO_ARTE" },
      { title: "Coleção no ar", days: 0, anchor: "noAr", type: "OUTRO", launch: true },
    ],
  },
  capsula: {
    label: "Cápsula (1 a 3 peças)",
    noArDays: 14,
    steps: [
      { title: "Definir as peças", days: 21, anchor: "noAr", type: "OUTRO" },
      { title: "Produzir as peças", days: 11, anchor: "noAr", type: "OUTRO" },
      { title: "Fotografar", days: 6, anchor: "noAr", type: "FOTOGRAFIA" },
      { title: "Fazer as 3 artes", days: 3, anchor: "noAr", type: "CRIACAO_ARTE" },
      { title: "Cápsula no ar", days: 0, anchor: "noAr", type: "OUTRO", launch: true },
    ],
  },
  terreiro: {
    label: "Cápsula + encomendas de terreiro",
    noArDays: 30,
    steps: [
      { title: "Definir as peças", days: 21, anchor: "noAr", type: "OUTRO" },
      { title: "Produzir as peças", days: 11, anchor: "noAr", type: "OUTRO" },
      { title: "Fotografar", days: 6, anchor: "noAr", type: "FOTOGRAFIA" },
      { title: "Fazer as 3 artes", days: 3, anchor: "noAr", type: "CRIACAO_ARTE" },
      { title: "Avisar os terreiros parceiros", days: 1, anchor: "noAr", type: "OUTRO" },
      { title: "Cápsula no ar e encomendas abertas", days: 0, anchor: "noAr", type: "OUTRO", launch: true },
      { title: "Fechar as encomendas de terreiro", days: 10, anchor: "data", type: "OUTRO" },
      { title: "Entregar as encomendas", days: 3, anchor: "data", type: "OUTRO" },
    ],
  },
  kit: {
    label: "Kit",
    noArDays: 14,
    steps: [
      { title: "Montar o kit", days: 14, anchor: "noAr", type: "OUTRO" },
      { title: "Fotografar", days: 6, anchor: "noAr", type: "FOTOGRAFIA" },
      { title: "Fazer as 3 artes", days: 3, anchor: "noAr", type: "CRIACAO_ARTE" },
      { title: "Kit no ar", days: 0, anchor: "noAr", type: "OUTRO", launch: true },
    ],
  },
};

export type CountdownTask = {
  title: string;
  /** "YYYY-MM-DD". */
  dueDate: string;
  type: Step["type"];
  launch: boolean;
};

function minusDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * As tarefas da contagem, em ordem de data. `date` é a celebração e
 * `noArDays` quantos dias antes dela a coleção entra no ar.
 */
export function buildCountdown(
  kind: CountdownKind,
  name: string,
  date: string,
  noArDays = countdownKinds[kind].noArDays,
): CountdownTask[] {
  const noAr = minusDays(date, noArDays);
  return countdownKinds[kind].steps
    .map((s) => ({
      title: `${s.title} — ${name.trim()}`,
      dueDate: minusDays(s.anchor === "noAr" ? noAr : date, s.days),
      type: s.type,
      launch: !!s.launch,
    }))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
