import { authUsers, visits, type AuthUser, type UpsertAuthUser, type Visit } from "@shared/models/auth";
import { db } from "../../db";
import { eq, desc, sql } from "drizzle-orm";

export interface VisitStats {
  totals: { allTime: number; last24h: number; lastMonth: number; lastYear: number };
  byHour24: { bucket: Date; count: number }[];
  byDayMonth: { bucket: Date; count: number }[];
  byMonthYear: { bucket: Date; count: number }[];
  byMonthAll: { bucket: Date; count: number }[];
  recent: Visit[];
}

export interface IAuthStorage {
  getUser(id: string): Promise<AuthUser | undefined>;
  upsertUser(user: UpsertAuthUser): Promise<AuthUser>;
  recordLogin(userId: string, email: string | null, name: string | null): Promise<void>;
  recordVisit(userId: string, email: string | null, name: string | null): Promise<void>;
  getVisitStats(): Promise<VisitStats>;
}

class AuthStorage implements IAuthStorage {
  async getUser(id: string): Promise<AuthUser | undefined> {
    const [user] = await db.select().from(authUsers).where(eq(authUsers.id, id));
    return user;
  }

  async upsertUser(userData: UpsertAuthUser): Promise<AuthUser> {
    const [user] = await db
      .insert(authUsers)
      .values(userData)
      .onConflictDoUpdate({
        target: authUsers.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Records a login event (one row per successful OAuth callback, no throttle).
  async recordLogin(userId: string, email: string | null, name: string | null): Promise<void> {
    await db.insert(visits).values({ userId, email, name });
  }

  // Records a visit, at most one per user per hour, so page reloads don't inflate counts.
  // Uses a single INSERT ... WHERE NOT EXISTS so concurrent requests can't double-insert.
  async recordVisit(userId: string, email: string | null, name: string | null): Promise<void> {
    await db.execute(sql`
      INSERT INTO visits (user_id, email, name)
      SELECT ${userId}, ${email}, ${name}
      WHERE NOT EXISTS (
        SELECT 1 FROM visits
        WHERE user_id = ${userId}
          AND visited_at >= NOW() - INTERVAL '1 hour'
      )
    `);
  }

  // All totals and time series computed in SQL over the full table.
  async getVisitStats(): Promise<VisitStats> {
    const totalsRes: any = await db.execute(sql`
      SELECT
        COUNT(*)::int AS all_time,
        COUNT(*) FILTER (WHERE visited_at >= NOW() - INTERVAL '24 hours')::int AS last_24h,
        COUNT(*) FILTER (WHERE visited_at >= NOW() - INTERVAL '30 days')::int AS last_month,
        COUNT(*) FILTER (WHERE visited_at >= NOW() - INTERVAL '365 days')::int AS last_year
      FROM visits
    `);
    const t = (totalsRes.rows ?? totalsRes)[0] ?? {};

    const series = async (trunc: string, interval: string | null) => {
      const where = interval ? sql`WHERE visited_at >= NOW() - ${sql.raw(`INTERVAL '${interval}'`)}` : sql``;
      const res: any = await db.execute(sql`
        SELECT date_trunc(${trunc}, visited_at) AS bucket, COUNT(*)::int AS count
        FROM visits ${where}
        GROUP BY 1 ORDER BY 1
      `);
      return (res.rows ?? res).map((r: any) => ({ bucket: new Date(r.bucket), count: Number(r.count) }));
    };

    const [byHour24, byDayMonth, byMonthYear, byMonthAll, recent] = await Promise.all([
      series("hour", "24 hours"),
      series("day", "30 days"),
      series("month", "365 days"),
      series("month", null),
      db.select().from(visits).orderBy(desc(visits.visitedAt)).limit(500),
    ]);

    return {
      totals: {
        allTime: Number(t.all_time ?? 0),
        last24h: Number(t.last_24h ?? 0),
        lastMonth: Number(t.last_month ?? 0),
        lastYear: Number(t.last_year ?? 0),
      },
      byHour24,
      byDayMonth,
      byMonthYear,
      byMonthAll,
      recent,
    };
  }
}

export const authStorage = new AuthStorage();
