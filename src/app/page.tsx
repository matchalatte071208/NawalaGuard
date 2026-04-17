"use client";

import { useState } from "react";
import {
  Globe,
  ShieldCheck,
  ShieldAlert,
  Activity,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  Plus,
  MoreVertical,
  Loader2,
  Power,
  Pencil,
  Trash2,
  ExternalLink,
  Bell,
  X,
  AlertTriangle,
  Volume2,
  RefreshCw,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  weeklyCheckData,
  type Domain,
  type DomainStatus,
  type CheckFrequency,
  ISP_NAMES,
} from "@/lib/data";
import {
  useDomains,
  addDomain,
  recheckDomain,
  removeDomain,
  toggleDomain,
} from "@/lib/store";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";

// ── Helpers ──
const statusConfig: Record<DomainStatus, { label: string; color: string }> = {
  active: { label: "Aktif", color: "bg-blue-500" },
  clean: { label: "Aman", color: "bg-emerald-500" },
  blocked: { label: "Terblokir", color: "bg-rose-500" },
  checking: { label: "Checking", color: "bg-amber-500" },
  inactive: { label: "Nonaktif", color: "bg-zinc-400" },
};

const frequencyLabels: Record<string, string> = {
  "1h": "1 Jam",
  "6h": "6 Jam",
  "12h": "12 Jam",
  "24h": "24 Jam",
  manual: "Manual",
};

const frequencyOptions = [
  { value: "1h", label: "1 Jam" },
  { value: "6h", label: "6 Jam" },
  { value: "12h", label: "12 Jam" },
  { value: "24h", label: "24 Jam" },
  { value: "manual", label: "Manual" },
];

function StatusBadge({ status, frequency }: { status: DomainStatus; frequency?: string }) {
  const config = statusConfig[status];

  if (status === "checking") {
    return (
      <div className="flex items-center gap-2.5">
        {/* Radar icon */}
        <div className="relative w-5 h-5">
          <div className="absolute inset-0 rounded-full border-2 border-amber-500/30" />
          <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-amber-500 animate-radar" />
          <div className="absolute inset-[5px] rounded-full bg-amber-500 animate-pulse-dot" />
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-amber-500">Mengecek</span>
            <div className="flex items-center gap-[3px]">
              <div className="w-1 h-1 rounded-full bg-amber-500 animate-wave-1" />
              <div className="w-1 h-1 rounded-full bg-amber-500 animate-wave-2" />
              <div className="w-1 h-1 rounded-full bg-amber-500 animate-wave-3" />
            </div>
          </div>
          {/* Progress shimmer bar */}
          <div className="w-20 h-1 rounded-full bg-amber-500/20 mt-1 overflow-hidden">
            <div className="h-full w-1/2 rounded-full bg-amber-500 animate-shimmer-scan" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <div className={cn("w-2 h-2 rounded-full", config.color)} />
      <span className="text-sm">{config.label}</span>
    </div>
  );
}

function ISPBreakdown({ domain }: { domain: Domain }) {
  const blocked = domain.blockedBy.filter((b) => b.blocked).length;
  const total = domain.blockedBy.length;
  const percentage = total > 0 ? (blocked / total) * 100 : 0;

  if (total === 0) {
    return <span className="text-xs text-muted-foreground">Belum dicek</span>;
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">
          {blocked}/{total} ISP
        </span>
        <span
          className={
            blocked > 0
              ? "text-rose-500 font-medium"
              : "text-emerald-500 font-medium"
          }
        >
          {Math.round(percentage)}%
        </span>
      </div>
      <Progress value={percentage} className="h-1.5" />
    </div>
  );
}

function FrequencySelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="flex gap-2 flex-wrap">
      {frequencyOptions.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "px-3 py-1.5 rounded-lg text-sm font-medium border transition-all duration-200",
            value === opt.value
              ? "bg-primary text-primary-foreground border-primary shadow-sm"
              : "bg-transparent text-muted-foreground border-border hover:border-foreground/30 hover:text-foreground"
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ── Main Page ──
export default function DashboardPage() {
  const domains = useDomains();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [selectedDomain, setSelectedDomain] = useState<Domain | null>(null);
  const [selectedFrequency, setSelectedFrequency] = useState<string>("6h");
  const [newDomainInput, setNewDomainInput] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(new Set());
  const [showAlertPanel, setShowAlertPanel] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Stats
  const totalDomains = domains.length;
  const activeDomains = domains.filter((d) => d.enabled).length;
  const blockedDomains = domains.filter((d) => d.status === "blocked").length;
  const cleanDomains = domains.filter((d) => d.status === "clean").length;

  // Alerts
  const activeAlerts = domains
    .filter((d) => d.status === "blocked" && !dismissedAlerts.has(d.id))
    .map((d) => ({
      id: d.id,
      domain: d.domain,
      message: `Terdeteksi diblokir oleh ${d.blockedBy.filter((b) => b.blocked).length} ISP`,
      time: new Date(d.lastCheck).toLocaleString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        day: "numeric",
        month: "short",
      }),
    }));

  const filteredDomains = domains.filter((d) => {
    const matchesSearch = d.domain.toLowerCase().includes(search.toLowerCase());
    const matchesFilter =
      filter === "all" ||
      (filter === "blocked" && d.status === "blocked") ||
      (filter === "clean" && d.status === "clean") ||
      (filter === "inactive" && !d.enabled);
    return matchesSearch && matchesFilter;
  });

  // Stat cards
  const statCards = [
    {
      title: "Total Domain",
      value: totalDomains,
      icon: Globe,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
    },
    {
      title: "Domain Aktif",
      value: activeDomains,
      icon: Activity,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
    },
    {
      title: "Terblokir",
      value: blockedDomains,
      icon: ShieldAlert,
      color: "text-rose-500",
      bg: "bg-rose-500/10",
    },
    {
      title: "Aman",
      value: cleanDomains,
      icon: ShieldCheck,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
    },
  ];

  // Pie data
  const checkingCount = domains.filter((d) => d.status === "checking").length;
  const pieData = [
    { name: "Aman", value: cleanDomains, color: "#22c55e" },
    { name: "Terblokir", value: blockedDomains, color: "#ef4444" },
    { name: "Checking", value: checkingCount, color: "#f59e0b" },
  ].filter((d) => d.value > 0);

  // ISP block data
  const ispBlockData = ISP_NAMES.map((isp) => {
    let blocked = 0;
    let clean = 0;
    domains.forEach((d) => {
      const result = d.blockedBy.find((b) => b.isp === isp);
      if (result) {
        if (result.blocked) blocked++;
        else clean++;
      }
    });
    return { isp, blocked, clean };
  });

  const [addProgress, setAddProgress] = useState({ current: 0, total: 0 });

  const handleAddDomain = async () => {
    if (!newDomainInput.trim()) return;

    // Parse multi-domain: split by newline, comma, or space
    const rawDomains = newDomainInput
      .split(/[\n,]+/)
      .map((d) => d.trim().toLowerCase())
      .filter((d) => d.length > 0);

    // Deduplicate
    const uniqueDomains = [...new Set(rawDomains)];

    if (uniqueDomains.length === 0) return;

    setIsAdding(true);
    setAddError(null);
    setAddProgress({ current: 0, total: uniqueDomains.length });

    const errors: string[] = [];

    for (let i = 0; i < uniqueDomains.length; i++) {
      setAddProgress({ current: i + 1, total: uniqueDomains.length });
      try {
        await addDomain(uniqueDomains[i], selectedFrequency as CheckFrequency);
      } catch (err: any) {
        errors.push(`${uniqueDomains[i]}: ${err.message}`);
      }
    }

    setIsAdding(false);

    if (errors.length === 0) {
      setNewDomainInput("");
      setAddDialogOpen(false);
    } else if (errors.length < uniqueDomains.length) {
      // Sebagian berhasil, sebagian gagal
      setAddError(`${uniqueDomains.length - errors.length} berhasil, ${errors.length} gagal:\n${errors.join("\n")}`);
      setNewDomainInput("");
    } else {
      setAddError(errors.join("\n"));
    }
  };

  const handleRecheck = async (id: string) => {
    await recheckDomain(id);
    // Update selectedDomain if it's the one being rechecked
    const updated = domains.find((d) => d.id === id);
    if (updated && selectedDomain?.id === id) {
      setSelectedDomain(updated);
    }
  };

  const dismissAlert = (id: string) => {
    setDismissedAlerts((prev) => new Set(prev).add(id));
  };

  const dismissAllAlerts = () => {
    setDismissedAlerts(
      new Set(domains.filter((d) => d.status === "blocked").map((d) => d.id))
    );
  };

  // Select all / deselect
  const isAllSelected = filteredDomains.length > 0 && filteredDomains.every((d) => selectedIds.has(d.id));
  const isSomeSelected = selectedIds.size > 0;

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredDomains.map((d) => d.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDeleteSelected = () => {
    selectedIds.forEach((id) => removeDomain(id));
    setSelectedIds(new Set());
  };

  return (
    <div className="space-y-6">
      {/* Header with Alert Bell */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Ringkasan monitoring domain & status nawala
          </p>
        </div>
        <div className="relative">
          <Button
            variant="outline"
            size="icon"
            className="relative"
            onClick={() => setShowAlertPanel(!showAlertPanel)}
          >
            <Bell className="w-4 h-4" />
            {activeAlerts.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse-dot">
                {activeAlerts.length}
              </span>
            )}
          </Button>

          {showAlertPanel && (
            <div className="absolute right-0 top-12 w-[380px] z-50 rounded-xl border bg-card shadow-xl">
              <div className="flex items-center justify-between p-3 border-b">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                  <span className="text-sm font-semibold">Alert Nawala</span>
                  {activeAlerts.length > 0 && (
                    <Badge variant="destructive" className="text-[10px] px-1.5">
                      {activeAlerts.length}
                    </Badge>
                  )}
                </div>
                {activeAlerts.length > 0 && (
                  <Button variant="ghost" size="sm" className="text-xs h-7" onClick={dismissAllAlerts}>
                    Hapus Semua
                  </Button>
                )}
              </div>
              <div className="max-h-[300px] overflow-y-auto">
                {activeAlerts.length === 0 ? (
                  <div className="p-6 text-center">
                    <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Tidak ada alert aktif</p>
                  </div>
                ) : (
                  activeAlerts.map((alert) => (
                    <div key={alert.id} className="flex items-start gap-3 p-3 border-b last:border-b-0 hover:bg-accent/50 transition-colors">
                      <div className="p-1.5 rounded-lg bg-rose-500/10 mt-0.5">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{alert.domain}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{alert.message}</p>
                        <p className="text-[10px] text-muted-foreground mt-1">{alert.time}</p>
                      </div>
                      <Button variant="ghost" size="icon" className="w-6 h-6 shrink-0" onClick={() => dismissAlert(alert.id)}>
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Alert Banner */}
      {activeAlerts.length > 0 && (
        <div className="flex items-center gap-3 p-3 rounded-lg border border-rose-500/30 bg-rose-500/5">
          <div className="p-2 rounded-lg bg-rose-500/10">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-rose-500">
              {activeAlerts.length} domain terdeteksi diblokir nawala
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {activeAlerts.map((a) => a.domain).join(", ")}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 text-xs border-rose-500/30 text-rose-500 hover:bg-rose-500/10"
            onClick={() => setFilter("blocked")}
          >
            Lihat Detail
          </Button>
        </div>
      )}

      {/* ═══ STAT CARDS ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statCards.map((stat) => (
          <Card key={stat.title} className="relative overflow-hidden">
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">{stat.title}</p>
                  <p className="text-2xl font-bold mt-0.5">{stat.value}</p>
                </div>
                <div className={`p-2 rounded-lg ${stat.bg}`}>
                  <stat.icon className={`w-4 h-4 ${stat.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ═══ CHARTS ROW ═══ */}
      {domains.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Weekly Chart */}
          <Card className="lg:col-span-2">
            <CardHeader className="py-3 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Aktivitas Pengecekan</CardTitle>
                <Badge variant="secondary" className="text-[10px]">7 hari terakhir</Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-0 px-4 pb-3">
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={weeklyCheckData}>
                    <defs>
                      <linearGradient id="colorClean" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorBlocked" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="day" tick={{ fill: "currentColor", fontSize: 12 }} />
                    <YAxis tick={{ fill: "currentColor", fontSize: 12 }} />
                    <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                    <Area type="monotone" dataKey="clean" stroke="#22c55e" fillOpacity={1} fill="url(#colorClean)" strokeWidth={2} name="Aman" />
                    <Area type="monotone" dataKey="blocked" stroke="#ef4444" fillOpacity={1} fill="url(#colorBlocked)" strokeWidth={2} name="Terblokir" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Pie + ISP */}
          <Card>
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm font-semibold">Status Domain</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 px-4 pb-3">
              {pieData.length > 0 ? (
                <>
                  <div className="h-[120px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={pieData} cx="50%" cy="50%" innerRadius={35} outerRadius={55} paddingAngle={4} dataKey="value">
                          {pieData.map((entry, index) => (
                            <Cell key={index} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex justify-center gap-4 mt-1">
                    {pieData.map((item) => (
                      <div key={item.name} className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="text-[10px] text-muted-foreground">{item.name} ({item.value})</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="h-[120px] flex items-center justify-center text-sm text-muted-foreground">
                  Belum ada data
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ═══ DOMAIN MONITOR TABLE ═══ */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Domain Monitor</h2>
            <p className="text-muted-foreground text-xs mt-0.5">
              Pantau status nawala domain secara langsung
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isSomeSelected && (
              <Button
                size="sm"
                variant="destructive"
                className="gap-1.5"
                onClick={handleDeleteSelected}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus ({selectedIds.size})
              </Button>
            )}
          <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
            <DialogTrigger render={<Button size="sm" className="gap-2" />}>
              <Plus className="w-4 h-4" />
              Tambah Domain
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Tambah Domain Baru</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Domain</label>
                  <textarea
                    placeholder={"Masukkan domain, satu per baris:\nmybrand.com\nshop.co.id\nlanding-page.site"}
                    value={newDomainInput}
                    onChange={(e) => {
                      setNewDomainInput(e.target.value);
                      setAddError(null);
                    }}
                    disabled={isAdding}
                    rows={4}
                    className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1.5">
                    Pisahkan dengan Enter atau koma. Contoh: domain1.com, domain2.id
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Frekuensi Pengecekan</label>
                  <FrequencySelector value={selectedFrequency} onChange={setSelectedFrequency} />
                </div>
                {isAdding && addProgress.total > 1 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Mengecek domain...</span>
                      <span className="font-medium">{addProgress.current}/{addProgress.total}</span>
                    </div>
                    <Progress value={(addProgress.current / addProgress.total) * 100} className="h-1.5" />
                  </div>
                )}
                {addError && (
                  <div className="flex items-start gap-2 p-2 rounded-lg bg-rose-500/10 text-rose-500 text-sm">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="whitespace-pre-line">{addError}</span>
                  </div>
                )}
                <Button className="w-full gap-2" onClick={handleAddDomain} disabled={isAdding || !newDomainInput.trim()}>
                  {isAdding ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {addProgress.total > 1
                        ? `Mengecek ${addProgress.current}/${addProgress.total}...`
                        : "Mengecek domain..."}
                    </>
                  ) : (
                    "Tambah & Cek Domain"
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="p-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input placeholder="Cari domain..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <Button variant={filter === "all" ? "default" : "outline"} size="sm" onClick={() => setFilter("all")} className="gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  Semua
                  <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{domains.length}</Badge>
                </Button>
                <Button variant={filter === "blocked" ? "default" : "outline"} size="sm" onClick={() => setFilter("blocked")} className="gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Terblokir
                  <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{blockedDomains}</Badge>
                </Button>
                <Button variant={filter === "clean" ? "default" : "outline"} size="sm" onClick={() => setFilter("clean")} className="gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Aman
                  <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{cleanDomains}</Badge>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            {domains.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
                  <Globe className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="font-semibold mb-1">Belum ada domain</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Tambahkan domain pertama untuk mulai monitoring nawala
                </p>
                <Button size="sm" className="gap-2" onClick={() => setAddDialogOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Tambah Domain
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[40px]">
                      <input
                        type="checkbox"
                        checked={isAllSelected}
                        onChange={toggleSelectAll}
                        className="w-4 h-4 rounded border-border accent-primary cursor-pointer"
                      />
                    </TableHead>
                    <TableHead className="w-[260px]">Domain</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>ISP Blokir</TableHead>
                    <TableHead>Frekuensi</TableHead>
                    <TableHead>Terakhir Dicek</TableHead>
                    <TableHead className="text-center">Aktif</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDomains.map((domain) => (
                    <TableRow key={domain.id} className={cn("cursor-pointer hover:bg-accent/50", selectedIds.has(domain.id) && "bg-accent/30")} onClick={() => setSelectedDomain(domain)}>
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(domain.id)}
                          onChange={() => toggleSelectOne(domain.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-4 h-4 rounded border-border accent-primary cursor-pointer"
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
                            {domain.status === "checking" ? (
                              <Loader2 className="w-4 h-4 text-amber-500 animate-spin" />
                            ) : (
                              <Globe className="w-4 h-4 text-muted-foreground" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-sm">{domain.domain}</p>
                            <p className="text-xs text-muted-foreground">{domain.totalChecks} pengecekan</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell><StatusBadge status={domain.status} frequency={domain.frequency} /></TableCell>
                      <TableCell className="w-[180px]"><ISPBreakdown domain={domain} /></TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-[10px] font-semibold px-2 py-0.5 gap-1">
                          <Clock className="w-3 h-3" />
                          {frequencyLabels[domain.frequency]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-muted-foreground">
                          {new Date(domain.lastCheck).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <Switch
                          checked={domain.enabled}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleDomain(domain.id);
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={<Button variant="ghost" size="icon" className="w-8 h-8" />}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem className="gap-2" onClick={() => handleRecheck(domain.id)}>
                              <RefreshCw className="w-3.5 h-3.5" />
                              Cek Ulang
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="gap-2 text-destructive" onClick={() => removeDomain(domain.id)}>
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ═══ ISP BLOCK STATS ═══ */}
      {domains.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <Card className="lg:col-span-2">
            <CardHeader className="py-3 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Blokir per ISP</CardTitle>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-rose-500" />
                    <span className="text-[10px] text-muted-foreground">Blokir</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-[10px] text-muted-foreground">Aman</span>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0 px-4 pb-3">
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ispBlockData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis type="number" tick={{ fill: "currentColor", fontSize: 12 }} />
                    <YAxis dataKey="isp" type="category" width={90} tick={{ fill: "currentColor", fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "12px" }} />
                    <Bar dataKey="blocked" fill="#ef4444" radius={[0, 4, 4, 0]} name="Blokir" />
                    <Bar dataKey="clean" fill="#22c55e" radius={[0, 4, 4, 0]} name="Aman" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-3 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Domain Terblokir</CardTitle>
                <TrendingUp className="w-4 h-4 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="pt-0 px-4 pb-3">
              <div className="space-y-2">
                {domains.filter((d) => d.status === "blocked").length === 0 ? (
                  <div className="py-6 text-center">
                    <ShieldCheck className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">Semua domain aman</p>
                  </div>
                ) : (
                  domains
                    .filter((d) => d.status === "blocked")
                    .slice(0, 4)
                    .map((domain) => (
                      <div key={domain.id} className="flex items-center justify-between p-2.5 rounded-lg bg-accent/50">
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{domain.domain}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {domain.blockedBy.filter((b) => b.blocked).length} ISP memblokir
                          </p>
                        </div>
                        <Badge variant="destructive" className="shrink-0 text-[10px] px-2">Blokir</Badge>
                      </div>
                    ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ═══ DOMAIN DETAIL DIALOG ═══ */}
      <Dialog open={!!selectedDomain} onOpenChange={() => setSelectedDomain(null)}>
        <DialogContent className="max-w-2xl">
          {selectedDomain && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-accent flex items-center justify-center">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    {selectedDomain.domain}
                    {selectedDomain.cleanIPs.length > 0 && (
                      <p className="text-xs text-muted-foreground font-normal mt-0.5">
                        IP: {selectedDomain.cleanIPs.join(", ")}
                      </p>
                    )}
                  </div>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg bg-accent/50 text-center">
                    <p className="text-2xl font-bold">{selectedDomain.totalChecks}</p>
                    <p className="text-xs text-muted-foreground">Total Cek</p>
                  </div>
                  <div className="p-3 rounded-lg bg-accent/50 text-center">
                    <p className="text-2xl font-bold text-rose-500">{selectedDomain.blockCount}</p>
                    <p className="text-xs text-muted-foreground">Kali Terblokir</p>
                  </div>
                  <div className="p-3 rounded-lg bg-accent/50 text-center">
                    <p className="text-2xl font-bold">{selectedDomain.blockedBy.filter((b) => b.blocked).length}</p>
                    <p className="text-xs text-muted-foreground">ISP Blokir</p>
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-semibold mb-3">Status per ISP</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedDomain.blockedBy.map((isp) => (
                      <div key={isp.isp} className="flex items-center justify-between p-2.5 rounded-lg border">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${isp.blocked ? "bg-rose-500" : "bg-emerald-500"}`} />
                          <span className="text-sm">{isp.isp}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {isp.resolvedIPs?.[0] || "-"}
                          </span>
                          <span className="text-xs text-muted-foreground">{isp.responseTime}ms</span>
                          <Badge variant={isp.blocked ? "destructive" : "secondary"} className="text-[10px] px-1.5">
                            {isp.blocked ? "Blokir" : "Aman"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-2"
                    onClick={() => handleRecheck(selectedDomain.id)}
                    disabled={selectedDomain.status === "checking"}
                  >
                    {selectedDomain.status === "checking" ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    Cek Ulang
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
