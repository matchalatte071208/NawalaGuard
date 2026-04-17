import { getDatabaseInfo } from "@/lib/trustpositif";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// GET: info database
export async function GET() {
  const info = await getDatabaseInfo();
  if (!info) {
    return Response.json({ ready: false, message: "Database belum ter-load" });
  }

  // Dapatkan count aktual dari Supabase
  const { count } = await supabaseAdmin
    .from("trustpositif_domains")
    .select("*", { count: "planned", head: true });

  return Response.json({
    ready: true,
    lastUpdated: info.lastUpdated,
    totalDomains: count ?? info.totalDomains,
    sourceUrl: info.sourceUrl,
  });
}

// POST: manual sync database (hanya update metadata, sync actual via script terpisah)
export async function POST() {
  try {
    // Update last_synced ke sekarang
    const { count } = await supabaseAdmin
      .from("trustpositif_domains")
      .select("*", { count: "planned", head: true });

    await supabaseAdmin.from("trustpositif_meta").upsert({
      id: 1,
      last_synced: new Date().toISOString(),
      total_domains: count ?? 0,
    });

    return Response.json({
      success: true,
      lastUpdated: new Date().toISOString(),
      totalDomains: count ?? 0,
      message: "Database metadata updated. Untuk sync ulang data lengkap, jalankan script sync.",
    });
  } catch (err: any) {
    return Response.json(
      { success: false, error: err.message || "Gagal refresh database" },
      { status: 500 }
    );
  }
}
