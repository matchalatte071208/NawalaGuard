import { NextRequest } from "next/server";
import dns from "node:dns";
import { checkTrustPositif } from "@/lib/trustpositif";

export const dynamic = "force-dynamic";

// ── ISP DNS Servers Indonesia ──
const ISP_DNS: Record<string, { name: string; servers: string[] }> = {
  telkomsel: { name: "Telkomsel", servers: ["202.134.0.155", "202.134.1.10"] },
  indihome: {
    name: "IndiHome",
    servers: ["118.98.44.10", "118.98.44.100", "118.98.44.41", "202.134.0.155"],
  },
  indosat: { name: "Indosat", servers: ["202.155.0.10", "202.155.0.15"] },
  xl: { name: "XL Axiata", servers: ["202.152.254.245", "202.152.254.246"] },
  tri: { name: "Tri (3)", servers: ["202.162.220.110", "202.162.220.220"] },
  smartfren: { name: "Smartfren", servers: ["202.70.96.162", "202.70.96.163"] },
  biznet: { name: "Biznet", servers: ["202.169.44.2", "202.169.44.3"] },
  myrepublic: { name: "MyRepublic", servers: ["203.142.82.222", "203.142.82.223"] },
  firstmedia: { name: "FirstMedia", servers: ["202.6.233.11", "202.6.233.12"] },
  cbn: { name: "CBN", servers: ["202.158.20.1", "202.158.20.2"] },
};

const KNOWN_BLOCK_IPS = new Set([
  "36.86.63.182", "36.86.63.183", "36.86.63.184", "36.86.63.185",
  "10.0.1.1", "10.10.10.10", "202.134.0.155",
  "118.98.44.10", "118.98.44.100", "118.98.44.101", "118.98.44.102",
  "36.80.148.131", "180.131.144.15", "180.131.144.16",
  "103.28.14.28", "203.82.80.10", "203.190.241.43", "0.0.0.0",
]);

interface ISPCheckResult {
  isp: string;
  ispKey: string;
  blocked: boolean;
  resolvedIPs: string[];
  responseTime: number;
  error: string | null;
  method: string;
}

function dnsResolveSingle(
  domain: string,
  dnsServers: string[],
  timeoutMs: number = 3000
): Promise<{ ips: string[]; time: number }> {
  return new Promise((resolve) => {
    const start = Date.now();
    const resolver = new dns.Resolver();
    resolver.setServers(dnsServers);

    const timer = setTimeout(() => {
      resolver.cancel();
      resolve({ ips: [], time: Date.now() - start });
    }, timeoutMs);

    resolver.resolve4(domain, (err, addresses) => {
      clearTimeout(timer);
      resolve({ ips: err ? [] : addresses || [], time: Date.now() - start });
    });
  });
}

async function getCleanIPs(domain: string): Promise<string[]> {
  return new Promise((resolve) => {
    const resolver = new dns.Resolver();
    resolver.setServers(["8.8.8.8", "8.8.4.4"]);

    const timer = setTimeout(() => {
      resolver.cancel();
      resolve([]);
    }, 5000);

    resolver.resolve4(domain, (err, addresses) => {
      clearTimeout(timer);
      resolve(err ? [] : addresses || []);
    });
  });
}

function isBlockedIP(ips: string[]): boolean {
  return ips.some((ip) => KNOWN_BLOCK_IPS.has(ip));
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const domain = body.domain?.trim()?.toLowerCase();

    if (!domain) {
      return Response.json({ error: "Domain diperlukan" }, { status: 400 });
    }

    const cleanDomain = domain
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "")
      .replace(/^www\./, "");

    if (!/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/.test(cleanDomain)) {
      return Response.json({ error: "Format domain tidak valid" }, { status: 400 });
    }

    // ── Step 1: Cek via database TrustPositif KOMINFO/Komdigi (sumber otoritatif) ──
    const tpResult = await checkTrustPositif(cleanDomain);

    // ── Step 2: Dapatkan baseline IP + DNS check per ISP (informasi tambahan) ──
    const cleanIPs = await getCleanIPs(cleanDomain);

    const dnsResults: ISPCheckResult[] = await Promise.all(
      Object.entries(ISP_DNS).map(async ([key, isp]): Promise<ISPCheckResult> => {
        try {
          const { ips, time } = await dnsResolveSingle(cleanDomain, isp.servers);

          let blocked = false;
          let method = "DNS";

          if (ips.length === 0) {
            method = "DNS (unreachable)";
            blocked = false;
          } else if (isBlockedIP(ips)) {
            blocked = true;
            method = "DNS (known block IP)";
          }

          return {
            isp: isp.name,
            ispKey: key,
            blocked,
            resolvedIPs: ips,
            responseTime: time,
            error: null,
            method,
          };
        } catch {
          return {
            isp: isp.name,
            ispKey: key,
            blocked: false,
            resolvedIPs: [],
            responseTime: 0,
            error: "Gagal mengecek",
            method: "Error",
          };
        }
      })
    );

    // ── Step 3: Gabungkan hasil ──
    // Sumber kebenaran utama: database TrustPositif
    // Jika domain ada di TrustPositif, semua ISP dianggap memblokir (nawala berlaku nasional)
    const isNawala = tpResult.blocked;

    const finalResults: ISPCheckResult[] = dnsResults.map((r) => {
      if (isNawala) {
        // Propagasi hasil TrustPositif ke semua ISP
        return {
          ...r,
          blocked: true,
          method: r.method === "DNS (known block IP)"
            ? "DNS + TrustPositif"
            : "TrustPositif (KOMINFO)",
        };
      }
      return r;
    });

    const blockedCount = finalResults.filter((r) => r.blocked).length;
    const totalISP = finalResults.length;

    return Response.json({
      domain: cleanDomain,
      checkedAt: new Date().toISOString(),
      cleanIPs,
      trustPositif: {
        blocked: tpResult.blocked,
        matchedDomain: tpResult.matchedDomain,
        databaseAge: tpResult.databaseAge,
        totalDomainsInDB: tpResult.totalDomains,
      },
      results: finalResults,
      summary: {
        total: totalISP,
        blocked: blockedCount,
        clean: totalISP - blockedCount,
        isNawala,
        status: isNawala ? "blocked" : "clean",
        detectionMethod: isNawala ? "TrustPositif KOMINFO" : "clean",
      },
    });
  } catch (err) {
    console.error("[API /check]", err);
    return Response.json(
      { error: "Terjadi kesalahan saat mengecek domain" },
      { status: 500 }
    );
  }
}
