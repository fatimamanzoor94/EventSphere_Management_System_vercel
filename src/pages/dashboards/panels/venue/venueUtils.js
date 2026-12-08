import { useEffect, useState } from "react";

/* Shared helpers for the organizer venue workspace. */

export const BOOKED_STATUSES = ["Booked", "Reserved", "Assigned", "Occupied"];
export const BLOCKED_STATUSES = ["Blocked", "Unavailable"];

export const isBlockedStatus = (status) =>
    BLOCKED_STATUSES.includes(status);

export const isBookedStatus = (status) => BOOKED_STATUSES.includes(status);

export const boothTone = (status) => {
    if (status === "Available") return "available";
    if (isBookedStatus(status)) return "booked";
    return "blocked";
};

export const statusBarClass = (status) => {
    const tone = boothTone(status);
    if (tone === "available") return "bg-success";
    if (tone === "booked") return "bg-violet";
    return "bg-muted";
};

export const areaLabel = (booth) => {
    const direct = Number(booth?.area);
    if (booth?.area != null && Number.isFinite(direct)) return `${direct} m²`;

    const width = Number(booth?.size?.width);
    const length = Number(booth?.size?.length);
    return Number.isFinite(width) && Number.isFinite(length)
        ? `${width * length} m²`
        : "—";
};

export const countLabel = (count, singular, plural = `${singular}s`) =>
    `${count} ${count === 1 ? singular : plural}`;

export const locationLabel = (booth) => {
    const row = booth?.location?.row;
    const column = booth?.location?.column;
    if (!row && !column) return "—";
    return `Row ${row || "—"} · Col ${column || "—"}`;
};

export const useDebouncedValue = (value, delay = 300) => {
    const [debounced, setDebounced] = useState(value);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebounced(value), delay);
        return () => window.clearTimeout(timer);
    }, [value, delay]);

    return debounced;
};

export const pageRange = (pagination, limit) => {
    const total = Number(pagination?.total) || 0;
    const currentPage = Number(pagination?.currentPage) || 1;
    const pageSize = Number(limit) || 10;

    if (total === 0) return { from: 0, to: 0, total };

    return {
        from: (currentPage - 1) * pageSize + 1,
        to: Math.min(currentPage * pageSize, total),
        total
    };
};

export const pageNumbers = (currentPage, totalPages) => {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages = new Set([1, totalPages, currentPage]);
    if (currentPage - 1 > 1) pages.add(currentPage - 1);
    if (currentPage + 1 < totalPages) pages.add(currentPage + 1);

    const sorted = [...pages].sort((a, b) => a - b);
    const result = [];

    sorted.forEach((page, index) => {
        if (index > 0 && page - sorted[index - 1] > 1) result.push("ellipsis");
        result.push(page);
    });

    return result;
};

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
