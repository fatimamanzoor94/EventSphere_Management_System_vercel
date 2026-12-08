/**
 * Single source of truth for dashboard chart colors and shared Recharts styling.
 * Keep chart data/logic elsewhere; import from here for all chart visuals.
 */

export const CHART_COLORS = [
    "#2E2560", // royal purple / dark
    "#5B84D9", // blue
    "#D946A6", // event pink
    "#8064A8", // soft violet
    "#9FB4EE",
    "#F0A6D4",
    "#B7A3DB",
    "#34B27B"
];

export const ROLE_COLORS = {
    admin: "#2E2560",
    attendee: "#5B84D9",
    exhibitor: "#D946A6",
    organizer: "#8064A8"
};

export const STATUS_COLOR_MAP = {
    success: "#34B27B",
    pending: "#F59E0B",
    danger: "#DC2626",
    neutral: "#9AA0C0",
    info: "#5B84D9"
};

const STATUS_ALIASES = {
    approved: STATUS_COLOR_MAP.success,
    confirmed: STATUS_COLOR_MAP.success,
    published: STATUS_COLOR_MAP.success,
    active: STATUS_COLOR_MAP.success,
    available: STATUS_COLOR_MAP.success,
    completed: STATUS_COLOR_MAP.success,
    registered: STATUS_COLOR_MAP.success,
    scheduled: STATUS_COLOR_MAP.info,
    "in progress": STATUS_COLOR_MAP.info,
    open: STATUS_COLOR_MAP.info,
    pending: STATUS_COLOR_MAP.pending,
    reserved: STATUS_COLOR_MAP.pending,
    draft: STATUS_COLOR_MAP.neutral,
    blocked: STATUS_COLOR_MAP.neutral,
    cancelled: STATUS_COLOR_MAP.danger,
    canceled: STATUS_COLOR_MAP.danger,
    rejected: STATUS_COLOR_MAP.danger,
    closed: STATUS_COLOR_MAP.neutral
};

export const getStatusColor = (status) => {
    const key = String(status || "").trim().toLowerCase();
    return STATUS_ALIASES[key] || STATUS_COLOR_MAP.neutral;
};

export const getRoleColor = (role) => {
    const key = String(role || "").trim().toLowerCase();
    return ROLE_COLORS[key] || null;
};

export const getSeriesColor = (name, index = 0) => {
    return getRoleColor(name) || getStatusColor(name) || CHART_COLORS[index % CHART_COLORS.length];
};

export const getChartColors = (data = []) => {
    if (!Array.isArray(data)) return [];
    return data.map((item, index) => getSeriesColor(item?.name, index));
};

export const CHART_GRADIENTS = {
    primary: {
        id: "chart-gradient-primary",
        stroke: "#8064A8",
        from: "rgba(128,100,168,0.28)",
        to: "rgba(128,100,168,0)"
    },
    secondary: {
        id: "chart-gradient-secondary",
        stroke: "#D946A6",
        from: "rgba(217,70,166,0.22)",
        to: "rgba(217,70,166,0)"
    }
};

export const CHART_STYLE = {
    grid: "#E4DDF0",
    axis: "#6B6889",
    axisFontSize: 12,
    tooltip: {
        background: "#FFFFFF",
        border: "1px solid #E4DDF0",
        borderRadius: 12,
        boxShadow: "0 10px 30px rgba(48,36,92,0.12)",
        color: "#3B3857",
        titleColor: "#15132D"
    },
    centerLabel: "#6B6889",
    centerValue: "#15132D",
    emptyBg: "#EEF2FF",
    emptyIcon: "#8064A8"
};

export const chartAnimation = {
    duration: 700,
    easing: "ease-out",
    isDisabled: () =>
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
};

export const chartTooltipContentStyle = {
    background: CHART_STYLE.tooltip.background,
    borderRadius: CHART_STYLE.tooltip.borderRadius,
    border: CHART_STYLE.tooltip.border,
    boxShadow: CHART_STYLE.tooltip.boxShadow,
    color: CHART_STYLE.tooltip.color,
    fontSize: 12
};

export const chartTooltipLabelStyle = {
    color: CHART_STYLE.tooltip.titleColor,
    fontWeight: 700,
    marginBottom: 2
};

export const chartTooltipItemStyle = {
    color: CHART_STYLE.tooltip.color,
    padding: 0
};
