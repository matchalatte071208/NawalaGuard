"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Globe,
  Save,
  Mail,
  MessageSquare,
  Database,
  RefreshCw,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface DBInfo {
  ready: boolean;
  lastUpdated?: string;
  totalDomains?: number;
  sourceUrl?: string;
}

export default function SettingsPage() {
  const [dbInfo, setDbInfo] = useState<DBInfo | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);

  const loadDbInfo = async () => {
    try {
      const res = await fetch("/api/database");
      const data = await res.json();
      setDbInfo(data);
    } catch {
      setDbInfo({ ready: false });
    }
  };

  useEffect(() => {
    loadDbInfo();
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setRefreshMsg(null);
    try {
      const res = await fetch("/api/database", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        setRefreshMsg(`Berhasil! ${data.totalDomains.toLocaleString()} domain ter-update`);
        await loadDbInfo();
      } else {
        setRefreshMsg(`Gagal: ${data.error}`);
      }
    } catch {
      setRefreshMsg("Gagal terhubung ke server");
    } finally {
      setIsRefreshing(false);
      setTimeout(() => setRefreshMsg(null), 5000);
    }
  };

  const getAgeText = () => {
    if (!dbInfo?.lastUpdated) return "Tidak diketahui";
    const age = Date.now() - new Date(dbInfo.lastUpdated).getTime();
    const hours = Math.floor(age / 3600000);
    const days = Math.floor(hours / 24);
    if (days > 0) return `${days} hari yang lalu`;
    if (hours > 0) return `${hours} jam yang lalu`;
    const mins = Math.floor(age / 60000);
    return `${mins} menit yang lalu`;
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Konfigurasi dashboard dan sumber data nawala
        </p>
      </div>

      {/* ═══ TRUSTPOSITIF DATABASE ═══ */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Database className="w-4 h-4" />
            Database TrustPositif
            {dbInfo?.ready && (
              <Badge className="ml-auto bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Aktif
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-3 rounded-lg bg-accent/50 space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Total Domain</p>
                <p className="text-2xl font-bold mt-0.5">
                  {dbInfo?.totalDomains
                    ? dbInfo.totalDomains.toLocaleString("id-ID")
                    : "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Terakhir Update</p>
                <p className="text-sm font-medium mt-0.5">{getAgeText()}</p>
                {dbInfo?.lastUpdated && (
                  <p className="text-[10px] text-muted-foreground">
                    {new Date(dbInfo.lastUpdated).toLocaleString("id-ID")}
                  </p>
                )}
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Database resmi dari <strong>KOMINFO/Komdigi TrustPositif</strong> yang berisi daftar domain yang diblokir oleh pemerintah Indonesia. Database di-sync otomatis setiap 24 jam.
          </p>

          {refreshMsg && (
            <div className={`p-2 rounded-lg text-xs ${refreshMsg.startsWith("Gagal") ? "bg-rose-500/10 text-rose-500" : "bg-emerald-500/10 text-emerald-500"}`}>
              {refreshMsg}
            </div>
          )}

          <Button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="gap-2"
            variant="outline"
          >
            {isRefreshing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            {isRefreshing ? "Mengupdate database..." : "Update Sekarang"}
          </Button>
        </CardContent>
      </Card>

      {/* General */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Globe className="w-4 h-4" />
            Umum
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Frekuensi Default</p>
              <p className="text-xs text-muted-foreground">
                Frekuensi pengecekan default untuk domain baru
              </p>
            </div>
            <Select defaultValue="6h">
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1h">Setiap 1 Jam</SelectItem>
                <SelectItem value="6h">Setiap 6 Jam</SelectItem>
                <SelectItem value="12h">Setiap 12 Jam</SelectItem>
                <SelectItem value="24h">Setiap 24 Jam</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Auto-check saat ditambahkan</p>
              <p className="text-xs text-muted-foreground">
                Langsung cek domain saat pertama ditambahkan
              </p>
            </div>
            <Switch defaultChecked />
          </div>
        </CardContent>
      </Card>

      {/* Notification */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Bell className="w-4 h-4" />
            Notifikasi
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Mail className="w-4 h-4 text-blue-500" />
              </div>
              <div>
                <p className="text-sm font-medium">Notifikasi Email</p>
                <p className="text-xs text-muted-foreground">
                  Kirim alert ke email saat domain terblokir
                </p>
              </div>
            </div>
            <Switch defaultChecked />
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <MessageSquare className="w-4 h-4 text-emerald-500" />
              </div>
              <div>
                <p className="text-sm font-medium">Notifikasi Telegram</p>
                <p className="text-xs text-muted-foreground">
                  Kirim alert ke Telegram bot
                </p>
              </div>
            </div>
            <Switch />
          </div>
          <Separator />
          <div>
            <label className="text-sm font-medium mb-1.5 block">
              Email Notifikasi
            </label>
            <Input placeholder="email@example.com" />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">
              Telegram Bot Token
            </label>
            <Input placeholder="bot_token" type="password" />
          </div>
          <div>
            <label className="text-sm font-medium mb-1.5 block">
              Telegram Chat ID
            </label>
            <Input placeholder="chat_id" />
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button className="gap-2 px-6">
          <Save className="w-4 h-4" />
          Simpan Pengaturan
        </Button>
      </div>
    </div>
  );
}
