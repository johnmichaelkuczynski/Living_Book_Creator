import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft, Users, Clock, CalendarDays, CalendarRange, LogIn } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface VisitRow {
  id: number;
  email: string | null;
  visitedAt: string;
}

interface SeriesPoint {
  label: string;
  count: number;
}

interface AdminData {
  stats: {
    lastDay: number;
    lastWeek: number;
    lastMonth: number;
    lastYear: number;
    allTime: number;
  };
  series: {
    lastDay: SeriesPoint[];
    lastWeek: SeriesPoint[];
    lastMonth: SeriesPoint[];
    lastYear: SeriesPoint[];
    allTime: SeriesPoint[];
  };
  visits: VisitRow[];
}

function StatCard({
  title,
  value,
  icon: Icon,
  testId,
}: {
  title: string;
  value: number;
  icon: any;
  testId: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-gray-500">{title}</CardTitle>
        <Icon className="w-4 h-4 text-gray-400" />
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold" data-testid={testId}>
          {value}
        </div>
      </CardContent>
    </Card>
  );
}

function VisitChart({ title, data }: { title: string; data: SeriesPoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#4f46e5" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdministrativePage() {
  const { isAuthenticated, isLoading: authLoading, signIn } = useAuth();

  const { data, isLoading, error } = useQuery<AdminData>({
    queryKey: ["/api/admin/analytics"],
    queryFn: async () => {
      const res = await fetch("/api/admin/analytics", { credentials: "include" });
      if (res.status === 403 || res.status === 401) throw new Error("forbidden");
      if (!res.ok) throw new Error("Failed to fetch visitor data");
      return res.json();
    },
    retry: false,
  });

  const forbidden = error instanceof Error && error.message === "forbidden";

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 p-6 lg:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold" data-testid="text-admin-title">
              Administrative
            </h1>
            <p className="text-gray-500">Visitor tracking and statistics</p>
          </div>
          <Link href="/">
            <Button variant="outline" data-testid="button-back-app">
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to app
            </Button>
          </Link>
        </div>

        {(isLoading || authLoading) && !forbidden && (
          <div className="text-gray-500">Loading visitor data...</div>
        )}

        {forbidden && (
          <Card>
            <CardContent className="py-10 text-center space-y-4">
              <p className="text-gray-600 dark:text-gray-300" data-testid="text-admin-forbidden">
                {isAuthenticated
                  ? "This page is restricted to the site owner."
                  : "This page is restricted to the site owner. Sign in with the owner's Google account to view it."}
              </p>
              {!isAuthenticated && (
                <Button onClick={signIn} data-testid="button-admin-signin">
                  <LogIn className="w-4 h-4 mr-2" /> Sign in with Google
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {error && !forbidden && (
          <div className="text-red-600">Failed to load visitor data. Try refreshing.</div>
        )}

        {data && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <StatCard
                title="Last Day"
                value={data.stats.lastDay}
                icon={Clock}
                testId="stat-day"
              />
              <StatCard
                title="Last Week"
                value={data.stats.lastWeek}
                icon={CalendarDays}
                testId="stat-week"
              />
              <StatCard
                title="Last Month"
                value={data.stats.lastMonth}
                icon={CalendarDays}
                testId="stat-month"
              />
              <StatCard
                title="Last Year"
                value={data.stats.lastYear}
                icon={CalendarRange}
                testId="stat-year"
              />
              <StatCard
                title="All Time"
                value={data.stats.allTime}
                icon={Users}
                testId="stat-all-time"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <VisitChart title="Logins — Last Day (by hour)" data={data.series.lastDay} />
              <VisitChart title="Logins — Last Week (by day)" data={data.series.lastWeek} />
              <VisitChart title="Logins — Last Month (by day)" data={data.series.lastMonth} />
              <VisitChart title="Logins — Last Year (by month)" data={data.series.lastYear} />
              <VisitChart title="Logins — All Time" data={data.series.allTime} />
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Who Visited</CardTitle>
              </CardHeader>
              <CardContent>
                {data.visits.length === 0 ? (
                  <p className="text-gray-500">No visits recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-left text-gray-500">
                          <th className="py-2 pr-4">Email</th>
                          <th className="py-2">When</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.visits.map((v) => (
                          <tr key={v.id} className="border-b last:border-0" data-testid={`row-visit-${v.id}`}>
                            <td className="py-2 pr-4 font-medium">{v.email || "(no email)"}</td>
                            <td className="py-2 text-gray-500">
                              {new Date(v.visitedAt).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
