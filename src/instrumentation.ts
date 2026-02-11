export async function register() {
  // Cron is handled by Netlify Scheduled Functions in production.
  // For local dev, use: npm run dev:cron (optional)
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.USE_LOCAL_CRON === "true") {
    const { startCronJobs } = await import("./lib/cron");
    startCronJobs();
  }
}
