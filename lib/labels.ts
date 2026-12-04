export const transactionCategoryLabels: Record<string, string> = {
  RECEITA_VENDA: "Receita de venda",
  CONTA_FIXA: "Conta fixa",
  ASSINATURA: "Assinatura",
  GASTO_PESSOAL: "Gasto pessoal",
  WEED: "Weed",
  GATOS: "Gatos",
  ALIMENTACAO: "Alimentação",
  CUSTO_OPERACIONAL: "Custo operacional",
  CARTAO_CREDITO: "Cartão de crédito",
  BELEZA: "Beleza e autocuidado",
  TRANSPORTE: "Transporte",
  IMPOSTO: "Impostos (DAS)",
  PRESENTES: "Presentes",
  PAGAMENTO_DIVIDA: "Pagamento de dívida",
  OUTRO: "Outro",
};

export const payMethodLabels: Record<string, string> = {
  CARTAO_CREDITO: "Cartão de crédito",
  PIX_DEBITO: "Pix/Débito",
  DINHEIRO: "Dinheiro",
  TRANSFERENCIA: "Transferência",
};

export const transactionTypeLabels: Record<string, string> = {
  ENTRADA: "Entrada",
  SAIDA: "Saída",
};

export const fixedBillTypeLabels: Record<string, string> = {
  ASSINATURA_PESSOAL: "Assinatura pessoal",
  ASSINATURA_TRABALHO: "Assinatura de trabalho",
  CONTA_CASA: "Conta da casa",
};

export const billStatusLabels: Record<string, string> = {
  PAGO: "Pago",
  PENDENTE: "Pendente",
  ATRASADO: "Atrasado",
};

export const financialStatusLabels: Record<string, string> = {
  EM_ABERTO: "Em aberto",
  PARCIAL: "Parcial",
  QUITADO: "Quitado",
};

export const mealTypeLabels: Record<string, string> = {
  CAFE_DA_MANHA: "Café da manhã",
  ALMOCO: "Almoço",
  JANTAR: "Janta",
  LANCHE: "Lanche",
};

export const taskTypeLabels: Record<string, string> = {
  ROTINA_NORMAL: "Rotina",
  ROTINA_FAXINA: "Faxina",
  AVULSA: "Avulsa",
};

export const projectStatusLabels: Record<string, string> = {
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDO: "Concluído",
  PAUSADO: "Pausado",
  CANCELADO: "Cancelado",
};

export const clientStatusLabels: Record<string, string> = {
  PROSPECT: "Prospect",
  ATIVO: "Ativo",
  PAUSADO: "Pausado",
  INATIVO: "Inativo",
};

export const prospectStageLabels: Record<string, string> = {
  NOVO_CONTATO: "Novo contato",
  CONTATO_FEITO: "Contato feito",
  PROPOSTA_ENVIADA: "Proposta enviada",
  NEGOCIACAO: "Negociação",
  GANHO: "Ganho",
  PERDIDO: "Perdido",
};

/** As quatro colunas do quadro — GANHO/PERDIDO tiram o cartão do quadro. */
export const prospectOpenStages = [
  "NOVO_CONTATO",
  "CONTATO_FEITO",
  "PROPOSTA_ENVIADA",
  "NEGOCIACAO",
] as const;

export const leadSourceLabels: Record<string, string> = {
  INDICACAO: "Indicação",
  PROSPECCAO_ATIVA: "Prospecção ativa",
  INSTAGRAM: "Instagram",
  SITE: "Site",
  EVENTO: "Evento",
  OUTRO: "Outro",
};

export const starsValues = ["UM", "DOIS", "TRES", "QUATRO", "CINCO"];

/**
 * Escala de humor do dia, do pior ao melhor. A posição é o que vale: o seletor
 * do /dia grava o emoji, e a revisão do mês lê a posição como nota de 1 a 5.
 */
export const moodScale = ["😔", "😕", "😐", "🙂", "😄"] as const;

/**
 * O nome de cada humor, na mesma ordem. O emoji sozinho não é lido por leitor
 * de tela de um jeito útil ("rosto pensativo"?) e nem todo mundo lê igual.
 */
export const moodLabels: Record<(typeof moodScale)[number], string> = {
  "😔": "Mal",
  "😕": "Meio pra baixo",
  "😐": "Neutra",
  "🙂": "Bem",
  "😄": "Ótima",
};

export const dayTypeLabels: Record<string, string> = {
  NORMAL: "Dia normal",
  FAXINA: "Dia de faxina",
};

export const energyLabels: Record<string, string> = {
  BAIXA: "Baixa",
  MEDIA: "Média",
  ALTA: "Alta",
};

export const blockLabels: Record<string, string> = {
  INICIO: "Início",
  FINALIZACAO: "Finalização",
  RESPONDER_PESSOAS: "Responder pessoas",
  EMOCIONAL: "Emocional",
  ENERGIA: "Energia",
};

export const executionLabels: Record<string, string> = {
  SIM: "Sim",
  PARCIAL: "Parcial",
  NAO: "Não",
};

export const qualityLabels: Record<string, string> = {
  BEM: "Bem",
  MAIS_OU_MENOS: "Mais ou menos",
  DESCUIDEI: "Descuidei",
};

export const recipeCategoryLabels: Record<string, string> = {
  CAFE_DA_MANHA: "Café da manhã",
  ALMOCO: "Almoço",
  JANTAR: "Janta",
  LANCHE: "Lanche",
  SOBREMESA: "Sobremesa",
  OUTRO: "Outro",
};

export const ingredientKindLabels: Record<string, string> = {
  PROTEINA: "Proteína",
  CARBOIDRATO: "Carboidrato",
  LEGUME_VERDURA: "Legume ou verdura",
  LATICINIO: "Laticínio",
  TEMPERO_BASICO: "Tempero e básico",
  OUTRO: "Outro",
};

/** Plural, para os grupos da despensa. */
export const ingredientKindGroupLabels: Record<string, string> = {
  PROTEINA: "Proteínas",
  CARBOIDRATO: "Carboidratos",
  LEGUME_VERDURA: "Legumes e verduras",
  LATICINIO: "Laticínios",
  TEMPERO_BASICO: "Temperos e básicos",
  OUTRO: "Sem tipo",
};

export const ingredientRoleLabels: Record<string, string> = {
  PRECISA: "Precisa",
  OPCAO: "Escolha um",
  OPCIONAL: "Se tiver",
};

export const bookStatusLabels: Record<string, string> = {
  QUERO_LER: "Quero ler",
  LENDO: "Lendo",
  LIDO: "Lido",
  PAUSADO: "Pausado",
  ABANDONADO: "Abandonado",
};

export const knowledgeTypeLabels: Record<string, string> = {
  VIDEO: "Vídeo",
  ARTIGO: "Artigo",
  CURSO: "Curso",
  PODCAST: "Podcast",
  POST: "Post",
  OUTRO: "Outro",
};

export const knowledgeStatusLabels: Record<string, string> = {
  QUERO_ESTUDAR: "Quero estudar",
  ESTUDANDO: "Estudando",
  ESTUDADO: "Estudado",
  PAUSADO: "Pausado",
  ABANDONADO: "Abandonado",
};

export const knowledgeAreaLabels: Record<string, string> = {
  MARKETING: "Marketing",
  PROGRAMACAO: "Programação",
  ESPIRITUALIDADE: "Espiritualidade",
  DESIGN: "Design",
  NEGOCIOS: "Negócios",
  SAUDE: "Saúde",
  OUTRO: "Outro",
};

export const ideaStatusLabels: Record<string, string> = {
  SOLTA: "Solta",
  EM_ANALISE: "Em análise",
  VIROU_PROJETO: "Virou projeto",
  ARQUIVADA: "Arquivada",
};

export const wishPriorityLabels: Record<string, string> = {
  ESSENCIAL: "Essencial",
  QUERO: "Quero muito",
  ALGUM_DIA: "Algum dia",
};

export const wishStatusLabels: Record<string, string> = {
  DESEJADO: "Desejado",
  COMPRADO: "Comprado",
  DESCARTADO: "Descartado",
};

export const wishCategoryLabels: Record<string, string> = {
  EQUIPAMENTO: "Equipamento",
  SOFTWARE: "Software e assinatura",
  CASA: "Casa",
  ROUPA: "Roupa e acessório",
  BELEZA: "Beleza",
  LIVRO_CURSO: "Livro e curso",
  PRESENTE: "Presente",
  VIAGEM: "Viagem",
  SAUDE: "Saúde",
  OUTRO: "Outro",
};

export const postTypeLabels: Record<string, string> = {
  STORY: "Story",
  REELS: "Reels",
  FEED_FOTO: "Feed foto",
  FEED_VIDEO: "Feed vídeo",
  CARROSSEL: "Carrossel",
};

export const socialNetworkLabels: Record<string, string> = {
  INSTAGRAM: "Instagram",
  TIKTOK: "TikTok",
  YOUTUBE: "YouTube",
  LINKEDIN: "LinkedIn",
  FACEBOOK: "Facebook",
  OUTRO: "Outro",
};

export const contentPilarLabels: Record<string, string> = {
  AUTORIDADE: "Autoridade",
  PROVA: "Prova",
  OFERTA: "Oferta",
  HUMANO: "Humano",
  CONVERSA: "Conversa",
};

export const contentStatusLabels: Record<string, string> = {
  PLANEJADO: "Planejado",
  EM_CRIACAO: "Em criação",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  APROVADO: "Aprovado",
  PUBLICADO: "Publicado",
  CANCELADO: "Cancelado",
  PRAZO_PERDIDO: "Prazo perdido",
};

export const productionTypeLabels: Record<string, string> = {
  EDICAO_VIDEO: "Edição de vídeo",
  CRIACAO_ARTE: "Criação de arte",
  SITE: "Site",
  FOTOGRAFIA: "Fotografia",
  COPY: "Copy",
  OUTRO: "Outro",
};

export const priorityLabels: Record<string, string> = {
  NORMAL: "Normal",
  URGENTE: "Urgente",
};

export const productionStatusLabels: Record<string, string> = {
  A_FAZER: "A fazer",
  EM_ANDAMENTO: "Em andamento",
  AGUARDANDO_APROVACAO: "Aguardando aprovação",
  CONCLUIDO: "Concluído",
  CANCELADO: "Cancelado",
  PRAZO_PERDIDO: "Prazo perdido",
};

export const orderStatusLabels: Record<string, string> = {
  PENDENTE: "Pendente",
  EM_PRODUCAO: "Em produção",
  PRONTO: "Pronto",
  ENVIADO: "Enviado",
  ENTREGUE: "Entregue",
  CANCELADO: "Cancelado",
};

export const collectionStatusLabels: Record<string, string> = {
  IDEIA: "Ideia",
  EM_DESENVOLVIMENTO: "Em desenvolvimento",
  PRONTA: "Pronta",
  LANCADA: "Lançada",
  ENCERRADA: "Encerrada",
};

export const passwordCategoryLabels: Record<string, string> = {
  REDES_SOCIAIS: "Redes sociais",
  TRABALHO: "Trabalho",
  FINANCEIRO: "Financeiro",
  STREAMING: "Streaming",
  FERRAMENTAS: "Ferramentas",
  OUTRO: "Outro",
};

/** Status em que a meta saiu do ciclo e vira histórico. */
export const closedMeasuredGoalStatuses = ["CONCLUIDO", "NAO_ATINGIDO", "CANCELADO"];

export const measuredGoalStatusLabels: Record<string, string> = {
  NAO_INICIADO: "Não iniciado",
  EM_ANDAMENTO: "Em andamento",
  CONCLUIDO: "Concluído",
  NAO_ATINGIDO: "Não atingido",
  PAUSADO: "Pausado",
  CANCELADO: "Cancelado",
};

export const moodboardTypeLabels: Record<string, string> = {
  IMAGEM: "Imagem",
  PALAVRA: "Palavra",
  FRASE: "Frase",
};

export const eventCategoryLabels: Record<string, string> = {
  PESSOAL: "Pessoal",
  TAROT: "Tarot",
  ACE: "Ace",
  CREATIVE: "Creative",
  SAUDE: "Saúde",
  ESPIRITUAL: "Espiritual",
  OUTRO: "Outro",
};

export const syncStatusLabels: Record<string, string> = {
  PENDENTE: "Aguardando sincronização",
  SINCRONIZADO: "Sincronizado com o Google",
  ERRO: "Erro ao sincronizar",
};

// ------------------------------------------------------------------- beleza
export const routineTimeLabels: Record<string, string> = {
  MANHA: "Manhã",
  NOITE: "Noite",
  QUALQUER: "Qualquer hora",
};

export const careTypeLabels: Record<string, string> = {
  UNHAS: "Unhas",
  CABELO: "Cabelo",
  DEPILACAO: "Depilação",
  SOBRANCELHA: "Sobrancelha",
  ESTETICA: "Estética",
  MASSAGEM: "Massagem",
  OUTRO: "Outro",
};

export const productCategoryLabels: Record<string, string> = {
  SKINCARE_LIMPEZA: "Skincare · limpeza",
  SKINCARE_TRATAMENTO: "Skincare · tratamento",
  SKINCARE_HIDRATACAO: "Skincare · hidratação",
  SKINCARE_PROTECAO: "Skincare · proteção",
  CABELO_SHAMPOO: "Cabelo · shampoo",
  CABELO_CONDICIONADOR: "Cabelo · condicionador",
  CABELO_MASCARA: "Cabelo · máscara",
  CABELO_FINALIZADOR: "Cabelo · finalizador",
  CORPO: "Corpo",
  MAQUIAGEM: "Maquiagem",
  UNHAS: "Unhas",
  OUTRO: "Outro",
};

export const documentTypeLabels: Record<string, string> = {
  LINK: "Link",
  DRIVE: "Drive",
  FIGMA: "Figma",
  BRIEFING: "Briefing",
  CONTRATO: "Contrato",
  OUTRO: "Outro",
};

export const documentTypeColors: Record<string, string> = {
  LINK: "#6366F1",
  DRIVE: "#059669",
  FIGMA: "#DB2777",
  BRIEFING: "#D97706",
  CONTRATO: "#DC2626",
  OUTRO: "#6B7280",
};

export const devLogKindLabels: Record<string, string> = {
  FUNCIONALIDADE: "Funcionalidade",
  MELHORIA: "Melhoria",
  CORRECAO: "Correção",
  LANCAMENTO: "Lançamento",
  DECISAO: "Decisão",
  NOTA: "Nota",
};

export const devLogKindColors: Record<string, string> = {
  FUNCIONALIDADE: "#6366F1",
  MELHORIA: "#0891B2",
  CORRECAO: "#DC2626",
  LANCAMENTO: "#059669",
  DECISAO: "#D97706",
  NOTA: "#6B7280",
};

export const productCostKindLabels: Record<string, string> = {
  MATERIAL: "Material",
  IMPRESSAO: "Impressão",
  EMBALAGEM: "Embalagem",
  MAO_DE_OBRA: "Mão de obra",
  FRETE: "Frete",
  TAXA: "Taxa",
  OUTRO: "Outro",
};

export const productCostModeLabels: Record<string, string> = {
  FIXO: "R$ por unidade",
  PERCENTUAL: "% do preço de venda",
  TEMPO: "minutos × valor/hora",
  INSUMO: "insumo da biblioteca",
};

export const cycleFlowLabels: Record<string, string> = {
  BORRIFO: "Borrifo",
  LEVE: "Leve",
  MODERADO: "Moderado",
  INTENSO: "Intenso",
};

export const cycleSymptomLabels: Record<string, string> = {
  COLICA: "Cólica",
  DOR_CABECA: "Dor de cabeça",
  INCHACO: "Inchaço",
  SENSIBILIDADE_MAMAS: "Sensibilidade nas mamas",
  ACNE: "Acne",
  CANSACO: "Cansaço",
  ENJOO: "Enjoo",
  DOR_COSTAS: "Dor nas costas",
  INSONIA: "Insônia",
  APETITE_AUMENTADO: "Apetite aumentado",
  LIBIDO_ALTA: "Libido alta",
  OUTRO: "Outro",
};

export const cycleMoodLabels: Record<string, string> = {
  OTIMO: "Ótimo",
  BEM: "Bem",
  NORMAL: "Normal",
  IRRITADA: "Irritada",
  SENSIVEL: "Sensível",
  ANSIOSA: "Ansiosa",
  TRISTE: "Triste",
};

export const cyclePhaseLabels: Record<string, string> = {
  MENSTRUAL: "Menstrual",
  FOLICULAR: "Folicular",
  OVULATORIA: "Ovulatória",
  LUTEA: "Lútea",
};

export const goalTermLabels: Record<string, string> = {
  JA: "Já",
  CURTO_PRAZO: "Curto prazo",
  MEDIO_PRAZO: "Médio prazo",
  LONGO_PRAZO: "Longo prazo",
};

export const pillarStatusLabels: Record<string, string> = {
  ATIVO: "Ativo",
  PAUSADO: "Pausado",
};

export const pillarKindLabels: Record<string, string> = {
  PESSOAL: "Pessoal",
  NEGOCIO: "Negócio",
};
