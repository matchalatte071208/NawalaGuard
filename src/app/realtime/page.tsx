"use client";

import { useState } from "react";
import {
  Zap,
  Search,
  Globe,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Clock,
  Wifi,
  AlertTriangle,
  RefreshCw,
  Server,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ISPResult {
  isp: string;
  ispKey: string;
  blocked: boolean;
  resolvedIPs: string[];
  responseTime: number;
  error: string | null;
  method: string;
}

interface CheckResponse {
  domain: string;
  checkedAt: string;
  cleanIPs: string[];
  results: ISPResult[];
  summary: {
    total: number;
    blocked: number;
    clean: number;
    status: string;
  };
}

export default function RealtimePage() {
  const [domain, setDomain] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [data, setData] = useState<CheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkedDomain, setCheckedDomain] = useState("");

  const handleCheck = async () => {
    const input = domain.trim();
    if (!input) return;

    setIsChecking(true);
    setError(null);
    setData(null);
    setCheckedDomain(input);

    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: input }),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error || "Gagal mengecek domain");
      } else {
        setData(json);
      }
    } catch {
      setError("Tidak dapat terhubung ke server");
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Realtime Check</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Cek status nawala domain secara realtime di berbagai ISP Indonesia
        </p>
      </div>

      {/* Search Box */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col items-center gap-4 max-w-xl mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Zap className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-lg font-semibold text-center">
              Cek Domain Sekarang
            </h2>
            <p className="text-sm text-muted-foreground text-center">
              Masukkan domain untuk mengecek status pemblokiran di 10 ISP
              Indonesia secara realtime via DNS lookup
            </p>
            <div className="flex w-full gap-2">
              <div className="relative flex-1">
                <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="contoh: example.com"
                  className="pl-9"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleCheck()}
                  disabled={isChecking}
                />
              </div>
              <Button
                onClick={handleCheck}
                disabled={isChecking || !domain.trim()}
                className="gap-2 px-6"
              >
                {isChecking ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                {isChecking ? "Mengecek..." : "Cek Sekarang"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Loading State */}
      {isChecking && (
        <Card>
          <CardContent className="p-8">
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              </div>
              <div className="text-center">
                <p className="font-medium">Sedang mengecek {checkedDomain}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Mengirim DNS query ke 10 ISP Indonesia...
                </p>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[
                  "Telkomsel", "IndiHome", "Indosat", "XL Axiata", "Tri (3)",
                  "Smartfren", "Biznet", "MyRepublic", "FirstMedia", "CBN",
                ].map((isp, i) => (
                  <Badge
                    key={isp}
                    variant="outline"
                    className="animate-pulse text-[10px] justify-center"
                    style={{ animationDelay: `${i * 200}ms` }}
                  >
                    {isp}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error */}
      {error && !isChecking && (
        <Card className="border-rose-500/30">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-rose-500/10">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
            </div>
            <div>
              <p className="text-sm font-medium text-rose-500">{error}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Pastikan domain yang dimasukkan valid (contoh: google.com)
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {data && !isChecking && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-500/10">
                  <Globe className="w-5 h-5 text-blue-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Domain</p>
                  <p className="font-semibold text-sm">{data.domain}</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-500/10">
                  <ShieldAlert className="w-5 h-5 text-rose-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">ISP Memblokir</p>
                  <p className="font-semibold text-sm">
                    {data.summary.blocked} dari {data.summary.total}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10">
                  <Server className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">IP Asli (Google DNS)</p>
                  <p className="font-semibold text-sm font-mono">
                    {data.cleanIPs.length > 0
                      ? data.cleanIPs[0]
                      : "Tidak ditemukan"}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/10">
                  <Clock className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Waktu Cek</p>
                  <p className="font-semibold text-sm">
                    {new Date(data.checkedAt).toLocaleString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Overall Status Banner */}
          {data.summary.blocked > 0 ? (
            <div className="flex items-center gap-3 p-3 rounded-lg border border-rose-500/30 bg-rose-500/5">
              <div className="p-2 rounded-lg bg-rose-500/10">
                <ShieldAlert className="w-5 h-5 text-rose-500" />
              </div>
              <div>
                <p className="text-sm font-semibold text-rose-500">
                  Domain TERBLOKIR di {data.summary.blocked} ISP
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {data.results
                    .filter((r) => r.blocked)
                    .map((r) => r.isp)
                    .join(", ")}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <ShieldCheck className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-500">
                  Domain AMAN — tidak diblokir di semua ISP
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Semua {data.summary.total} ISP mengembalikan IP yang benar
                </p>
              </div>
            </div>
          )}

          {/* ISP Results Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.results.map((result) => (
              <Card
                key={result.ispKey}
                className={`transition-all ${
                  result.blocked
                    ? "border-rose-500/30 bg-rose-500/5"
                    : "border-emerald-500/20 bg-emerald-500/5"
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Wifi className="w-4 h-4 text-muted-foreground" />
                      <span className="font-semibold text-sm">
                        {result.isp}
                      </span>
                    </div>
                    <Badge
                      variant={result.blocked ? "destructive" : "secondary"}
                      className="text-[10px]"
                    >
                      {result.error
                        ? "ERROR"
                        : result.blocked
                        ? "BLOKIR"
                        : "AMAN"}
                    </Badge>
                  </div>
                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    <div className="flex justify-between">
                      <span>Response Time</span>
                      <span className="font-mono">{result.responseTime}ms</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Resolved IP</span>
                      <span className="font-mono">
                        {result.resolvedIPs.length > 0
                          ? result.resolvedIPs[0]
                          : result.error || "timeout"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Method</span>
                      <span>{result.method}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Check Again Button */}
          <div className="flex justify-center">
            <Button variant="outline" className="gap-2" onClick={handleCheck}>
              <RefreshCw className="w-4 h-4" />
              Cek Ulang
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
