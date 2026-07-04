import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowLeft, Users, Clock, CalendarDays, CalendarRange } from "lucide-react";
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
  email: string | null;
  name: string | null;
  visitedAt: string;
}

interface SeriesPoint {
  label: string;
  count: number;
}

interface AdminData {
  visits: VisitRow[];
  totals: { allTime: number; last24h: number; lastMonth: number; lastYear: number };
  series: {
    last24h: SeriesPoint[];
    lastMonth: SeriesPoint[];
    lastYear: SeriesPoint[];
    allTime: SeriesPoint[];
  };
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
  const { user, isLoading: authLoading, getToken } = useAuth();

  const { data, isLoading, error } = useQuery<AdminData>({
    queryKey: ["/api/admin/visits"],
    enabled: !!user?.isAdmin,
    queryFn: async () => {
      const token = await getToken();
      const res = await fetch("/api/admin/visits", {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Failed to fetch visitor data");
      return res.json();
    },
  });

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-500">
        Loading...
      </div>
    );
  }

  if (!user?.isAdmin) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center p-8">
        <h1 className="text-2xl font-bold">Not authorized</h1>
        <p className="text-gray-500">This page is only available to the site administrator.</p>
        <Link href="/">
          <Button variant="outline" data-testid="button-back-home">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to app
          </Button>
        </Link>
      </div>
    );
  }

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

        {isLoading && <div className="text-gray-500">Loading visitor data...</div>}
        {error && (
          <div className="text-red-600">Failed to load visitor data. Try refreshing.</div>
        )}

        {data && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="All Time Visitors"
                value={data.totals.allTime}
                icon={Users}
                testId="stat-all-time"
              />
              <StatCard
                title="Last 24 Hours"
                value={data.totals.last24h}
                icon={Clock}
                testId="stat-24h"
              />
              <StatCard
                title="Last Month"
                value={data.totals.lastMonth}
                icon={CalendarDays}
                testId="stat-month"
              />
              <StatCard
                title="Last Year"
                value={data.totals.lastYear}
                icon={CalendarRange}
                testId="stat-year"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <VisitChart title="Visits — Last 24 Hours (by hour)" data={data.series.last24h} />
              <VisitChart title="Visits — Last Month (by day)" data={data.series.lastMonth} />
              <VisitChart title="Visits — Last Year (by month)" data={data.series.lastYear} />
              <VisitChart title="Visits — All Time (by month)" data={data.series.allTime} />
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
                          <th className="py-2 pr-4">Name</th>
                          <th className="py-2">When</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.visits.map((v, i) => (
                          <tr key={i} className="border-b last:border-0" data-testid={`row-visit-${i}`}>
                            <td className="py-2 pr-4 font-medium">{v.email || "(no email)"}</td>
                            <td className="py-2 pr-4">{v.name || "—"}</td>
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
