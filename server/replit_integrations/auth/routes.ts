import type { Express } from "express";
import { authStorage } from "./storage";

export function registerAuthRoutes(app: Express): void {
  // Visitor list + stats for the Administrative page.
  app.get("/api/admin/visits", async (_req, res) => {
    try {
      const stats = await authStorage.getVisitStats();
      const now = Date.now();
      const DAY = 24 * 60 * 60 * 1000;

      const hourKey = (d: Date) => `${d.getHours()}:00`;
      const dayKey = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
      const monthKey = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

      // Pre-fill buckets so graphs show zeroes for empty periods
      const byHour24: Record<string, number> = {};
      for (let i = 23; i >= 0; i--) byHour24[hourKey(new Date(now - i * 3600_000))] = 0;
      for (const r of stats.byHour24) {
        const k = hourKey(r.bucket);
        if (k in byHour24) byHour24[k] += r.count;
      }

      const byDayMonth: Record<string, number> = {};
      for (let i = 29; i >= 0; i--) byDayMonth[dayKey(new Date(now - i * DAY))] = 0;
      for (const r of stats.byDayMonth) {
        const k = dayKey(r.bucket);
        if (k in byDayMonth) byDayMonth[k] += r.count;
      }

      const byMonthYear: Record<string, number> = {};
      for (let i = 11; i >= 0; i--) byMonthYear[monthKey(new Date(now - i * 30 * DAY))] = 0;
      for (const r of stats.byMonthYear) {
        const k = monthKey(r.bucket);
        if (k in byMonthYear) byMonthYear[k] += r.count;
      }

      const byMonthAll: Record<string, number> = {};
      for (const r of stats.byMonthAll) {
        byMonthAll[monthKey(r.bucket)] = (byMonthAll[monthKey(r.bucket)] || 0) + r.count;
      }

      const toSeries = (obj: Record<string, number>) =>
        Object.entries(obj).map(([label, count]) => ({ label, count }));

      res.json({
        visits: stats.recent.map((v) => ({
          email: v.email,
          name: v.name,
          visitedAt: v.visitedAt,
        })),
        totals: stats.totals,
        series: {
          last24h: toSeries(byHour24),
          lastMonth: toSeries(byDayMonth),
          lastYear: toSeries(byMonthYear),
          allTime: toSeries(byMonthAll).sort((a, b) => a.label.localeCompare(b.label)),
        },
      });
    } catch (error) {
      console.error("Error fetching admin visits:", error);
      res.status(500).json({ message: "Failed to fetch visitor data" });
    }
  });
}
