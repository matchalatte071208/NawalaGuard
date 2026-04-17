"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "./supabase";
import type { Domain, DomainStatus, CheckFrequency, ISPResult, CheckHistory } from "./data";

// ── Hooks yang sync dengan Supabase ──

export function useDomains() {
  const [domains, setDomains] = useState<Domain[]>([]);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase
      .from("user_domains")
      .select("*")
      .order("added_at", { ascending: false });

    if (error) {
      console.error("[useDomains] Error:", error);
      return;
    }

    const mapped: Domain[] = (data || []).map((d: any) => ({
      id: d.id,
      domain: d.domain,
      status: d.status,
      frequency: d.frequency,
      enabled: d.enabled,
      addedAt: d.added_at,
      lastCheck: d.last_check,
      blockedBy: d.blocked_by || [],
      cleanIPs: d.clean_ips || [],
      totalChecks: d.total_checks || 0,
      blockCount: d.block_count || 0,
    }));

    setDomains(mapped);
  }, []);

  useEffect(() => {
    refresh();

    // Subscribe to realtime changes
    const channel = supabase
      .channel("user_domains_changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "user_domains" },
        () => refresh()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  return domains;
}

export function useHistory() {
  const [history, setHistory] = useState<CheckHistory[]>([]);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase
      .from("check_history")
      .select("*")
      .order("checked_at", { ascending: false })
      .limit(200);

    if (error) {
      console.error("[useHistory] Error:", error);
      return;
    }

    const mapped: CheckHistory[] = (data || []).map((h: any) => ({
      id: h.id,
      domain: h.domain,
      checkedAt: h.checked_at,
      status: h.status,
      blockedISPs: h.blocked_isps || [],
      responseTime: h.response_time || 0,
    }));

    setHistory(mapped);
  }, []);

  useEffect(() => {
    refresh();

    const channel = supabase
      .channel("check_history_changes")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "check_history" },
        () => refresh()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  return history;
}

// ── API functions ──

export async function checkDomain(domainName: string): Promise<{
  results: ISPResult[];
  cleanIPs: string[];
  status: DomainStatus;
  blockedCount: number;
}> {
  const res = await fetch("/api/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ domain: domainName }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Gagal mengecek domain");
  }

  const data = await res.json();

  return {
    results: data.results,
    cleanIPs: data.cleanIPs,
    status: data.summary.status === "blocked" ? "blocked" : "clean",
    blockedCount: data.summary.blocked,
  };
}

export async function addDomain(
  domainName: string,
  frequency: CheckFrequency
): Promise<Domain> {
  // Cek existing
  const { data: existing } = await supabase
    .from("user_domains")
    .select("id")
    .eq("domain", domainName)
    .single();

  if (existing) throw new Error("Domain sudah ditambahkan");

  // Insert dengan status checking
  const { data: inserted, error: insertError } = await supabase
    .from("user_domains")
    .insert({
      domain: domainName,
      frequency,
      enabled: true,
      status: "checking",
      last_check: new Date().toISOString(),
    })
    .select()
    .single();

  if (insertError || !inserted) {
    throw new Error(insertError?.message || "Gagal menambah domain");
  }

  // Jalankan check
  try {
    const result = await checkDomain(domainName);

    // Update dengan hasil
    await supabase
      .from("user_domains")
      .update({
        status: result.status,
        blocked_by: result.results,
        clean_ips: result.cleanIPs,
        last_check: new Date().toISOString(),
        total_checks: 1,
        block_count: result.status === "blocked" ? 1 : 0,
      })
      .eq("id", inserted.id);

    // Insert history
    await supabase.from("check_history").insert({
      domain: domainName,
      status: result.status,
      blocked_isps: result.results.filter((r) => r.blocked).map((r) => r.isp),
      response_time: Math.round(
        result.results.reduce((acc, r) => acc + r.responseTime, 0) / result.results.length
      ),
    });

    return { ...inserted, status: result.status } as any;
  } catch (err) {
    await supabase
      .from("user_domains")
      .update({ status: "inactive" })
      .eq("id", inserted.id);
    throw new Error("Gagal mengecek domain");
  }
}

export async function recheckDomain(id: string): Promise<void> {
  const { data: domain } = await supabase
    .from("user_domains")
    .select("*")
    .eq("id", id)
    .single();

  if (!domain) return;

  await supabase.from("user_domains").update({ status: "checking" }).eq("id", id);

  try {
    const result = await checkDomain(domain.domain);

    await supabase
      .from("user_domains")
      .update({
        status: result.status,
        blocked_by: result.results,
        clean_ips: result.cleanIPs,
        last_check: new Date().toISOString(),
        total_checks: (domain.total_checks || 0) + 1,
        block_count: (domain.block_count || 0) + (result.status === "blocked" ? 1 : 0),
      })
      .eq("id", id);

    await supabase.from("check_history").insert({
      domain: domain.domain,
      status: result.status,
      blocked_isps: result.results.filter((r) => r.blocked).map((r) => r.isp),
      response_time: Math.round(
        result.results.reduce((acc, r) => acc + r.responseTime, 0) / result.results.length
      ),
    });
  } catch {
    await supabase
      .from("user_domains")
      .update({ status: domain.status || "clean" })
      .eq("id", id);
  }
}

export async function removeDomain(id: string) {
  await supabase.from("user_domains").delete().eq("id", id);
}

export async function toggleDomain(id: string) {
  const { data: domain } = await supabase
    .from("user_domains")
    .select("enabled")
    .eq("id", id)
    .single();

  if (!domain) return;

  await supabase
    .from("user_domains")
    .update({ enabled: !domain.enabled })
    .eq("id", id);
}
