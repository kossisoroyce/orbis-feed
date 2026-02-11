import type { Config } from "@netlify/functions";

// Runs every 5 minutes — pulls news (fast), then triggers simulation separately
export default async function handler() {
  const siteUrl = process.env.URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  console.log(`[Orbis Cron] Running at ${new Date().toISOString()}`);

  try {
    // Step 1: Ingest news only (fast — ~3-5s)
    const ingestRes = await fetch(`${siteUrl}/api/ingest?simulate=false&source=news`, {
      method: "POST",
    });
    const ingestData = await ingestRes.json();
    console.log("[Orbis Cron] Ingestion:", ingestData.message || ingestData.error);

    // Step 2: Trigger simulation (processes 1 event per call)
    const simRes = await fetch(`${siteUrl}/api/simulate`, {
      method: "POST",
    });
    const simData = await simRes.json();
    console.log("[Orbis Cron] Simulation:", simData);

    return new Response(JSON.stringify({ ingest: ingestData, simulate: simData }), { status: 200 });
  } catch (err) {
    console.error("[Orbis Cron] Failed:", err);
    return new Response(JSON.stringify({ error: "Cron cycle failed" }), { status: 500 });
  }
}

export const config: Config = {
  schedule: "*/5 * * * *",
};
