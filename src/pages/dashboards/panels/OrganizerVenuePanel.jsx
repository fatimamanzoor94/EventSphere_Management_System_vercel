import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Building2, Store, X } from "lucide-react";

import { http } from "../../../api/client";
import { useAsync } from "../../../hooks/useAsync";
import { useExpoLiveUpdates } from "../../../hooks/useExpoLiveUpdates";
import { useToast } from "../../../context/ToastContext";
import Button from "../../../components/Button";
import { Field, Modal } from "../../../components/Ui";
import {
    BOOTH_FILTER_STATUSES,
    BOOTH_RULES,
    HALL_RULES,
    HALL_STATUSES,
    QUICK_FACILITIES,
    buildVenueCsv,
    downloadCsv,
    firstErrorKey,
    formatAreaPreview,
    formatPricePreview,
    validateBooth,
    validateHall
} from "../../../utils/venue";
import BoothsTab from "./venue/BoothsTab";
import HallsTab from "./venue/HallsTab";
import VenueHeader from "./venue/VenueHeader";
import VenueKpis from "./venue/VenueKpis";
import VenueTabs from "./venue/VenueTabs";
import {
    isBlockedStatus,
    isBookedStatus,
    useDebouncedValue
} from "./venue/venueUtils";

const defaults = {
    hallFilters: {
        search: "",
        status: "",
        page: 1,
        limit: 10,
        sortBy: "hallName",
        order: "asc"
    },
    boothFilters: {
        hallId: "",
        status: "",
        search: "",
        page: 1,
        limit: 10,
        sortBy: "boothNumber",
        order: "asc"
    }
};

const emptyHall = (expo = "") => ({
    expo,
    hallName: "",
    hallCode: "",
    description: "",
    totalArea: 1000,
    maxBoothCapacity: 20,
    status: "Active"
});

const emptyBooth = (hall = "") => ({
    hall,
    boothNumber: "",
    boothName: "",
    description: "",
    price: "",
    width: 3,
    length: 3,
    row: "A",
    column: "1",
    x: 80,
    y: 100,
    layoutWidth: 86,
    layoutHeight: 66,
    facilities: [],
    status: "Available",
    bulkStart: 1,
    bulkCount: 1,
    bulkPrefix: ""
});

const asText = (value) => String(value ?? "").trim();

const snapshot = (value) => JSON.parse(JSON.stringify(value));

const hallToForm = (hall) => ({
    expo: hall.expo?._id || hall.expo || "",
    hallName: hall.hallName || "",
    hallCode: hall.hallCode || "",
    description: hall.description || "",
    totalArea: hall.totalArea ?? "",
    maxBoothCapacity: hall.maxBoothCapacity ?? "",
    status: hall.status || "Active"
});

const boothToForm = (booth) => ({
    hall: booth.hall?._id || booth.hall || "",
    boothNumber: booth.boothNumber || "",
    boothName: booth.boothName || "",
    description: booth.description || "",
    price: booth.price ?? "",
    width: booth.size?.width ?? "",
    length: booth.size?.length ?? "",
    row: booth.location?.row || "A",
    column: booth.location?.column || "1",
    x: booth.position?.x ?? 80,
    y: booth.position?.y ?? 100,
    layoutWidth: booth.layout?.width ?? 86,
    layoutHeight: booth.layout?.height ?? 66,
    facilities: Array.isArray(booth.facilities) ? [...booth.facilities] : [],
    status: booth.status || "Available",
    bulkStart: 1,
    bulkCount: 1,
    bulkPrefix: ""
});

const suggestBoothNumber = (booths = []) => {
    const used = new Set(
        booths.map((booth) => String(booth.boothNumber || "").toUpperCase())
    );

    for (let number = 1; number <= 1000; number += 1) {
        if (!used.has(String(number))) return String(number);
    }

    return "";
};

const buildBulkItems = (form = {}) => {
    const start = Number.parseInt(form.bulkStart, 10) || 1;
    const count = Number.parseInt(form.bulkCount, 10) || 0;
    const prefix = asText(form.bulkPrefix).toUpperCase();
    const width = Number(form.layoutWidth) || 86;
    const height = Number(form.layoutHeight) || 66;
    const originX = Number(form.x) || 0;
    const originY = Number(form.y) || 0;

    return Array.from({ length: Math.max(0, Math.min(count, 50)) }, (_, index) => {
        const gridIndex = start - 1 + index;
        const rowIndex = Math.floor(gridIndex / 100);
        const column = (gridIndex % 100) + 1;
        const row = String.fromCharCode(65 + rowIndex);

        return {
            boothNumber: `${prefix}${start + index}`.toUpperCase(),
            boothName: form.boothName
                ? `${asText(form.boothName)} ${start + index}`
                : "",
            description: asText(form.description),
            price: Number(form.price),
            size: {
                width: Number(form.width),
                length: Number(form.length)
            },
            location: { row, column: String(column) },
            position: {
                x: originX + (index % 6) * (width + 12),
                y: originY + Math.floor(index / 6) * (height + 12)
            },
            layout: {
                width,
                height,
                shape: "rect"
            },
            facilities: form.facilities || [],
            status: form.status || "Available"
        };
    });
};

const listParams = (filters, expoId, { forExport = false } = {}) => {
    const params = {};

    if (expoId) params.expoId = expoId;
    if (filters.status) params.status = filters.status;
    if (filters.search) params.search = filters.search;
    if (filters.hallId) params.hallId = filters.hallId;

    if (forExport) {
        params.page = 1;
        params.limit = 50;
    } else {
        params.page = filters.page;
        params.limit = filters.limit;
        params.sortBy = filters.sortBy;
        params.order = filters.order;
    }

    return params;
};

const serverFieldMap = {
    "size.width": "width",
    "size.length": "length",
    "location.row": "row",
    "location.column": "column",
    "position.x": "x",
    "position.y": "y",
    "booths.*.boothNumber": "bulkCount",
    "booths.*.price": "price"
};

const ConfirmDialog = ({
    open,
    title,
    message,
    confirmLabel,
    danger = false,
    busy = false,
    onClose,
    onConfirm
}) => (
    <Modal
        open={open}
        onClose={onClose}
        title={title}
        size="sm"
        busy={busy}
        footer={
            <Button
                variant={danger ? "danger" : "primary"}
                loading={busy}
                disabled={busy}
                onClick={onConfirm}
            >
                {confirmLabel}
            </Button>
        }
    >
        <p className="text-sm leading-relaxed text-slate-700">{message}</p>
    </Modal>
);

const OrganizerVenuePanel = () => {
    const toast = useToast();
    const fieldRefs = useRef({});
    const [searchParams, setSearchParams] = useSearchParams();

    const [expoId, setExpoId] = useState(
        () => searchParams.get("expo") || ""
    );
    const [hallFilters, setHallFilters] = useState(defaults.hallFilters);
    const [boothFilters, setBoothFilters] = useState(defaults.boothFilters);
    const [hallModal, setHallModal] = useState(null);
    const [boothModal, setBoothModal] = useState(null);
    const [errors, setErrors] = useState({});
    const [saving, setSaving] = useState(false);
    const [confirmDialog, setConfirmDialog] = useState(null);
    const [confirming, setConfirming] = useState(false);
    const [discardTarget, setDiscardTarget] = useState(null);
    const [exporting, setExporting] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [bulkBusy, setBulkBusy] = useState(false);
    const [selectedBoothIds, setSelectedBoothIds] = useState(() => new Set());
    const [boothViewMode, setBoothViewMode] = useState("table");

    const requestedView = searchParams.get("view");
    const view = requestedView === "halls" ? "halls" : "booths";

    const debouncedHallSearch = useDebouncedValue(hallFilters.search);
    const debouncedBoothSearch = useDebouncedValue(boothFilters.search);

    const hallQueryFilters = useMemo(
        () => ({
            search: debouncedHallSearch,
            status: hallFilters.status,
            page: hallFilters.page,
            limit: hallFilters.limit,
            sortBy: hallFilters.sortBy,
            order: hallFilters.order
        }),
        [
            debouncedHallSearch,
            hallFilters.status,
            hallFilters.page,
            hallFilters.limit,
            hallFilters.sortBy,
            hallFilters.order
        ]
    );

    const boothQueryFilters = useMemo(
        () => ({
            search: debouncedBoothSearch,
            hallId: boothFilters.hallId,
            status: boothFilters.status,
            page: boothFilters.page,
            limit: boothFilters.limit,
            sortBy: boothFilters.sortBy,
            order: boothFilters.order
        }),
        [
            debouncedBoothSearch,
            boothFilters.hallId,
            boothFilters.status,
            boothFilters.page,
            boothFilters.limit,
            boothFilters.sortBy,
            boothFilters.order
        ]
    );

    const exposQuery = useAsync(() => http.get("/expos/my-expos"), []);
    const expos = exposQuery.data?.expos || [];

    const hallsQuery = useAsync(
        () => http.get("/halls", { params: listParams(hallQueryFilters, expoId) }),
        [expoId, hallQueryFilters]
    );
    const boothsQuery = useAsync(
        () => http.get("/booths", { params: listParams(boothQueryFilters, expoId) }),
        [expoId, boothQueryFilters]
    );

    // KPI + per-hall breakdown. These requests deliberately ignore the tab
    // filters so the headline numbers stay stable while searching or sorting.
    const kpiHallsQuery = useAsync(async () => {
        const items = [];
        let summary = {};
        let page = 1;
        let totalPages = 1;

        do {
            const response = await http.get("/halls", {
                params: {
                    ...(expoId ? { expoId } : {}),
                    page,
                    limit: 50,
                    sortBy: "hallName",
                    order: "asc"
                }
            });
            const payload = response.data || {};
            if (page === 1) summary = payload.summary || {};
            items.push(...(payload.items || []));
            totalPages = payload.pagination?.totalPages || 1;
            page += 1;
        } while (page <= totalPages);

        return { items, summary };
    }, [expoId]);

    const overviewQuery = useAsync(async () => {
        const items = [];
        let page = 1;
        let totalPages = 1;

        do {
            const response = await http.get("/booths", {
                params: {
                    ...(expoId ? { expoId } : {}),
                    page,
                    limit: 50,
                    sortBy: "boothNumber",
                    order: "asc"
                }
            });
            const payload = response.data || {};
            items.push(...(payload.items || []));
            totalPages = payload.pagination?.totalPages || 1;
            page += 1;
        } while (page <= totalPages);

        return items;
    }, [expoId]);

    const halls = hallsQuery.data?.data?.items || hallsQuery.data?.halls || [];
    const booths = boothsQuery.data?.data?.items || boothsQuery.data?.booths || [];
    const hallPagination =
        hallsQuery.data?.data?.pagination || { currentPage: 1, totalPages: 1 };
    const boothPagination =
        boothsQuery.data?.data?.pagination || { currentPage: 1, totalPages: 1 };
    const hallSummary = kpiHallsQuery.data?.summary || {};
    const hallOptions = kpiHallsQuery.data?.items || halls;
    const allBooths = overviewQuery.data || [];

    const overview = useMemo(() => {
        const byHall = new Map();
        let available = 0;
        let booked = 0;
        let blocked = 0;
        let totalValue = 0;
        let bookedRevenue = 0;

        allBooths.forEach((booth) => {
            const price = Number(booth.price) || 0;
            const hallId = String(booth.hall?._id || booth.hall || "");
            totalValue += price;

            if (hallId) {
                const current =
                    byHall.get(hallId) || {
                        total: 0,
                        available: 0,
                        booked: 0,
                        blocked: 0
                    };
                current.total += 1;
                if (booth.status === "Available") current.available += 1;
                else if (isBookedStatus(booth.status)) current.booked += 1;
                else if (isBlockedStatus(booth.status)) current.blocked += 1;
                byHall.set(hallId, current);
            }

            if (booth.status === "Available") {
                available += 1;
            } else if (isBookedStatus(booth.status)) {
                booked += 1;
                bookedRevenue += price;
            } else if (isBlockedStatus(booth.status)) {
                blocked += 1;
            }
        });

        return {
            total: allBooths.length,
            available,
            booked,
            blocked,
            totalValue,
            bookedRevenue,
            byHall
        };
    }, [allBooths]);

    const refreshAll = useCallback(async () => {
        await Promise.allSettled([
            hallsQuery.run(),
            boothsQuery.run(),
            kpiHallsQuery.run(),
            overviewQuery.run()
        ]);
    }, [
        hallsQuery.run,
        boothsQuery.run,
        kpiHallsQuery.run,
        overviewQuery.run
    ]);

    useExpoLiveUpdates(expoId || undefined, {
        onBoothChanged: () => {
            refreshAll();
        },
        onFloorPlanChanged: () => {
            refreshAll();
        }
    });

    useEffect(() => {
        setSelectedBoothIds(new Set());
    }, [expoId, boothQueryFilters]);

    const clearSelection = useCallback(() => {
        setSelectedBoothIds(new Set());
    }, []);

    const removeFromSelection = useCallback((id) => {
        setSelectedBoothIds((current) => {
            if (!current.has(id)) return current;
            const next = new Set(current);
            next.delete(id);
            return next;
        });
    }, []);

    const toggleSelected = useCallback((id) => {
        setSelectedBoothIds((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);

    const toggleSelectAll = useCallback((ids = []) => {
        setSelectedBoothIds((current) => {
            const next = new Set(current);
            const allSelected =
                ids.length > 0 && ids.every((id) => current.has(id));

            ids.forEach((id) => {
                if (allSelected) next.delete(id);
                else next.add(id);
            });

            return next;
        });
    }, []);

    const updateView = useCallback(
        (nextView) => {
            if (!["booths", "halls"].includes(nextView)) return;
            setSearchParams(
                (previous) => {
                    const params = new URLSearchParams(previous);
                    params.set("tab", "venue");
                    params.set("view", nextView);
                    return params;
                },
                { replace: false }
            );
        },
        [setSearchParams]
    );

    const bulkItems = useMemo(
        () => (boothModal?.bulk ? buildBulkItems(boothModal.form) : []),
        [boothModal]
    );

    const isDirty = (modal) =>
        Boolean(
            modal &&
                (JSON.stringify(modal.form) !== JSON.stringify(modal.original) ||
                    modal.bulk !== modal.originalBulk)
        );

    const requestClose = (kind) => {
        const modal = kind === "hall" ? hallModal : boothModal;

        if (isDirty(modal)) {
            setDiscardTarget(kind);
            return;
        }

        if (kind === "hall") setHallModal(null);
        else setBoothModal(null);
        setErrors({});
    };

    const confirmDiscard = () => {
        if (discardTarget === "hall") setHallModal(null);
        if (discardTarget === "booth") setBoothModal(null);
        setDiscardTarget(null);
        setErrors({});
    };

    const setHallField = (field, value) => {
        setHallModal((current) =>
            current
                ? {
                      ...current,
                      form: { ...current.form, [field]: value }
                  }
                : current
        );
    };

    const setBoothField = (field, value) => {
        setBoothModal((current) =>
            current
                ? {
                      ...current,
                      form: { ...current.form, [field]: value }
                  }
                : current
        );
    };

    const applyServerErrors = (error) => {
        const grouped = error?.data?.errors;
        const message = String(error?.message || "");
        const mapped = {};

        if (grouped && typeof grouped === "object" && !Array.isArray(grouped)) {
            Object.entries(grouped).forEach(([field, messages]) => {
                const key = serverFieldMap[field] || field;
                mapped[key] = Array.isArray(messages)
                    ? messages[0]
                    : String(messages);
            });
        } else if (message) {
            if (message.includes("Hall code already exists")) {
                mapped.hallCode = message;
            } else if (message.includes("Hall is full")) {
                mapped[hallModal ? "maxBoothCapacity" : "boothNumber"] = message;
            } else if (message.includes("Booth number already exists")) {
                mapped.boothNumber = message;
            } else if (message.includes("row and column")) {
                mapped.row = message;
                mapped.column = message;
            } else if (message.includes("position overlaps")) {
                mapped.position = message;
            } else if (message.includes("area exceeds")) {
                mapped.width = message;
                mapped.length = message;
            }
        }

        if (!firstErrorKey(mapped)) return;

        setErrors(mapped);
        const first = firstErrorKey(mapped);
        if (first) {
            window.requestAnimationFrame(() => fieldRefs.current[first]?.focus?.());
        }
    };

    const validateField = (kind, field) => {
        const modal = kind === "hall" ? hallModal : boothModal;
        if (!modal) return;

        const editingHall =
            kind === "hall" && hallModal?.mode === "edit"
                ? hallOptions.find((hall) => hall._id === hallModal.original._id)
                : null;
        const all =
            kind === "hall"
                ? validateHall(modal.form, {
                      currentBoothCount: editingHall?.boothCount || 0
                  })
                : validateBooth(modal.form);

        setErrors((current) => ({
            ...current,
            [field]: all[field] || undefined
        }));
    };

    const fieldProps = (kind, field) => ({
        id: `${kind}-${field}`,
        ref: (node) => {
            fieldRefs.current[field] = node;
        },
        className: `input ${errors[field] ? "border-danger" : ""}`,
        "aria-invalid": errors[field] ? "true" : undefined,
        "aria-describedby": errors[field] ? `${field}-error` : undefined,
        onBlur: () => validateField(kind, field)
    });

    const focusFirstInvalid = (allErrors) => {
        const first = firstErrorKey(allErrors);
        if (first) {
            window.requestAnimationFrame(() => fieldRefs.current[first]?.focus?.());
        }
    };

    const openHallCreate = () => {
        updateView("halls");
        const form = emptyHall(expoId || expos[0]?._id || "");
        setErrors({});
        setHallModal({
            mode: "create",
            form,
            original: snapshot(form),
            bulk: false,
            originalBulk: false
        });
    };

    const openHallEdit = (hall) => {
        const form = hallToForm(hall);
        setErrors({});
        setHallModal({
            mode: "edit",
            form,
            original: snapshot(form),
            bulk: false,
            originalBulk: false,
            id: hall._id
        });
    };

    const openBoothCreate = (source = null) => {
        updateView("booths");
        const sourceHall = source?.hall?._id || source?.hall || "";
        const scopedBooths = sourceHall
            ? allBooths.filter(
                  (booth) =>
                      String(booth.hall?._id || booth.hall) === String(sourceHall)
              )
            : allBooths;
        const suggested = suggestBoothNumber(scopedBooths);
        const base = source
            ? {
                  ...boothToForm(source),
                  boothNumber: suggested,
                  bulkStart: Number.parseInt(suggested, 10) + 1 || 1
              }
            : emptyBooth(boothFilters.hallId || hallOptions[0]?._id || "");

        setErrors({});
        setBoothModal({
            mode: "create",
            form: base,
            original: snapshot(base),
            bulk: false,
            originalBulk: false,
            expo: source?.expo?._id || source?.expo || ""
        });
    };

    const openBoothEdit = (booth) => {
        const form = boothToForm(booth);
        setErrors({});
        setBoothModal({
            mode: "edit",
            form,
            original: snapshot(form),
            bulk: false,
            originalBulk: false,
            id: booth._id,
            expo: booth.expo?._id || booth.expo || ""
        });
    };

    const expoForBooth = (form) => {
        const hall = hallOptions.find((item) => item._id === form.hall);

        return hall?.expo?._id || hall?.expo || boothModal?.expo || expoId;
    };

    const boothPayload = (form, expoValue, overrides = {}) => ({
        expo: expoValue,
        hall: form.hall,
        boothNumber: asText(overrides.boothNumber ?? form.boothNumber).toUpperCase(),
        boothName: asText(overrides.boothName ?? form.boothName),
        description: asText(overrides.description ?? form.description),
        price: Number(overrides.price ?? form.price),
        size: {
            width: Number(overrides.width ?? form.width),
            length: Number(overrides.length ?? form.length)
        },
        location: {
            row: asText(overrides.row ?? form.row).toUpperCase(),
            column: asText(overrides.column ?? form.column)
        },
        position: {
            x: Number(overrides.x ?? (overrides.position?.x ?? form.x)),
            y: Number(overrides.y ?? (overrides.position?.y ?? form.y))
        },
        layout: {
            width: Number(
                overrides.layoutWidth ??
                    (overrides.layout?.width ?? form.layoutWidth)
            ),
            height: Number(
                overrides.layoutHeight ??
                    (overrides.layout?.height ?? form.layoutHeight)
            ),
            shape: "rect"
        },
        facilities: overrides.facilities ?? form.facilities ?? [],
        status: overrides.status ?? form.status ?? "Available"
    });

    const saveHall = async (addAnother = false) => {
        if (!hallModal || saving) return;

        const editingHall =
            hallModal.mode === "edit"
                ? hallOptions.find((hall) => hall._id === hallModal.original._id)
                : null;
        const allErrors = validateHall(hallModal.form, {
            currentBoothCount: editingHall?.boothCount || 0
        });

        setErrors(allErrors);
        if (firstErrorKey(allErrors)) {
            focusFirstInvalid(allErrors);
            return;
        }

        setSaving(true);
        try {
            const payload = {
                ...hallModal.form,
                hallName: asText(hallModal.form.hallName),
                hallCode: asText(hallModal.form.hallCode).toUpperCase(),
                description: asText(hallModal.form.description),
                totalArea: Number(hallModal.form.totalArea),
                maxBoothCapacity: Number(hallModal.form.maxBoothCapacity)
            };

            if (hallModal.mode === "edit") {
                await http.put(`/halls/${hallModal.id}`, payload);
                toast.success("Hall updated.");
            } else {
                await http.post("/halls", payload);
                toast.success("Hall created.");
            }

            await refreshAll();

            if (addAnother) {
                const form = emptyHall(payload.expo);
                setHallModal({
                    mode: "create",
                    form,
                    original: snapshot(form),
                    bulk: false,
                    originalBulk: false
                });
            } else {
                setHallModal(null);
            }
            setErrors({});
        } catch (error) {
            toast.error(error.message);
            applyServerErrors(error);
        } finally {
            setSaving(false);
        }
    };

    const saveBooth = async (addAnother = false) => {
        if (!boothModal || saving) return;

        let allErrors = {};

        if (boothModal.bulk) {
            const count = Number.parseInt(boothModal.form.bulkCount, 10);
            if (!Number.isInteger(count) || count < 1 || count > 50) {
                allErrors.bulkCount = "Create between 1 and 50 booths.";
            }
            if (!asText(boothModal.form.hall)) {
                allErrors.hall = "Choose a hall.";
            }

            bulkItems.forEach((item, index) => {
                const itemErrors = validateBooth({
                    ...item,
                    hall: boothModal.form.hall
                });
                if (firstErrorKey(itemErrors)) {
                    allErrors.bulkCount = `Preview item ${index + 1}: ${
                        Object.values(itemErrors)[0]
                    }`;
                }
            });
        } else {
            allErrors = validateBooth(boothModal.form);
        }

        setErrors(allErrors);
        if (firstErrorKey(allErrors)) {
            focusFirstInvalid(allErrors);
            return;
        }

        setSaving(true);
        try {
            const expoValue = expoForBooth(boothModal.form);

            if (boothModal.bulk) {
                await http.post("/booths/bulk", {
                    expo: expoValue,
                    hall: boothModal.form.hall,
                    booths: bulkItems
                });
                toast.success(`${bulkItems.length} booths created.`);
            } else if (boothModal.mode === "edit") {
                await http.put(
                    `/booths/${boothModal.id}`,
                    boothPayload(boothModal.form, expoValue)
                );
                toast.success("Booth updated.");
            } else {
                await http.post(
                    "/booths",
                    boothPayload(boothModal.form, expoValue)
                );
                toast.success("Booth created.");
            }

            await refreshAll();

            if (addAnother) {
                const form = emptyBooth(boothModal.form.hall);
                setBoothModal({
                    mode: "create",
                    form,
                    original: snapshot(form),
                    bulk: false,
                    originalBulk: false
                });
            } else {
                setBoothModal(null);
            }
            setErrors({});
        } catch (error) {
            toast.error(error.message);
            applyServerErrors(error);
        } finally {
            setSaving(false);
        }
    };

    const requestDeleteHall = (hall) => {
        const count =
            overview.byHall.get(String(hall._id))?.total ??
            hall.boothCount ??
            0;

        setConfirmDialog({
            title: "Delete hall",
            message: `Delete "${hall.hallName}"?${
                count > 0
                    ? ` It contains ${count} ${
                          count === 1 ? "booth" : "booths"
                      }; remove or move ${
                          count === 1 ? "it" : "them"
                      } first.`
                    : ""
            } This cannot be undone.`,
            confirmLabel: "Delete hall",
            danger: true,
            onConfirm: async () => {
                await http.delete(`/halls/${hall._id}`);
                toast.success("Hall deleted.");
                await refreshAll();
            }
        });
    };

    const requestDeleteBooth = (booth) => {
        const booked = isBookedStatus(booth.status);

        setConfirmDialog({
            title: "Delete booth",
            message: `Delete booth ${booth.boothNumber}?${
                booked
                    ? " This booth is currently booked; existing reservations may be affected."
                    : ""
            } This cannot be undone.`,
            confirmLabel: "Delete booth",
            danger: true,
            onConfirm: async () => {
                await http.delete(`/booths/${booth._id}`);
                toast.success("Booth deleted.");
                removeFromSelection(booth._id);
                await refreshAll();
            }
        });
    };

    const confirmAction = async () => {
        if (!confirmDialog || confirming) return;
        setConfirming(true);
        try {
            await confirmDialog.onConfirm();
            setConfirmDialog(null);
        } catch (error) {
            toast.error(error.message);
        } finally {
            setConfirming(false);
        }
    };

    const setBoothStatus = async (booth, status) => {
        await http.put(`/booths/${booth._id}`, { status });
        toast.success(status === "Blocked" ? "Booth blocked." : "Booth unblocked.");
        removeFromSelection(booth._id);
        await refreshAll();
    };

    const requestToggleBlock = (booth) => {
        const blocked = isBlockedStatus(booth.status);

        if (blocked) {
            setBoothStatus(booth, "Available").catch((error) =>
                toast.error(error.message)
            );
            return;
        }

        const booked = isBookedStatus(booth.status);
        setConfirmDialog({
            title: `Block booth ${booth.boothNumber}?`,
            message: `This booth will no longer be available for reservation requests.${
                booked
                    ? " It is currently booked, so existing reservations may be affected."
                    : ""
            }`,
            confirmLabel: "Block booth",
            onConfirm: async () => {
                await setBoothStatus(booth, "Blocked");
            }
        });
    };

    const runBulkStatus = async (items, status) => {
        setBulkBusy(true);
        try {
            const results = await Promise.allSettled(
                items.map((booth) =>
                    http.put(`/booths/${booth._id}`, { status })
                )
            );
            await refreshAll();
            clearSelection();

            const failed = results.filter(
                (result) => result.status === "rejected"
            ).length;
            const succeeded = results.length - failed;
            const action = status === "Blocked" ? "blocked" : "unblocked";

            if (succeeded > 0) {
                toast.success(
                    `${succeeded} ${succeeded === 1 ? "booth" : "booths"} ${action}.`
                );
            }
            if (failed > 0) {
                toast.error(
                    `${failed} ${failed === 1 ? "booth" : "booths"} could not be ${action}.`
                );
            }
        } finally {
            setBulkBusy(false);
        }
    };

    const requestBulkAction = (action) => {
        const items = booths.filter((booth) => selectedBoothIds.has(booth._id));
        if (!items.length) return;

        if (action === "unblock") {
            const blockedItems = items.filter((booth) =>
                isBlockedStatus(booth.status)
            );
            if (!blockedItems.length) {
                toast.error("Select at least one blocked booth to unblock.");
                return;
            }
            runBulkStatus(blockedItems, "Available").catch((error) =>
                toast.error(error.message)
            );
            return;
        }

        if (action === "block") {
            const bookedCount = items.filter((booth) =>
                isBookedStatus(booth.status)
            ).length;

            setConfirmDialog({
                title: `Block ${items.length} ${
                    items.length === 1 ? "booth" : "booths"
                }?`,
                message: `The selected ${
                    items.length === 1 ? "booth" : "booths"
                } will no longer be available for reservation requests.${
                    bookedCount > 0
                        ? ` ${bookedCount} ${
                              bookedCount === 1 ? "is" : "are"
                          } currently booked, so existing reservations may be affected.`
                        : ""
                }`,
                confirmLabel: "Block selected",
                onConfirm: () => runBulkStatus(items, "Blocked")
            });
            return;
        }

        if (action === "delete") {
            const bookedCount = items.filter((booth) =>
                isBookedStatus(booth.status)
            ).length;

            setConfirmDialog({
                title: `Delete ${items.length} ${
                    items.length === 1 ? "booth" : "booths"
                }?`,
                message: `This cannot be undone.${
                    bookedCount > 0
                        ? ` ${bookedCount} selected ${
                              bookedCount === 1 ? "booth is" : "booths are"
                          } currently booked; existing reservations may be affected.`
                        : ""
                }`,
                confirmLabel: "Delete selected",
                danger: true,
                onConfirm: async () => {
                    setBulkBusy(true);
                    try {
                        const results = await Promise.allSettled(
                            items.map((booth) =>
                                http.delete(`/booths/${booth._id}`)
                            )
                        );
                        await refreshAll();
                        clearSelection();

                        const failed = results.filter(
                            (result) => result.status === "rejected"
                        ).length;
                        const succeeded = results.length - failed;

                        if (succeeded > 0) {
                            toast.success(
                                `${succeeded} ${
                                    succeeded === 1 ? "booth" : "booths"
                                } deleted.`
                            );
                        }
                        if (failed > 0) {
                            toast.error(
                                `${failed} ${
                                    failed === 1 ? "booth" : "booths"
                                } could not be deleted.`
                            );
                        }
                    } finally {
                        setBulkBusy(false);
                    }
                }
            });
        }
    };

    const updateHallFilter = (patch) => {
        setHallFilters((current) => ({
            ...current,
            ...patch,
            page: patch.page === undefined ? 1 : patch.page
        }));
    };

    const updateBoothFilter = (patch) => {
        setBoothFilters((current) => ({
            ...current,
            ...patch,
            page: patch.page === undefined ? 1 : patch.page
        }));
    };

    const toggleSort = (kind, field) => {
        const setter = kind === "hall" ? updateHallFilter : updateBoothFilter;
        const current = kind === "hall" ? hallFilters : boothFilters;

        setter({
            sortBy: field,
            order:
                current.sortBy === field && current.order === "asc"
                    ? "desc"
                    : "asc"
        });
    };

    const changeExpo = (value) => {
        clearSelection();
        setExpoId(value);
        updateHallFilter({ page: 1 });
        updateBoothFilter({ page: 1, hallId: "" });
        setSearchParams(
            (previous) => {
                const params = new URLSearchParams(previous);
                params.set("tab", "venue");
                if (value) params.set("expo", value);
                else params.delete("expo");
                return params;
            },
            { replace: false }
        );
    };

    const viewBoothsOfHall = (hall) => {
        setBoothFilters((current) => ({
            ...current,
            hallId: hall._id,
            search: "",
            status: "",
            page: 1
        }));
        updateView("booths");
    };

    const fetchAllForExport = async (endpoint, filters) => {
        const items = [];
        let page = 1;
        let totalPages = 1;

        do {
            const response = await http.get(endpoint, {
                params: {
                    ...listParams(filters, expoId, { forExport: true }),
                    page
                }
            });

            items.push(...(response.data?.items || []));
            totalPages = response.data?.pagination?.totalPages || 1;
            page += 1;
        } while (page <= totalPages);

        return items;
    };

    const exportCsv = async () => {
        setExporting(true);
        try {
            const [allHalls, allBoothsForExport] = await Promise.all([
                fetchAllForExport("/halls", hallFilters),
                fetchAllForExport("/booths", boothFilters)
            ]);
            const csv = buildVenueCsv(allHalls, allBoothsForExport);
            const label = expoId || "all-expos";
            downloadCsv(
                `EventSphere-venue-${label}-${new Date()
                    .toISOString()
                    .slice(0, 10)}.csv`,
                csv
            );
            toast.success("Venue CSV exported.");
        } catch (error) {
            toast.error(error.message);
        } finally {
            setExporting(false);
        }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            await refreshAll();
            toast.success("Venue refreshed.");
        } finally {
            setRefreshing(false);
        }
    };

    const toggleFacility = (name) => {
        const current = boothModal?.form?.facilities || [];
        const value = asText(name);

        if (!value || current.includes(value)) return;
        if (current.length >= BOOTH_RULES.facilitiesMax) {
            setErrors((previous) => ({
                ...previous,
                facilities: `Add at most ${BOOTH_RULES.facilitiesMax} facilities.`
            }));
            return;
        }

        setBoothField("facilities", [...current, value]);
        setErrors((previous) => ({ ...previous, facilities: undefined }));
    };

    const removeFacility = (name) => {
        setBoothField(
            "facilities",
            (boothModal?.form?.facilities || []).filter((item) => item !== name)
        );
    };

    const addBoothDisabled = expos.length === 0 || hallOptions.length === 0;
    const addHallDisabled = expos.length === 0;
    const showExpo = !expoId;
    const kpiLoading =
        (kpiHallsQuery.loading && !kpiHallsQuery.data) ||
        (overviewQuery.loading && !overviewQuery.data);
    const countsLoading = overviewQuery.loading && !overviewQuery.data;

    const totalHalls = hallSummary.totalHalls ?? halls.length;
    const activeHalls =
        hallSummary.activeHalls ??
        halls.filter((hall) => hall.status === "Active").length;
    const inactiveHalls =
        hallSummary.inactiveHalls ??
        halls.filter((hall) => hall.status === "Inactive").length;
    const plannedCapacity =
        hallSummary.totalCapacity ??
        halls.reduce(
            (sum, hall) => sum + (Number(hall.maxBoothCapacity) || 0),
            0
        );

    return (
        <>
            <VenueHeader
                expos={expos}
                expoId={expoId}
                onExpoChange={changeExpo}
                exposLoading={exposQuery.loading}
                exposError={exposQuery.error}
                onAddBooth={() => openBoothCreate()}
                onAddHall={openHallCreate}
                canAddBooth={!addBoothDisabled}
                canAddHall={!addHallDisabled}
                onExportCsv={exportCsv}
                exporting={exporting}
                onRefresh={handleRefresh}
                refreshing={refreshing}
            />

            <VenueKpis
                totalHalls={totalHalls}
                activeHalls={activeHalls}
                inactiveHalls={inactiveHalls}
                totalBooths={overview.total}
                plannedCapacity={plannedCapacity}
                available={overview.available}
                booked={overview.booked}
                blocked={overview.blocked}
                bookedRevenue={overview.bookedRevenue}
                totalValue={overview.totalValue}
                loading={kpiLoading}
            />

            <div className="mt-6">
                <VenueTabs
                    active={view}
                    onChange={updateView}
                    expoId={expoId}
                />
            </div>

            <div
                id={`venue-panel-${view}`}
                role="tabpanel"
                aria-labelledby={`venue-tab-${view}`}
                className="mt-4"
            >
                {view === "booths" ? (
                    <BoothsTab
                        booths={booths}
                        loading={boothsQuery.loading}
                        error={boothsQuery.error}
                        onRetry={() => boothsQuery.run().catch(() => {})}
                        filters={boothFilters}
                        onFilterChange={updateBoothFilter}
                        onSort={(field) => toggleSort("booth", field)}
                        onLimit={(limit) => updateBoothFilter({ limit })}
                        onPage={(page) => updateBoothFilter({ page })}
                        pagination={boothPagination}
                        hallOptions={hallOptions}
                        showExpo={showExpo}
                        counts={{
                            total: overview.total,
                            available: overview.available,
                            booked: overview.booked,
                            blocked: overview.blocked
                        }}
                        countsLoading={countsLoading}
                        canAddBooth={!addBoothDisabled}
                        onAddBooth={() => openBoothCreate()}
                        onEdit={openBoothEdit}
                        onBlock={requestToggleBlock}
                        onDuplicate={(booth) => openBoothCreate(booth)}
                        onDelete={requestDeleteBooth}
                        selectedIds={selectedBoothIds}
                        onToggleSelected={toggleSelected}
                        onToggleSelectAll={toggleSelectAll}
                        onClearSelection={clearSelection}
                        onBulkAction={requestBulkAction}
                        bulkBusy={bulkBusy}
                        viewMode={boothViewMode}
                        onViewModeChange={setBoothViewMode}
                    />
                ) : (
                    <HallsTab
                        halls={halls}
                        loading={hallsQuery.loading}
                        error={hallsQuery.error}
                        onRetry={() => hallsQuery.run().catch(() => {})}
                        filters={hallFilters}
                        onFilterChange={updateHallFilter}
                        onLimit={(limit) => updateHallFilter({ limit })}
                        onPage={(page) => updateHallFilter({ page })}
                        pagination={hallPagination}
                        hallStats={overview.byHall}
                        overviewLoading={overviewQuery.loading}
                        onAddHall={openHallCreate}
                        canAddHall={!addHallDisabled}
                        onViewBooths={viewBoothsOfHall}
                        onEdit={openHallEdit}
                        onDelete={requestDeleteHall}
                    />
                )}
            </div>

            <Modal
                open={Boolean(hallModal)}
                onClose={() => requestClose("hall")}
                title={hallModal?.mode === "edit" ? "Edit hall" : "Add hall"}
                description="Hall codes are unique within an expo."
                icon={Building2}
                size="lg"
                busy={saving}
                footer={
                    <>
                        {hallModal?.mode === "create" && (
                            <Button
                                variant="secondary"
                                loading={saving}
                                disabled={saving}
                                onClick={() => saveHall(true)}
                            >
                                Create &amp; add another
                            </Button>
                        )}
                        <Button
                            variant="primary"
                            loading={saving}
                            disabled={saving}
                            onClick={() => saveHall(false)}
                        >
                            {hallModal?.mode === "edit"
                                ? "Update hall"
                                : "Create hall"}
                        </Button>
                    </>
                }
            >
                {hallModal && (
                    <form
                        id="hall-form"
                        className="grid gap-4 sm:grid-cols-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            saveHall(false);
                        }}
                    >
                        <Field
                            label="Expo"
                            labelFor="hall-expo"
                            required
                            error={errors.expo}
                            errorId="expo-error"
                            className="sm:col-span-2"
                        >
                            <select
                                {...fieldProps("hall", "expo")}
                                value={hallModal.form.expo}
                                onChange={(event) =>
                                    setHallField("expo", event.target.value)
                                }
                                disabled={hallModal.mode === "edit"}
                            >
                                <option value="">Choose an expo…</option>
                                {expos.map((expo) => (
                                    <option key={expo._id} value={expo._id}>
                                        {expo.title}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field
                            label="Hall name"
                            labelFor="hall-hallName"
                            required
                            error={errors.hallName}
                            errorId="hallName-error"
                        >
                            <input
                                {...fieldProps("hall", "hallName")}
                                value={hallModal.form.hallName}
                                maxLength={HALL_RULES.nameMax}
                                placeholder="Main hall"
                                onChange={(event) =>
                                    setHallField("hallName", event.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="Hall code"
                            labelFor="hall-hallCode"
                            required
                            error={errors.hallCode}
                            errorId="hallCode-error"
                        >
                            <input
                                {...fieldProps("hall", "hallCode")}
                                value={hallModal.form.hallCode}
                                maxLength={HALL_RULES.codeMax}
                                placeholder="H1"
                                onChange={(event) =>
                                    setHallField(
                                        "hallCode",
                                        event.target.value.toUpperCase()
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Description"
                            labelFor="hall-description"
                            error={errors.description}
                            errorId="description-error"
                            hint={`${
                                asText(hallModal.form.description).length
                            }/${HALL_RULES.descriptionMax} characters`}
                            className="sm:col-span-2"
                        >
                            <textarea
                                {...fieldProps("hall", "description")}
                                value={hallModal.form.description}
                                maxLength={HALL_RULES.descriptionMax}
                                className={`input min-h-20 resize-y ${
                                    errors.description ? "border-danger" : ""
                                }`}
                                onChange={(event) =>
                                    setHallField(
                                        "description",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Total area (m²)"
                            labelFor="hall-totalArea"
                            required
                            error={errors.totalArea}
                            errorId="totalArea-error"
                        >
                            <input
                                {...fieldProps("hall", "totalArea")}
                                type="number"
                                min={HALL_RULES.areaMin}
                                max={HALL_RULES.areaMax}
                                value={hallModal.form.totalArea}
                                onChange={(event) =>
                                    setHallField("totalArea", event.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="Max booths"
                            labelFor="hall-maxBoothCapacity"
                            required
                            error={errors.maxBoothCapacity}
                            errorId="maxBoothCapacity-error"
                        >
                            <input
                                {...fieldProps("hall", "maxBoothCapacity")}
                                type="number"
                                min={HALL_RULES.capacityMin}
                                max={HALL_RULES.capacityMax}
                                value={hallModal.form.maxBoothCapacity}
                                onChange={(event) =>
                                    setHallField(
                                        "maxBoothCapacity",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Status"
                            labelFor="hall-status"
                            className="sm:col-span-2"
                        >
                            <select
                                id="hall-status"
                                className="input"
                                value={hallModal.form.status}
                                onChange={(event) =>
                                    setHallField("status", event.target.value)
                                }
                            >
                                {HALL_STATUSES.map((status) => (
                                    <option key={status} value={status}>
                                        {status}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    </form>
                )}
            </Modal>

            <Modal
                open={Boolean(boothModal)}
                onClose={() => requestClose("booth")}
                title={
                    boothModal?.mode === "edit"
                        ? "Edit booth"
                        : boothModal?.bulk
                          ? "Bulk create booths"
                          : "Add booth"
                }
                description={
                    boothModal?.bulk
                        ? "Preview the generated booths before creating them."
                        : "Booth numbers and row/column pairs are unique per hall."
                }
                icon={Store}
                size="xl"
                busy={saving}
                footer={
                    <>
                        {boothModal?.mode === "create" && (
                            <Button
                                variant="secondary"
                                loading={saving}
                                disabled={saving}
                                onClick={() => saveBooth(true)}
                            >
                                Create &amp; add another
                            </Button>
                        )}
                        <Button
                            variant="primary"
                            loading={saving}
                            disabled={saving}
                            onClick={() => saveBooth(false)}
                        >
                            {boothModal?.mode === "edit"
                                ? "Update booth"
                                : boothModal?.bulk
                                  ? `Create ${bulkItems.length} booths`
                                  : "Create booth"}
                        </Button>
                    </>
                }
            >
                {boothModal && (
                    <form
                        id="booth-form"
                        className="grid gap-4 sm:grid-cols-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            saveBooth(false);
                        }}
                    >
                        <Field
                            label="Hall"
                            labelFor="booth-hall"
                            required
                            error={errors.hall}
                            errorId="hall-error"
                        >
                            <select
                                {...fieldProps("booth", "hall")}
                                value={boothModal.form.hall}
                                disabled={boothModal.mode === "edit"}
                                onChange={(event) =>
                                    setBoothField("hall", event.target.value)
                                }
                            >
                                <option value="">Choose a hall…</option>
                                {hallOptions.map((hall) => (
                                    <option key={hall._id} value={hall._id}>
                                        {hall.hallName} ({hall.hallCode})
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field
                            label="Booth number"
                            labelFor="booth-boothNumber"
                            required
                            error={errors.boothNumber}
                            errorId="boothNumber-error"
                        >
                            <input
                                {...fieldProps("booth", "boothNumber")}
                                value={boothModal.form.boothNumber}
                                maxLength={BOOTH_RULES.numberMax}
                                onChange={(event) =>
                                    setBoothField(
                                        "boothNumber",
                                        event.target.value.toUpperCase()
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Booth name"
                            labelFor="booth-boothName"
                            error={errors.boothName}
                            errorId="boothName-error"
                        >
                            <input
                                {...fieldProps("booth", "boothName")}
                                value={boothModal.form.boothName}
                                maxLength={BOOTH_RULES.nameMax}
                                onChange={(event) =>
                                    setBoothField(
                                        "boothName",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>
                        <Field label="Status" labelFor="booth-status">
                            <select
                                id="booth-status"
                                className="input"
                                value={boothModal.form.status}
                                onChange={(event) =>
                                    setBoothField("status", event.target.value)
                                }
                            >
                                {BOOTH_FILTER_STATUSES.map((status) => (
                                    <option key={status} value={status}>
                                        {status}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Field
                            label="Description"
                            labelFor="booth-description"
                            error={errors.description}
                            errorId="description-error"
                            className="sm:col-span-2"
                            hint={`${
                                asText(boothModal.form.description).length
                            }/${BOOTH_RULES.descriptionMax} characters`}
                        >
                            <textarea
                                {...fieldProps("booth", "description")}
                                value={boothModal.form.description}
                                maxLength={BOOTH_RULES.descriptionMax}
                                className={`input min-h-16 resize-y ${
                                    errors.description ? "border-danger" : ""
                                }`}
                                onChange={(event) =>
                                    setBoothField(
                                        "description",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>

                        <Field
                            label="Price (PKR)"
                            labelFor="booth-price"
                            required
                            error={errors.price}
                            errorId="price-error"
                            hint={formatPricePreview(boothModal.form.price)}
                        >
                            <input
                                {...fieldProps("booth", "price")}
                                type="number"
                                min="0.01"
                                max={BOOTH_RULES.priceMax}
                                step="0.01"
                                value={boothModal.form.price}
                                onChange={(event) =>
                                    setBoothField("price", event.target.value)
                                }
                            />
                        </Field>
                        <div className="rounded-field border border-line bg-slate-50 p-3 text-sm">
                            <p className="eyebrow">Price preview</p>
                            <p className="mt-1 font-bold text-heading">
                                {formatPricePreview(boothModal.form.price)}
                            </p>
                        </div>

                        <Field
                            label="Width (m)"
                            labelFor="booth-width"
                            required
                            error={errors.width}
                            errorId="width-error"
                        >
                            <input
                                {...fieldProps("booth", "width")}
                                type="number"
                                min={BOOTH_RULES.dimensionMin}
                                max={BOOTH_RULES.dimensionMax}
                                value={boothModal.form.width}
                                onChange={(event) =>
                                    setBoothField("width", event.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="Length (m)"
                            labelFor="booth-length"
                            required
                            error={errors.length}
                            errorId="length-error"
                        >
                            <input
                                {...fieldProps("booth", "length")}
                                type="number"
                                min={BOOTH_RULES.dimensionMin}
                                max={BOOTH_RULES.dimensionMax}
                                value={boothModal.form.length}
                                onChange={(event) =>
                                    setBoothField("length", event.target.value)
                                }
                            />
                        </Field>
                        <p className="text-xs text-slate-600 sm:col-span-2">
                            Area preview:{" "}
                            {formatAreaPreview(
                                boothModal.form.width,
                                boothModal.form.length
                            )}
                        </p>

                        <Field
                            label="Row (A-Z)"
                            labelFor="booth-row"
                            required
                            error={errors.row}
                            errorId="row-error"
                        >
                            <input
                                {...fieldProps("booth", "row")}
                                value={boothModal.form.row}
                                maxLength={1}
                                onChange={(event) =>
                                    setBoothField(
                                        "row",
                                        event.target.value.toUpperCase()
                                    )
                                }
                            />
                        </Field>
                        <Field
                            label="Column (1-100)"
                            labelFor="booth-column"
                            required
                            error={errors.column}
                            errorId="column-error"
                        >
                            <input
                                {...fieldProps("booth", "column")}
                                type="number"
                                min={BOOTH_RULES.columnMin}
                                max={BOOTH_RULES.columnMax}
                                value={boothModal.form.column}
                                onChange={(event) =>
                                    setBoothField("column", event.target.value)
                                }
                            />
                        </Field>
                        <Field
                            label="Map X"
                            labelFor="booth-x"
                            required
                            error={errors.position}
                            errorId="position-error"
                        >
                            <input
                                {...fieldProps("booth", "x")}
                                type="number"
                                min={BOOTH_RULES.mapMin}
                                value={boothModal.form.x}
                                onChange={(event) =>
                                    setBoothField("x", event.target.value)
                                }
                            />
                        </Field>
                        <Field label="Map Y" labelFor="booth-y" required>
                            <input
                                {...fieldProps("booth", "y")}
                                type="number"
                                min={BOOTH_RULES.mapMin}
                                value={boothModal.form.y}
                                onChange={(event) =>
                                    setBoothField("y", event.target.value)
                                }
                            />
                        </Field>
                        <Field label="Layout width" labelFor="booth-layoutWidth">
                            <input
                                id="booth-layoutWidth"
                                className="input"
                                type="number"
                                min="1"
                                max="500"
                                value={boothModal.form.layoutWidth}
                                onChange={(event) =>
                                    setBoothField(
                                        "layoutWidth",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>
                        <Field label="Layout height" labelFor="booth-layoutHeight">
                            <input
                                id="booth-layoutHeight"
                                className="input"
                                type="number"
                                min="1"
                                max="500"
                                value={boothModal.form.layoutHeight}
                                onChange={(event) =>
                                    setBoothField(
                                        "layoutHeight",
                                        event.target.value
                                    )
                                }
                            />
                        </Field>

                        <Field
                            label="Facilities"
                            error={errors.facilities}
                            errorId="facilities-error"
                            className="sm:col-span-2"
                            hint={`${
                                (boothModal.form.facilities || []).length
                            }/${BOOTH_RULES.facilitiesMax} selected`}
                        >
                            <div className="flex flex-wrap gap-1.5">
                                {(boothModal.form.facilities || []).map(
                                    (facility) => (
                                        <button
                                            key={facility}
                                            type="button"
                                            className="badge bg-ice text-deep-blue"
                                            onClick={() =>
                                                removeFacility(facility)
                                            }
                                            title={`Remove ${facility}`}
                                        >
                                            {facility}
                                            <X
                                                className="ml-1 h-3 w-3"
                                                aria-hidden="true"
                                            />
                                        </button>
                                    )
                                )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                                {QUICK_FACILITIES.map((facility) => (
                                    <button
                                        key={facility}
                                        type="button"
                                        className="rounded-full border border-line px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
                                        onClick={() => toggleFacility(facility)}
                                    >
                                        + {facility}
                                    </button>
                                ))}
                            </div>
                        </Field>

                        {boothModal.mode === "create" && (
                            <div className="rounded-field border border-line p-4 sm:col-span-2">
                                <label className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                                    <input
                                        type="checkbox"
                                        checked={boothModal.bulk}
                                        onChange={(event) =>
                                            setBoothModal((current) => ({
                                                ...current,
                                                bulk: event.target.checked
                                            }))
                                        }
                                    />
                                    Bulk create with preview
                                </label>
                                {boothModal.bulk && (
                                    <>
                                        <div className="grid gap-3 sm:grid-cols-3">
                                            <Field
                                                label="Start number"
                                                labelFor="booth-bulkStart"
                                            >
                                                <input
                                                    id="booth-bulkStart"
                                                    className="input"
                                                    type="number"
                                                    min="1"
                                                    value={
                                                        boothModal.form.bulkStart
                                                    }
                                                    onChange={(event) =>
                                                        setBoothField(
                                                            "bulkStart",
                                                            event.target.value
                                                        )
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                label="Count"
                                                labelFor="booth-bulkCount"
                                                error={errors.bulkCount}
                                                errorId="bulkCount-error"
                                            >
                                                <input
                                                    {...fieldProps(
                                                        "booth",
                                                        "bulkCount"
                                                    )}
                                                    type="number"
                                                    min="1"
                                                    max="50"
                                                    value={
                                                        boothModal.form.bulkCount
                                                    }
                                                    onChange={(event) =>
                                                        setBoothField(
                                                            "bulkCount",
                                                            event.target.value
                                                        )
                                                    }
                                                />
                                            </Field>
                                            <Field
                                                label="Number prefix"
                                                labelFor="booth-bulkPrefix"
                                            >
                                                <input
                                                    id="booth-bulkPrefix"
                                                    className="input"
                                                    maxLength="4"
                                                    value={
                                                        boothModal.form
                                                            .bulkPrefix
                                                    }
                                                    onChange={(event) =>
                                                        setBoothField(
                                                            "bulkPrefix",
                                                            event.target.value.toUpperCase()
                                                        )
                                                    }
                                                />
                                            </Field>
                                        </div>
                                        <div className="thin-scroll mt-3 max-h-56 overflow-auto rounded-field border border-line">
                                            <table className="w-full text-left text-xs">
                                                <thead className="table-head">
                                                    <tr>
                                                        <th className="px-3 py-2">
                                                            Number
                                                        </th>
                                                        <th className="px-3 py-2">
                                                            Name
                                                        </th>
                                                        <th className="px-3 py-2">
                                                            Location
                                                        </th>
                                                        <th className="px-3 py-2">
                                                            Area
                                                        </th>
                                                        <th className="px-3 py-2">
                                                            Price
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-line">
                                                    {bulkItems.map((item) => (
                                                        <tr
                                                            key={
                                                                item.boothNumber
                                                            }
                                                        >
                                                            <td className="px-3 py-2 font-semibold">
                                                                {
                                                                    item.boothNumber
                                                                }
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                {item.boothName ||
                                                                    "—"}
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                Row{" "}
                                                                {
                                                                    item.location
                                                                        .row
                                                                }
                                                                , Col{" "}
                                                                {
                                                                    item.location
                                                                        .column
                                                                }
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                {item.size.width} ×{" "}
                                                                {item.size.length} m
                                                            </td>
                                                            <td className="px-3 py-2">
                                                                {formatPricePreview(
                                                                    item.price
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                    </form>
                )}
            </Modal>

            <ConfirmDialog
                open={Boolean(confirmDialog)}
                title={confirmDialog?.title || ""}
                message={confirmDialog?.message || ""}
                confirmLabel={confirmDialog?.confirmLabel || "Confirm"}
                danger={confirmDialog?.danger}
                busy={confirming}
                onClose={() => !confirming && setConfirmDialog(null)}
                onConfirm={confirmAction}
            />

            <ConfirmDialog
                open={Boolean(discardTarget)}
                title="Discard changes?"
                message="Your unsaved changes will be lost. Continue?"
                confirmLabel="Discard changes"
                danger
                onClose={() => setDiscardTarget(null)}
                onConfirm={confirmDiscard}
            />
        </>
    );
};

export default OrganizerVenuePanel;
