import type { Express } from "express";
import { authStorage } from "./storage";
import { isAuthenticated, getClerkConfig, getClerkUser } from "./clerk";

const ADMIN_EMAIL = "johnmichaelkuczynski@gmail.com";

function isAdminEmail(email: string | null): boolean {
  return typeof email === "string" && email.toLowerCase() === ADMIN_EMAIL;
}

export function registerAuthRoutes(app: Express): void {
  // Public: Clerk publishable key for the frontend
  app.get("/api/auth/config", async (req, res) => {
    try {
      const { publishableKey } = await getClerkConfig(req.hostname);
      res.json({ publishableKey });
    } catch (error) {
      console.error("Error fetching auth config:", error);
      res.status(500).json({ message: "Auth is not configured" });
    }
  });

  // Get current authenticated user (also records a throttled visit)
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.clerkUserId as string;
      const clerkUser = await getClerkUser(userId);

      // Keep a local copy of the account
      await authStorage.upsertUser({
        id: clerkUser.id,
        email: clerkUser.email,
        firstName: clerkUser.firstName,
        lastName: clerkUser.lastName,
        profileImageUrl: clerkUser.profileImageUrl,
      });

      // Record a visit (throttled to once per hour per user)
      try {
        const name =
          [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || null;
        await authStorage.recordVisit(userId, clerkUser.email, name);
      } catch (err) {
        console.error("Failed to record visit:", err);
      }

      res.json({
        id: clerkUser.id,
        email: clerkUser.email,
        firstName: clerkUser.firstName,
        lastName: clerkUser.lastName,
        profileImageUrl: clerkUser.profileImageUrl,
        isAdmin: isAdminEmail(clerkUser.email),
      });
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Admin-only: visitor list + stats. Only the site owner account can access.
  app.get("/api/admin/visits", isAuthenticated, async (req: any, res) => {
    try {
      const clerkUser = await getClerkUser(req.clerkUserId as string);
      if (!isAdminEmail(clerkUser.email)) {
        return res.status(403).json({ message: "Forbidden" });
      }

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
