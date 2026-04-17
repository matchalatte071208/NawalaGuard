import { supabaseAdmin } from "./supabase";

export interface CheckResult {
  blocked: boolean;
  matchedDomain: string | null;
  databaseAge: string | null;
  totalDomains: number;
}

// Cek domain via Supabase RPC (cek exact + parent domain)
export async function checkTrustPositif(domain: string): Promise<CheckResult> {
  const clean = domain.toLowerCase().trim();

  try {
    // Panggil RPC function yang sudah kita buat di schema
    const { data, error } = await supabaseAdmin.rpc("check_nawala", {
      check_domain: clean,
    });

    if (error) {
      console.error("[TrustPositif] RPC error:", error);
      return { blocked: false, matchedDomain: null, databaseAge: null, totalDomains: 0 };
    }

    const result = data?.[0];
    const meta = await getDatabaseInfo();

    return {
      blocked: result?.blocked || false,
      matchedDomain: result?.matched_domain || null,
      databaseAge: meta?.lastUpdated || null,
      totalDomains: meta?.totalDomains || 0,
    };
  } catch (err) {
    console.error("[TrustPositif] Unexpected error:", err);
    return { blocked: false, matchedDomain: null, databaseAge: null, totalDomains: 0 };
  }
}

export interface DBInfo {
  lastUpdated: string;
  totalDomains: number;
  sourceUrl: string;
}

// Ambil info metadata database
export async function getDatabaseInfo(): Promise<DBInfo | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from("trustpositif_meta")
      .select("last_synced, total_domains, source_url")
      .eq("id", 1)
      .single();

    if (error || !data) return null;

    return {
      lastUpdated: data.last_synced,
      totalDomains: data.total_domains,
      sourceUrl: data.source_url,
    };
  } catch {
    return null;
  }
}

// Force refresh — akan di-handle oleh endpoint sync yang terpisah
export async function refreshDatabase(): Promise<DBInfo> {
  // Ini akan memanggil endpoint sync atau trigger sync job
  // Untuk sekarang, return info saat ini
  const info = await getDatabaseInfo();
  if (!info) throw new Error("Database belum ter-sync");
  return info;
}
