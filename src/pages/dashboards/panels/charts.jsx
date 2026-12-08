import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from "recharts";
import { Inbox } from "lucide-react";

import {
    CHART_COLORS,
    CHART_GRADIENTS,
    CHART_STYLE,
    chartAnimation,
    chartTooltipContentStyle,
    chartTooltipItemStyle,
    chartTooltipLabelStyle,
    getChartColors,
    getStatusColor
} from "../../../theme/chartTheme";

export const STATUS_COLORS = {
    Pending: getStatusColor("Pending"),
    Approved: getStatusColor("Approved"),
    Rejected: getStatusColor("Rejected"),
    Cancelled: getStatusColor("Cancelled"),
    Scheduled: getStatusColor("Scheduled"),
    Available: getStatusColor("Available"),
    Reserved: getStatusColor("Reserved"),
    Assigned: getStatusColor("Assigned"),
    Occupied: getStatusColor("Occupied"),
    Blocked: getStatusColor("Blocked"),
    Draft: getStatusColor("Draft"),
    Published: getStatusColor("Published"),
    Active: getStatusColor("Active"),
    "In Progress": getStatusColor("In Progress"),
    Open: getStatusColor("Open"),
    Closed: getStatusColor("Closed"),
    Registered: getStatusColor("Registered"),
    Confirmed: getStatusColor("Confirmed")
};

import { Component } from "react";

const clampHeight = (height) => {
    if (typeof window !== "undefined" && window.innerWidth < 640) {
        return Math.max(220, Math.min(height, 260));
    }
    return height;
};

const toNumber = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
};

const pickName = (item, fallback) => {
    const candidates = [
        item?.name,
        item?.label,
        item?.role,
        item?.status,
        item?.month,
        item?.date,
        item?.title,
        item?.boothNumber,
        item?.boothName,
        item?.sessionTitle
    ];
    const found = candidates.find((v) => v !== undefined && v !== null && String(v).trim() !== "");
    return found !== undefined ? String(found) : String(fallback ?? "");
};

const pickValue = (item) => {
    const candidates = [item?.value, item?.count, item?.registrations, item?.views, item?.total];
    const found = candidates.find((v) => v !== undefined && v !== null && v !== "");
    return toNumber(found);
};

const normalizeRows = (value) => {
    try {
        if (Array.isArray(value)) {
            return value
                .map((item, index) => {
                    if (item == null) return null;
                    if (typeof item !== "object") {
                        return { name: String(item), value: 1 };
                    }
                    return {
                        ...item,
                        name: pickName(item, `Item ${index + 1}`),
                        value: pickValue(item)
                    };
                })
                .filter(Boolean);
        }
        if (value && typeof value === "object") {
            return Object.entries(value).map(([name, count]) => ({
                name: String(name),
                value: toNumber(count)
            }));
        }
        return [];
    } catch (error) {
        console.error("Chart data normalization failed:", error, value);
        return [];
    }
};

const summarizeChart = (title, data) => {
    const total = (data || []).reduce((sum, item) => sum + toNumber(item?.value), 0);
    const parts = (data || [])
        .slice(0, 4)
        .map((item) => `${item.name}: ${item.value}`)
        .join(", ");
    return `${title}. Total ${total}${parts ? `. ${parts}` : ""}.`;
};

const tooltipStyle = chartTooltipContentStyle;

export const toRows = (value) => normalizeRows(value);

const EmptyChart = () => (
    <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-sm">
        <span
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ background: CHART_STYLE.emptyBg, color: CHART_STYLE.emptyIcon }}
            aria-hidden="true"
        >
            <Inbox className="h-5 w-5" />
        </span>
        <span style={{ color: CHART_STYLE.axis }}>No data available yet</span>
    </div>
);

const ChartError = ({ height }) => (
    <div
        className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-sm"
        style={{ height, color: CHART_STYLE.axis }}
        role="status"
        aria-live="polite"
    >
        <span
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ background: "#FDEAEA", color: "#DC2626" }}
            aria-hidden="true"
        >
            <Inbox className="h-5 w-5" />
        </span>
        <span>Chart could not be loaded</span>
    </div>
);

class ChartBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        console.error("Chart render failed:", error, info);
    }

    render() {
        if (this.state.hasError) return <ChartError height={this.props.height} />;
        return this.props.children;
    }
}

const Legend = ({ data, colors }) => (
    <div className="chart-legend mt-2" aria-label="Chart legend">
        {data.map((item, index) => (
            <div key={`${item.name}-${index}`} className="chart-legend-item">
                <span
                    className="chart-legend-swatch rounded-full"
                    style={{ background: colors[index], width: 8, height: 8, borderRadius: 999 }}
                    aria-hidden="true"
                />
                <span style={{ color: CHART_STYLE.axis, fontSize: 12 }}>
                    {item.name} · {item.value}
                </span>
            </div>
        ))}
    </div>
);

export const PiePanel = ({ data, height = 250, totalLabel = "Total" }) => {
    const chartHeight = clampHeight(height);
    const reducedMotion = chartAnimation.isDisabled();
    const rows = normalizeRows(data);
    const hasData = rows.length > 0;
    const hasPositiveValue = rows.some((item) => toNumber(item.value) > 0);
    const safeData = hasPositiveValue ? rows.filter((item) => toNumber(item.value) > 0) : rows;
    const total = rows.reduce((sum, item) => sum + toNumber(item.value), 0);
    const colors = getChartColors(safeData);
    const ariaLabel = summarizeChart(`${totalLabel} distribution chart`, safeData);

    return (
        <ChartBoundary height={chartHeight}>
            {!hasData || !hasPositiveValue ? (
                <div style={{ height: chartHeight }}><EmptyChart /></div>
            ) : (
                <div className="flex h-full flex-col" role="img" aria-label={ariaLabel}>
                    <div className="relative min-w-0" style={{ height: Math.max(170, chartHeight - 52) }}>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                            <span className="text-[11px] uppercase tracking-[0.08em]" style={{ color: CHART_STYLE.centerLabel }}>
                                {totalLabel}
                            </span>
                            <span className="text-2xl font-extrabold leading-none" style={{ color: CHART_STYLE.centerValue }}>
                                {total.toLocaleString()}
                            </span>
                        </div>
                        <div className="h-full w-full min-w-0">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={safeData}
                                        dataKey="value"
                                        nameKey="name"
                                        innerRadius="62%"
                                        outerRadius="84%"
                                        paddingAngle={3}
                                        stroke="#FFFFFF"
                                        strokeWidth={2}
                                        isAnimationActive={!reducedMotion}
                                        animationDuration={chartAnimation.duration}
                                        animationEasing={chartAnimation.easing}
                                    >
                                        {safeData.map((item, index) => (
                                            <Cell key={`${item.name}-${index}`} fill={colors[index]} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={tooltipStyle}
                                        labelStyle={chartTooltipLabelStyle}
                                        itemStyle={chartTooltipItemStyle}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                    <Legend data={safeData} colors={colors} />
                </div>
            )}
        </ChartBoundary>
    );
};

export const DonutPanel = PiePanel;

export const BarPanel = ({ data, title, color = CHART_COLORS[0], height = 250, secondary = false }) => {
    const chartHeight = clampHeight(height);
    const reducedMotion = chartAnimation.isDisabled();
    const rows = normalizeRows(data);
    const hasData = rows.length > 0;
    const hasPositiveValue = rows.some((item) => toNumber(item.value) > 0);
    const safeData = hasPositiveValue ? rows : [];
    const barFill = secondary ? CHART_COLORS[1] : color;
    const gradientId = `bar-${String(title || "bar").replace(/[^a-z0-9]/gi, "-")}-${secondary ? "s" : "p"}`;
    const ariaLabel = summarizeChart(`${title || "Bar"} chart`, rows);

    return (
        <ChartBoundary height={chartHeight}>
            {!hasData || !hasPositiveValue ? (
                <div style={{ height: chartHeight }}><EmptyChart /></div>
            ) : (
                <div className="w-full min-w-0" style={{ height: chartHeight }} role="img" aria-label={ariaLabel}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={safeData} margin={{ top: 8, right: 8, left: -20, bottom: 4 }} barCategoryGap="24%">
                            <defs>
                                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={barFill} stopOpacity={1} />
                                    <stop offset="100%" stopColor={barFill} stopOpacity={0.8} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="4 4" stroke={CHART_STYLE.grid} vertical={false} />
                            <XAxis
                                dataKey="name"
                                tick={{ fill: CHART_STYLE.axis, fontSize: CHART_STYLE.axisFontSize }}
                                axisLine={false}
                                tickLine={false}
                                interval="preserveStartEnd"
                            />
                            <YAxis
                                tick={{ fill: CHART_STYLE.axis, fontSize: CHART_STYLE.axisFontSize }}
                                axisLine={false}
                                tickLine={false}
                                allowDecimals={false}
                                width={36}
                            />
                            <Tooltip
                                cursor={{ fill: "rgba(128,100,168,0.08)" }}
                                contentStyle={tooltipStyle}
                                labelStyle={chartTooltipLabelStyle}
                                itemStyle={chartTooltipItemStyle}
                            />
                            <Bar
                                dataKey="value"
                                name={title}
                                fill={`url(#${gradientId})`}
                                radius={[10, 10, 0, 0]}
                                maxBarSize={44}
                                isAnimationActive={!reducedMotion}
                                animationDuration={chartAnimation.duration}
                                animationEasing={chartAnimation.easing}
                                activeBar={{ style: { filter: "brightness(1.08)" } }}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            )}
        </ChartBoundary>
    );
};

export const LinePanel = ({ data, title = "Value", height = 250 }) => {
    const chartHeight = clampHeight(height);
    const reducedMotion = chartAnimation.isDisabled();
    const grad = CHART_GRADIENTS.primary;
    const rows = normalizeRows(data);
    const hasData = rows.length > 0;
    const hasPositiveValue = rows.some((item) => toNumber(item.value) > 0);
    const safeData = hasPositiveValue ? rows : [];
    const ariaLabel = summarizeChart(`${title} trend chart`, rows);

    return (
        <ChartBoundary height={chartHeight}>
            {!hasData || !hasPositiveValue ? (
                <div style={{ height: chartHeight }}><EmptyChart /></div>
            ) : (
                <div className="w-full min-w-0" style={{ height: chartHeight }} role="img" aria-label={ariaLabel}>
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={safeData} margin={{ top: 10, right: 10, left: -20, bottom: 4 }}>
                            <defs>
                                <linearGradient id={grad.id} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={grad.from} stopOpacity={1} />
                                    <stop offset="100%" stopColor={grad.to} stopOpacity={1} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="4 4" stroke={CHART_STYLE.grid} vertical={false} />
                            <XAxis
                                dataKey="name"
                                tick={{ fill: CHART_STYLE.axis, fontSize: CHART_STYLE.axisFontSize }}
                                axisLine={false}
                                tickLine={false}
                                interval="preserveStartEnd"
                            />
                            <YAxis
                                tick={{ fill: CHART_STYLE.axis, fontSize: CHART_STYLE.axisFontSize }}
                                axisLine={false}
                                tickLine={false}
                                allowDecimals={false}
                                width={36}
                            />
                            <Tooltip
                                contentStyle={tooltipStyle}
                                labelStyle={chartTooltipLabelStyle}
                                itemStyle={chartTooltipItemStyle}
                            />
                            <Area
                                type="monotone"
                                dataKey="value"
                                name={title}
                                stroke={grad.stroke}
                                strokeWidth={2.5}
                                fill={`url(#${grad.id})`}
                                dot={false}
                                activeDot={{ r: 4, fill: "#FFFFFF", stroke: grad.stroke, strokeWidth: 2 }}
                                isAnimationActive={!reducedMotion}
                                animationDuration={chartAnimation.duration}
                                animationEasing={chartAnimation.easing}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            )}
        </ChartBoundary>
    );
};

export const TrendPanel = LinePanel;
