// Types for nawala checker

export type DomainStatus = "active" | "blocked" | "clean" | "checking" | "inactive";
export type CheckFrequency = "1h" | "6h" | "12h" | "24h" | "manual";

export interface ISPResult {
  isp: string;
  ispKey: string;
  blocked: boolean;
  resolvedIPs: string[];
  responseTime: number;
  error: string | null;
  method: string;
}

export interface Domain {
  id: string;
  domain: string;
  status: DomainStatus;
  frequency: CheckFrequency;
  enabled: boolean;
  addedAt: string;
  lastCheck: string;
  blockedBy: ISPResult[];
  cleanIPs: string[];
  totalChecks: number;
  blockCount: number;
}

export interface CheckHistory {
  id: string;
  domain: string;
  checkedAt: string;
  status: DomainStatus;
  blockedISPs: string[];
  responseTime: number;
}

export interface DashboardStats {
  totalDomains: number;
  activeDomains: number;
  blockedDomains: number;
  cleanDomains: number;
  totalChecksToday: number;
  blockRate: number;
}

// Chart data for the last 7 days (will be dynamic later)
export const weeklyCheckData = [
  { day: "Sen", clean: 45, blocked: 12 },
  { day: "Sel", clean: 52, blocked: 8 },
  { day: "Rab", clean: 48, blocked: 15 },
  { day: "Kam", clean: 50, blocked: 10 },
  { day: "Jum", clean: 55, blocked: 7 },
  { day: "Sab", clean: 40, blocked: 18 },
  { day: "Min", clean: 35, blocked: 14 },
];

export const ISP_NAMES = [
  "Telkomsel", "IndiHome", "Indosat", "XL Axiata", "Tri (3)",
  "Smartfren", "Biznet", "MyRepublic", "FirstMedia", "CBN",
];
