export type KnowledgeLevel = "beginner" | "intermediate" | "advanced";

export type MacroCategory =
  | "domestic"
  | "global"
  | "inflation"
  | "realestate"
  | "bok"
  | "fed";

export interface IndicatorPoint {
  date: string;
  value: number;
}

export interface SecondarySeries {
  name: string;
  unit: string;
  history: IndicatorPoint[];
}

export interface MacroIndicator {
  id: string;
  name: string;
  value: string;
  unit: string;
  change: string;
  trend: "up" | "down" | "flat";
  date: string;
  source: "ECOS" | "FALLBACK";
  description: string;
  history: IndicatorPoint[];
  secondarySeries?: SecondarySeries;
}

export interface IndicatorsResponse {
  indicators: MacroIndicator[];
  source: "ECOS" | "FALLBACK";
  updatedAt: string;
  notice?: string;
}

export interface SectorImpact {
  sector: string;
  direction: "상승/확대" | "하락/위축" | "중립/혼조";
  detail: string;
}

export interface EconomicDiagramSpec {
  type:
    | "supply-demand"
    | "is-lm"
    | "ad-as"
    | "phillips"
    | "uip"
    | "pass-through"
    | "taylor"
    | "yield-curve"
    | "mundell-fleming"
    | "solow";
  shiftedCurve:
    | "demand"
    | "supply"
    | "is"
    | "lm"
    | "ad"
    | "as"
    | "pc"
    | "uip"
    | "import-price"
    | "taylor"
    | "yield"
    | "bp"
    | "tfp";
  shiftDirection: "right" | "left";
  caption: string;
}

export interface LevelAnalysis {
  summary: string;
  transmissionSteps: string[];
  rippleEffectDetail: string;
  sectorImpacts?: SectorImpact[];
  historicalCase: {
    title: string;
    period: string;
    description: string;
    outcome: string;
  };
  globalHistoricalCase?: {
    country: string;
    title: string;
    period: string;
    description: string;
    outcome: string;
  };
  economicTheory: {
    name: string;
    explanation: string;
    diagram?: EconomicDiagramSpec;
    secondaryDiagram?: EconomicDiagramSpec;
  };
  policyInterpretation: {
    actor: string;
    intent: string;
    sideEffects: string;
    criticalFacts?: string;
    sources?: string[];
  };
}

export interface MultiLevelAnalysisResult {
  headline: string;
  keywords: string[];
  sentiment: "긍정적" | "중립적" | "부정적" | "복합적";
  levels: Record<KnowledgeLevel, LevelAnalysis>;
}

export interface AnalysisHistoryItem {
  id: string;
  createdAt: string;
  category?: MacroCategory;
  newsText: string;
  indicatorsSnapshot: MacroIndicator[];
  result: MultiLevelAnalysisResult;
  mode: "LIVE" | "DEMO";
}

export interface SampleNewsItem {
  id: string;
  macroCategory: MacroCategory;
  category: string;
  title: string;
  content: string;
}
