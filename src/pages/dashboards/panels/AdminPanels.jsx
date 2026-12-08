import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Search, ShieldCheck, Star } from "lucide-react";

import { http } from "../../../api/client";
import { useAsync } from "../../../hooks/useAsync";
import { useToast } from "../../../context/ToastContext";
import Loading from "../../../components/Loading";
import {
    Avatar,
    EmptyState,
    ErrorState,
    Modal,
    Pagination,
    StatusBadge
} from "../../../components/Ui";
import { formatCurrency, formatDate, formatDateTime } from "../../../utils/format";
import { BarPanel, PiePanel, toRows } from "./charts";
import { CHART_COLORS, CHART_STYLE } from "../../../theme/chartTheme";
import { PanelIntro, ResponsiveTable } from "./shared";
import Button from "../../../components/Button";

const Table = ({ headers, children }) => (
    <ResponsiveTable headers={headers} minWidth={640}>
        {children}
    </ResponsiveTable>
);

export const AdminUsersPanel = () => {
    const [query, setQuery] = useState({ search: "", role: "", page: 1 });
    const [draft, setDraft] = useState(query);
    const [selected, setSelected] = useState(null);
    const toast = useToast();

    const params = new URLSearchParams({ page: String(query.page), limit: "15" });
    if (query.search) params.set("search", query.search);
    if (query.role) params.set("role", query.role);

    const { data, loading, error, run } = useAsync(
        () => http.get(`/admin/users?${params.toString()}`),
        [query.search, query.role, query.page]
    );

    const details = useAsync(
        () => (selected ? http.get(`/admin/users/${selected}`) : Promise.resolve(null)),
        [selected],
        { immediate: false }
    );

    /* Run after the selected id is committed so the request closure sees it. */
    useEffect(() => {
        if (!selected) return;
        details.run().catch(() => {});
    }, [selected, details.run]);

    const openUser = (id) => setSelected(id);

    const toggleStatus = async (user) => {
        try {
            await http.patch(`/admin/users/${user._id}`, { isActive: !user.isActive });
            toast.success(`Account ${user.isActive ? "deactivated" : "activated"}.`);
            run();
        } catch (err) {
            toast.error(err.message);
        }
    };

    if (loading) return <Loading label="Loading users…" />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    return (
        <>
            <PanelIntro
                title="Users"
                description="Manage every account, role and activation state on the platform."
            />
            <div className="card overflow-hidden">
            <div className="flex flex-wrap gap-3 border-b border-slate-100 p-4">
                <div className="relative min-w-56 flex-1">
                    <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
                    <input className="input pl-9" placeholder="Search by name or email…" value={draft.search}
                        onChange={(event) => setDraft({ ...draft, search: event.target.value })} />
                </div>
                <select className="input max-w-48" value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })}>
                    <option value="">All roles</option>
                    <option>Admin</option><option>Organizer</option><option>Exhibitor</option><option>Attendee</option>
                </select>
                <Button variant="primary" type="button" onClick={() => setQuery({ ...draft, page: 1 })}>Apply</Button>
            </div>

            {data.users.length === 0 ? <EmptyState title="No users found" /> : (
                <Table headers={["User", "Role", "Status", "Joined", "Actions"]}>
                    {data.users.map((user) => (
                        <tr key={user._id} className="hover:bg-app/60">
                            <td className="px-5 py-3">
                                <div className="flex items-center gap-3">
                                    <Avatar name={user.fullName} size="sm" />
                                    <div>
                                        <p className="font-semibold text-slate-800">{user.fullName}</p>
                                        <p className="text-xs text-slate-500">{user.email}</p>
                                    </div>
                                </div>
                            </td>
                            <td className="px-5 py-3"><StatusBadge value={user.role} /></td>
                            <td className="px-5 py-3">
                                <span className={`badge ${user.isActive ? "bg-success-soft text-heading" : "bg-danger-soft text-heading"}`}>
                                    {user.isActive ? "Active" : "Inactive"}
                                </span>
                            </td>
                            <td className="px-5 py-3 text-slate-500">{formatDate(user.createdAt)}</td>
                            <td className="px-5 py-3">
                                <div className="flex gap-2">
                                    <Button variant="secondary" size="sm" type="button" onClick={() => openUser(user._id)}>Details</Button>
                                    <Button variant="secondary" size="sm" type="button" onClick={() => toggleStatus(user)}>
                                        {user.isActive ? "Deactivate" : "Activate"}
                                    </Button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </Table>
            )}
            <Pagination pagination={data.pagination} onPage={(page) => setQuery({ ...query, page })} />

            <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="User details">
                {details.loading && <Loading label="Loading details…" />}
                {details.data?.user && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <Avatar name={details.data.user.fullName} size="lg" />
                            <div>
                                <p className="font-bold text-heading">{details.data.user.fullName}</p>
                                <p className="text-sm text-slate-500">{details.data.user.email}</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {Object.entries(details.data.activity || {}).map(([key, value]) => (
                                <div key={key} className="rounded-xl bg-app p-3 text-center">
                                    <p className="text-lg font-bold text-heading">{value}</p>
                                    <p className="text-[11px] capitalize text-slate-500">{key}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </Modal>
            </div>
        </>
    );
};

export const AdminExposPanel = () => {
    const toast = useToast();
    const { data, loading, error, run } = useAsync(() => http.get("/admin/expos?limit=50"), []);

    const changeStatus = async (expo, status) => {
        try {
            await http.patch(`/admin/expos/${expo._id}/status`, { status });
            toast.success(`Expo ${status.toLowerCase()} successfully.`);
            run();
        } catch (err) {
            toast.error(err.message);
        }
    };

    if (loading) return <Loading label="Loading expos…" />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    return (
        <>
            <PanelIntro
                title="Expos"
                description="Review, publish or cancel exhibitions across the platform."
            />
            <div className="card overflow-hidden">
            {data.expos.length === 0 ? <EmptyState title="No expos on the platform" /> : (
                <Table headers={["Expo", "Organizer", "Status", "Dates", "Actions"]}>
                    {data.expos.map((expo) => (
                        <tr key={expo._id} className="hover:bg-app/60">
                            <td className="px-5 py-3">
                                <p className="font-semibold text-slate-800">{expo.title}</p>
                                <p className="text-xs text-slate-500">{expo.city}</p>
                            </td>
                            <td className="px-5 py-3 text-slate-600">{expo.organizer?.fullName || "—"}</td>
                            <td className="px-5 py-3"><StatusBadge value={expo.status} /></td>
                            <td className="px-5 py-3 text-xs text-slate-500">{formatDate(expo.startDate)}</td>
                            <td className="px-5 py-3">
                                <div className="flex flex-wrap gap-2">
                                    {expo.status !== "Published" && (
                                        <Button variant="secondary" size="sm" type="button" onClick={() => changeStatus(expo, "Published")}>Publish</Button>
                                    )}
                                    {expo.status !== "Cancelled" && (
                                        <Button variant="danger" size="sm" type="button" onClick={() => changeStatus(expo, "Cancelled")}>Cancel</Button>
                                    )}
                                    <Button as={Link} variant="secondary" size="sm" to={`/expos/${expo._id}`}>View</Button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </Table>
            )}
            <Pagination pagination={data.pagination} onPage={() => {}} />
            </div>
        </>
    );
};

export const AdminActivityPanel = () => {
    const [page, setPage] = useState(1);
    const { data, loading, error, run } = useAsync(
        () => http.get(`/admin/activity-logs?page=${page}&limit=30`),
        [page]
    );

    if (loading) return <Loading label="Loading activity log…" />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    return (
        <>
            <PanelIntro
                title="Activity log"
                description="Trace administrative actions and platform events."
            />
            <div className="card overflow-hidden">
            {data.logs.length === 0 ? <EmptyState title="No activity recorded" /> : (
                <Table headers={["Action", "Description", "Actor", "When"]}>
                    {data.logs.map((log) => (
                        <tr key={log._id}>
                            <td className="px-5 py-3"><span className="badge bg-slate-100 text-slate-600">{log.action}</span></td>
                            <td className="px-5 py-3 text-slate-700">{log.description}</td>
                            <td className="px-5 py-3 text-slate-500">{log.actor?.fullName || "System"}</td>
                            <td className="px-5 py-3 text-xs text-slate-500">{formatDateTime(log.createdAt)}</td>
                        </tr>
                    ))}
                </Table>
            )}
            <Pagination pagination={data.pagination} onPage={setPage} />
            </div>
        </>
    );
};

export const AdminReportsPanel = () => {
    const { data, loading, error, run } = useAsync(() => http.get("/admin/report"), []);
    const { data: analyticsData } = useAsync(() => http.get("/analytics/admin"), []);

    if (loading) return <Loading label="Generating report from live data…" />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    const report = data.report;
    const analytics = analyticsData?.analytics || {};

    return (
        <>
            <PanelIntro
                title="Reports"
                description="Live platform totals generated from MongoDB aggregations."
            />
            <div className="space-y-5">
            <div className="card p-5">
                <div className="flex items-center justify-between">
                    <h3 className="font-bold text-heading">Platform report</h3>
                    <Button variant="secondary" size="sm" type="button" onClick={run}>
                        <RefreshCw className="h-4 w-4" /> Refresh
                    </Button>
                </div>
                <p className="mt-1 text-xs text-slate-500">Generated {formatDateTime(report.generatedAt)} from MongoDB.</p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {Object.entries(report.usersByRole || {}).map(([role, count]) => (
                        <div key={role} className="rounded-xl bg-app p-4">
                            <p className="text-xs text-slate-500">{role}s</p>
                            <p className="text-xl font-bold text-heading">{count}</p>
                        </div>
                    ))}
                    <div className="rounded-xl p-4" style={{ background: "#E7F6ED" }}>
                        <p className="text-xs" style={{ color: CHART_COLORS[7] }}>Booth revenue</p>
                        <p className="text-xl font-bold" style={{ color: CHART_COLORS[7] }}>{formatCurrency(report.boothRevenue)}</p>
                    </div>
                </div>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
                <div className="card p-5">
                    <h3 className="font-bold text-heading">Expos by status</h3>
                    <div className="mt-3"><PiePanel data={toRows(analytics.exposByStatus)} /></div>
                </div>
                <div className="card p-5">
                    <h3 className="font-bold text-heading">Monthly registrations</h3>
                    <div className="mt-3"><BarPanel data={toRows(analytics.registrationsByMonth)} title="Registrations" color={CHART_COLORS[3]} /></div>
                </div>
                <div className="card p-5">
                    <h3 className="font-bold text-heading">Application statuses</h3>
                    <div className="mt-3"><PiePanel data={toRows(report.applicationsByStatus)} /></div>
                </div>
                <div className="card p-5">
                    <h3 className="font-bold text-heading">Reservation statuses</h3>
                    <div className="mt-3"><PiePanel data={toRows(report.reservationsByStatus)} /></div>
                </div>
            </div>
            <p className="flex items-center gap-2 text-xs text-muted">
                <ShieldCheck className="h-4 w-4" /> All figures are derived from live MongoDB aggregations.
            </p>
            </div>
        </>
    );
};

export const AdminFeedbackPanel = () => {
    const toast = useToast();
    const { data, loading, error, run } = useAsync(() => http.get("/feedback?limit=50"), []);

    const review = async (item) => {
        try {
            await http.patch(`/feedback/${item._id}/review`, {
                status: item.status === "Reviewed" ? "New" : "Reviewed"
            });
            toast.success("Feedback updated.");
            run();
        } catch (err) {
            toast.error(err.message);
        }
    };

    if (loading) return <Loading label="Loading feedback…" />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    return (
        <>
            <PanelIntro
                title="Feedback"
                description="Review attendee feedback and the live rating summary."
            />
            <div className="card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-app px-5 py-3 text-sm">
                <Star className="h-4 w-4 text-royal" />
                <span className="font-semibold text-slate-700">Average rating: {data.summary?.averageRating || 0}</span>
                <span className="text-muted">· {data.total} review(s)</span>
            </div>
            {data.feedback.length === 0 ? <EmptyState title="No feedback submitted" /> : (
                <Table headers={["User", "Rating", "Comment", "Status", "Action"]}>
                    {data.feedback.map((item) => (
                        <tr key={item._id}>
                            <td className="px-5 py-3 text-slate-700">
                                <p>{item.displayName || item.user?.fullName || item.name || "Anonymous"}</p>
                                {(item.displayEmail || item.user?.email || item.email) && (
                                    <p className="mt-0.5 text-xs text-muted">{item.displayEmail || item.user?.email || item.email}</p>
                                )}
                            </td>
                            <td className="px-5 py-3 text-royal">{"★".repeat(item.rating || 0)}</td>
                            <td className="px-5 py-3 text-slate-600">{item.comment}</td>
                            <td className="px-5 py-3"><StatusBadge value={item.status} /></td>
                            <td className="px-5 py-3">
                                <Button variant="secondary" size="sm" type="button" onClick={() => review(item)}>
                                    {item.status === "Reviewed" ? "Reopen" : "Mark reviewed"}
                                </Button>
                            </td>
                        </tr>
                    ))}
                </Table>
            )}
            <Pagination pagination={data.pagination} onPage={() => {}} />
            </div>
        </>
    );
};