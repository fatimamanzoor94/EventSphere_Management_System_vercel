import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
    ArrowRight,
    Bookmark,
    Building2,
    CalendarCheck2,
    CalendarDays,
    ClipboardList,
    Clock3,
    LayoutDashboard,
    MapPin,
    MessageSquare,
    Store,
    TicketCheck,
    Users
} from "lucide-react";

import { http } from "../../../api/client";
import { useAsync } from "../../../hooks/useAsync";
import { useAuth } from "../../../context/AuthContext";
import Loading from "../../../components/Loading";
import {
    ActivityItem,
    ChartCard,
    EmptyState,
    ErrorState,
    StatCard,
    StatusBadge
} from "../../../components/Ui";
import { PanelIntro } from "./shared";
import { BarPanel, PiePanel, toRows } from "./charts";
import { CHART_COLORS, CHART_STYLE, ROLE_COLORS } from "../../../theme/chartTheme";
import { formatCurrency, formatDateTime } from "../../../utils/format";
import Button from "../../../components/Button";

const statConfig = {
    Admin: (a) => [
        {
            label: "Total users",
            value: a.usersByRole?.reduce((sum, item) => sum + item.count, 0) || 0,
            icon: Users,
            accent: "brand"
        },
        { label: "Expos", value: a.exposByStatus?.reduce((sum, item) => sum + item.count, 0) || 0, icon: CalendarDays, accent: "steel" },
        { label: "Booths", value: a.totalBooths, icon: Store, accent: "amber" },
        { label: "Approved booths", value: a.approvedBooths, icon: TicketCheck, accent: "green" },
        { label: "Total reviews", value: a.totalReviews, icon: MessageSquare, accent: "brand" },
        { label: "Booth revenue", value: formatCurrency(a.boothRevenue), icon: Building2, accent: "green" }
    ],
    Organizer: (a) => [
        { label: "My expos", value: a.totalExpos, icon: CalendarDays, accent: "brand" },
        { label: "Published", value: a.publishedExpos, icon: TicketCheck, accent: "green" },
        { label: "Booths", value: a.totalBooths, icon: Store, accent: "amber" },
        { label: "Available booths", value: a.availableBooths, icon: MapPin, accent: "green" },
        { label: "Applications", value: a.totalApplications, icon: ClipboardList, accent: "steel" },
        { label: "Occupancy", value: `${a.boothOccupancyRate || 0}%`, icon: LayoutDashboard, accent: "brand" }
    ],
    Exhibitor: (a) => [
        { label: "Applications", value: Object.values(a.applications || {}).reduce((s, v) => s + v, 0), icon: ClipboardList },
        { label: "Approved", value: a.applications?.Approved || 0, icon: TicketCheck, accent: "green" },
        { label: "Booth reservations", value: Object.values(a.reservations || {}).reduce((s, v) => s + v, 0), icon: Store, accent: "amber" },
        { label: "Assigned booths", value: a.assignedBooths, icon: MapPin, accent: "steel" },
        { label: "Profile completeness", value: `${a.profileCompleteness || 0}%`, icon: LayoutDashboard },
        { label: "Messages sent", value: a.messagesSent, icon: MessageSquare, accent: "green" }
    ],
    Attendee: (a) => [
        { label: "Expo registrations", value: a.expoRegistrations, icon: CalendarCheck2 },
        { label: "Session registrations", value: a.sessionRegistrations, icon: TicketCheck, accent: "green" },
        { label: "Bookmarks", value: a.bookmarks, icon: Bookmark, accent: "amber" },
        { label: "Sessions attended", value: a.attendedSessions, icon: Clock3, accent: "steel" }
    ]
};

const OverviewPanel = () => {
    const { role } = useAuth();
    const { data, loading, error, run } = useAsync(() => http.get("/analytics/my"), [role]);

    useEffect(() => {
        const handler = () => run().catch(() => {});
        window.addEventListener("eventsphere:attendee-data-changed", handler);
        return () => window.removeEventListener("eventsphere:attendee-data-changed", handler);
    }, [run]);

    if (loading) return <Loading label="Calculating analytics from live data…" />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    const analytics = data.analytics || {};
    const stats = (statConfig[role] || (() => []))(analytics);

    return (
        <div className="space-y-6">
            <PanelIntro title="Overview" description={`${role} workspace at a glance`} />

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {stats.map((stat) => (
                    <StatCard key={stat.label} {...stat} />
                ))}
            </div>

            {role === "Admin" && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <ChartCard title="Users by role">
                        <PiePanel data={toRows(analytics.usersByRole)} />
                    </ChartCard>
                    <ChartCard title="Monthly registrations">
                        <BarPanel data={toRows(analytics.registrationsByMonth)} title="Registrations" color={CHART_COLORS[3]} />
                    </ChartCard>
                    <ChartCard title="Top expos">
                        <BarPanel data={toRows(analytics.topExpos)} title="Registrations" color={CHART_COLORS[1]} />
                    </ChartCard>
                    <ChartCard title="Expos by status">
                        <PiePanel data={toRows(analytics.exposByStatus)} />
                    </ChartCard>
                    <ChartCard title="Booth traffic">
                        <BarPanel data={toRows(analytics.boothTraffic?.topBooths)} title="Views" color={CHART_COLORS[2]} />
                    </ChartCard>
                </div>
            )}

            {role === "Organizer" && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <ChartCard title="Popular sessions">
                        <BarPanel data={toRows(analytics.popularSessions)} title="Registrations" color={CHART_COLORS[1]} />
                    </ChartCard>
                    <ChartCard title="Registrations over time">
                        <BarPanel data={toRows(analytics.registrationsByMonth)} title="Registrations" color={CHART_COLORS[3]} />
                    </ChartCard>
                    <ChartCard title="Booth traffic">
                        <BarPanel data={toRows(analytics.boothTraffic?.topBooths)} title="Views" color={CHART_COLORS[2]} />
                    </ChartCard>
                </div>
            )}

            {role === "Exhibitor" && (
                <div className="grid gap-5 lg:grid-cols-2">
                    <ChartCard title="Application status">
                        <PiePanel data={toRows(analytics.applications)} />
                    </ChartCard>
                    <ChartCard title="Booth reservations">
                        <PiePanel data={toRows(analytics.reservations)} />
                    </ChartCard>
                    <ChartCard title="Booth traffic">
                        <BarPanel data={toRows(analytics.boothTraffic?.topBooths)} title="Views" color={CHART_COLORS[2]} />
                    </ChartCard>
                </div>
            )}

            {role === "Attendee" && (
                <ChartCard
                    title="Your upcoming sessions"
                    action={
                        <Button as={Link} variant="bare" size="bare" className="!gap-1.5 !text-[13px] !text-steel-600 hover:underline" to="/dashboard?tab=registrations">
                            All registrations <ArrowRight className="h-4 w-4" />
                        </Button>
                    }
                >
                    {analytics.upcomingSessions?.length ? (
                        <div className="divide-y divide-line">
                            {analytics.upcomingSessions.slice(0, 5).map((session) => (
                                <div key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                                    <div className="min-w-0">
                                        <p className="text-[13px] font-semibold text-slate-800">{session.title}</p>
                                        <p className="mt-0.5 text-xs text-muted">
                                            {session.expo?.title} · {session.location || "Location TBA"}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs text-slate-500">
                                            {formatDateTime(session.startTime)}
                                        </span>
                                        <StatusBadge value="Registered" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <EmptyState
                            title="No upcoming sessions"
                            description="Browse published expos and register for sessions you like."
                            action={<Button as={Link} variant="primary" size="sm" to="/expos">Explore expos</Button>}
                        />
                    )}
                </ChartCard>
            )}

            {(role === "Admin" || role === "Organizer") && analytics.recentActivity?.length > 0 && (
                <ChartCard title="Recent activity">
                    <div className="divide-y divide-line">
                        {analytics.recentActivity.slice(0, 6).map((log) => (
                            <ActivityItem
                                key={log._id}
                                icon={Clock3}
                                tone="steel"
                                title={log.description}
                                meta={`${log.actor?.fullName || "System"} · ${log.action}`}
                                time={formatDateTime(log.createdAt)}
                            />
                        ))}
                    </div>
                </ChartCard>
            )}

            <section className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-line bg-bg-lavender px-6 py-6">
                <div>
                    <h3 className="text-lg font-bold text-heading">Need help getting started?</h3>
                    <p className="mt-1 text-sm text-text">
                        Our help desk is available inside your workspace.
                    </p>
                </div>
                <Button as={Link} variant="primary" to="/dashboard/support">
                    Open help desk <ArrowRight className="h-4 w-4" />
                </Button>
            </section>
        </div>
    );
};

export default OverviewPanel;
