import cron from "node-cron";

let isScheduled = false;

export function startCronJobs() {
  if (isScheduled) return;
  isScheduled = true;

  const ingestInterval = process.env.CRON_INGEST_INTERVAL || "*/30 * * * *";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  console.log(
    `[Orbis Cron] Scheduling news ingestion + simulation: ${ingestInterval}`
  );

  cron.schedule(ingestInterval, async () => {
    console.log(
      `[Orbis Cron] Running ingestion cycle at ${new Date().toISOString()}`
    );
    try {
      const res = await fetch(`${appUrl}/api/ingest`, { method: "POST" });
      const data = await res.json();
      console.log(`[Orbis Cron] Result:`, data.message || data.error);
    } catch (err) {
      console.error(`[Orbis Cron] Failed:`, err);
    }
  });

  console.log("[Orbis Cron] Cron jobs started");
}
