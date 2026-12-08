import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    CalendarDays,
    CheckCircle2,
    FilePlus2,
    MapPinned,
    Pencil,
    Plus,
    Radio,
    Store,
    Trash2,
    Users
} from "lucide-react";

import { http } from "../../../api/client";
import { useAsync } from "../../../hooks/useAsync";
import { useExpoLiveUpdates } from "../../../hooks/useExpoLiveUpdates";
import { useToast } from "../../../context/ToastContext";
import Loading from "../../../components/Loading";
import FloorPlanCanvas from "../../../components/FloorPlanCanvas";
import {
    EmptyState,
    ErrorState,
    Field,
    Modal,
    StatusBadge
} from "../../../components/Ui";
import { formatDate, toLocalInput } from "../../../utils/format";
import { EXPO_CATEGORIES, normalizeText, validateExpo } from "../../../utils/validators";
import { ExpoSelect, PanelIntro, ResponsiveTable } from "./shared";
import Button from "../../../components/Button";

const emptyExpo = {
    title: "", description: "", category: "Technology", venue: "", city: "",
    startDate: "", endDate: "", registrationDeadline: "", bannerImage: ""
};

export const OrganizerExposPanel = () => {
    const toast = useToast();
    const { data, loading, error, run } = useAsync(() => http.get("/expos/my-expos"), []);
    const [editing, setEditing] = useState(null);
    const [editingExpo, setEditingExpo] = useState(null);
    const [form, setForm] = useState(emptyExpo);
    const [errors, setErrors] = useState({});
    const [touched, setTouched] = useState({});
    const [savingExpo, setSavingExpo] = useState(false);
    const fieldRefs = useRef({});

    const openCreate = () => {
        setEditing("new");
        setEditingExpo(null);
        setForm(emptyExpo);
        setErrors({});
        setTouched({});
    };

    const openEdit = (expo) => {
        setEditing(expo._id);
        setEditingExpo(expo);
        setForm({
            title: expo.title || "",
            description: expo.description || "",
            category: expo.category || "",
            venue: expo.venue || "",
            city: expo.city || "",
            startDate: toLocalInput(expo.startDate),
            endDate: toLocalInput(expo.endDate),
            registrationDeadline: toLocalInput(expo.registrationDeadline),
            bannerImage: expo.bannerImage || ""
        });
        setErrors({});
        setTouched({});
    };

    const EXPO_FIELD_ORDER = [
        "title",
        "description",
        "category",
        "city",
        "venue",
        "startDate",
        "endDate",
        "registrationDeadline",
        "bannerImage"
    ];

    const validateExpoForm = (values = form, existingExpoValue = editingExpo) =>
        validateExpo(values, { existingStartDate: existingExpoValue?.startDate });

    const markExpoTouched = (keys = EXPO_FIELD_ORDER) => {
        setTouched((current) => {
            const next = { ...current };
            keys.forEach((key) => {
                next[key] = true;
            });
            return next;
        });
    };

    const focusExpoField = (field) => {
        requestAnimationFrame(() => {
            const node = fieldRefs.current[field];
            if (node && typeof node.focus === "function") {
                node.focus();
                node.scrollIntoView({ behavior: "smooth", block: "center" });
            }
        });
    };

    const updateExpoField = (field, value) => {
        const nextForm = { ...form, [field]: value };
        setForm(nextForm);

        if (["startDate", "endDate", "registrationDeadline"].includes(field)) {
            setErrors(validateExpoForm(nextForm));
            return;
        }

        if (touched[field] || errors[field]) {
            setErrors(validateExpoForm(nextForm));
        }
    };

    const handleExpoBlur = (field) => {
        markExpoTouched([field]);
        setErrors(validateExpoForm(form));
    };

    const applyExpoServerErrors = (error) => {
        const grouped = error?.data?.errors;
        const mapped = {};

        if (grouped && typeof grouped === "object" && !Array.isArray(grouped)) {
            Object.entries(grouped).forEach(([key, value]) => {
                if (EXPO_FIELD_ORDER.includes(key)) {
                    mapped[key] = Array.isArray(value) ? value[0] : String(value);
                }
            });
        }

        if (!Object.keys(mapped).length) {
            mapped._body = [error?.message || "Please correct the highlighted fields."];
        }

        setErrors(mapped);
        markExpoTouched(Object.keys(mapped).filter((key) => EXPO_FIELD_ORDER.includes(key)));
        const firstInvalidField = EXPO_FIELD_ORDER.find((field) => mapped[field]);
        if (firstInvalidField) {
            focusExpoField(firstInvalidField);
        }
    };

    const saveExpo = async (event) => {
        event.preventDefault();

        if (savingExpo) {
            return;
        }

        const expoErrors = validateExpoForm(form);
        setErrors(expoErrors);
        markExpoTouched();

        const firstInvalidField = EXPO_FIELD_ORDER.find((field) => expoErrors[field]);
        if (firstInvalidField) {
            focusExpoField(firstInvalidField);
            return;
        }

        setSavingExpo(true);

        try {
            const payload = {
                title: normalizeText(form.title),
                description: normalizeText(form.description),
                category: normalizeText(form.category),
                venue: normalizeText(form.venue),
                city: normalizeText(form.city),
                startDate: form.startDate,
                endDate: form.endDate,
                registrationDeadline: form.registrationDeadline,
                bannerImage: form.bannerImage
            };

            if (editing === "new") {
                await http.post("/expos", payload);
                toast.success("Expo created.");
            } else {
                await http.put(`/expos/${editing}`, payload);
                toast.success("Expo updated.");
            }

            setEditing(null);
            setEditingExpo(null);
            setForm(emptyExpo);
            setErrors({});
            setTouched({});
            run();
        } catch (err) {
            applyExpoServerErrors(err);
            toast.error(err.message);
        } finally {
            setSavingExpo(false);
        }
    };

    const togglePublish = async (expo) => {
        try {
            await http.patch(`/expos/${expo._id}/${expo.isPublished ? "unpublish" : "publish"}`);
            toast.success(expo.isPublished ? "Expo unpublished." : "Expo published.");
            run();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const remove = async (expo) => {
        try {
            await http.delete(`/expos/${expo._id}`);
            toast.success("Expo deleted.");
            run();
        } catch (err) {
            toast.error(err.message);
        }
    };

    if (loading) return <Loading label="Loading your expos..." />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    return (
        <>
            <PanelIntro
                title="My expos"
                description="Create, publish and manage your exhibitions."
                action={<Button variant="primary" type="button" onClick={openCreate} icon={Plus}>New expo</Button>}
            />

            {data.expos.length === 0 ? (
                <div className="card"><EmptyState title="You have not created an expo yet" icon={CalendarDays} action={<Button variant="primary" onClick={openCreate}>Create your first expo</Button>} /></div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2">
                    {data.expos.map((expo) => (
                        <div key={expo._id} className="card p-5">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h3 className="font-bold text-heading">{expo.title}</h3>
                                    <p className="mt-1 text-xs text-slate-500">{expo.category} · {expo.city}</p>
                                </div>
                                <StatusBadge value={expo.status} />
                            </div>
                            <div className="mt-4 space-y-1.5 text-xs text-slate-500">
                                <p className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5" /> {formatDate(expo.startDate)} - {formatDate(expo.endDate)}</p>
                                <p className="flex items-center gap-2"><MapPinned className="h-3.5 w-3.5" /> {expo.venue}</p>
                            </div>
                            <div className="mt-5 flex flex-wrap gap-2">
                                <Button variant="secondary" size="sm" onClick={() => openEdit(expo)}>Edit</Button>
                                <Button variant="secondary" size="sm" onClick={() => togglePublish(expo)}>
                                    {expo.isPublished ? "Unpublish" : "Publish"}
                                </Button>
                                <Button as={Link} variant="secondary" size="sm" to={`/expos/${expo._id}`}>Public view</Button>
                                <Button variant="danger" size="sm" onClick={() => remove(expo)}>Delete</Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === "new" ? "Create expo" : "Edit expo"} size="lg">
                <form onSubmit={saveExpo} noValidate className="grid gap-4 sm:grid-cols-2">
                    <Field label="Title" required error={errors.title} errorId="title-error" labelFor="expo-title" className="sm:col-span-2">
                        <input
                            id="expo-title"
                            ref={(node) => {
                                fieldRefs.current.title = node;
                            }}
                            className={`input ${errors.title ? "border-danger" : ""}`}
                            value={form.title}
                            maxLength={100}
                            required
                            aria-invalid={errors.title ? "true" : undefined}
                            aria-describedby={errors.title ? "title-error" : undefined}
                            onChange={(e) => updateExpoField("title", e.target.value)}
                            onBlur={() => handleExpoBlur("title")}
                        />
                        <p id="title-counter" className="mt-1 text-xs text-muted">{form.title.length}/100</p>
                    </Field>
                    <Field label="Description" required error={errors.description} errorId="description-error" labelFor="expo-description" className="sm:col-span-2">
                        <textarea
                            id="expo-description"
                            ref={(node) => {
                                fieldRefs.current.description = node;
                            }}
                            className={`input min-h-24 resize-y ${errors.description ? "border-danger" : ""}`}
                            value={form.description}
                            maxLength={2000}
                            required
                            aria-invalid={errors.description ? "true" : undefined}
                            aria-describedby={errors.description ? "description-error" : undefined}
                            onChange={(e) => updateExpoField("description", e.target.value)}
                            onBlur={() => handleExpoBlur("description")}
                        />
                        <p id="description-counter" className="mt-1 text-xs text-muted">{form.description.length}/2000</p>
                    </Field>
                    <Field label="Category" required error={errors.category} errorId="category-error" labelFor="expo-category">
                        <select
                            id="expo-category"
                            className={`input ${errors.category ? "border-danger" : ""}`}
                            value={form.category}
                            required
                            aria-invalid={errors.category ? "true" : undefined}
                            aria-describedby={errors.category ? "category-error" : undefined}
                            onChange={(e) => updateExpoField("category", e.target.value)}
                            onBlur={() => handleExpoBlur("category")}
                        >
                            {EXPO_CATEGORIES.map((category) => (
                                <option key={category} value={category}>{category}</option>
                            ))}
                        </select>
                    </Field>
                    <Field label="City" required error={errors.city} errorId="city-error" labelFor="expo-city">
                        <input
                            id="expo-city"
                            ref={(node) => {
                                fieldRefs.current.city = node;
                            }}
                            className={`input ${errors.city ? "border-danger" : ""}`}
                            value={form.city}
                            required
                            aria-invalid={errors.city ? "true" : undefined}
                            aria-describedby={errors.city ? "city-error" : undefined}
                            onChange={(e) => updateExpoField("city", e.target.value)}
                            onBlur={() => handleExpoBlur("city")}
                        />
                    </Field>
                    <Field label="Venue" required error={errors.venue} errorId="venue-error" labelFor="expo-venue" className="sm:col-span-2">
                        <input
                            id="expo-venue"
                            ref={(node) => {
                                fieldRefs.current.venue = node;
                            }}
                            className={`input ${errors.venue ? "border-danger" : ""}`}
                            value={form.venue}
                            required
                            aria-invalid={errors.venue ? "true" : undefined}
                            aria-describedby={errors.venue ? "venue-error" : undefined}
                            onChange={(e) => updateExpoField("venue", e.target.value)}
                            onBlur={() => handleExpoBlur("venue")}
                        />
                    </Field>
                    <Field label="Start date" required error={errors.startDate} errorId="startDate-error" labelFor="expo-startDate">
                        <input
                            id="expo-startDate"
                            ref={(node) => {
                                fieldRefs.current.startDate = node;
                            }}
                            type="datetime-local"
                            className={`input ${errors.startDate ? "border-danger" : ""}`}
                            value={form.startDate}
                            required
                            min={editing === "new" ? toLocalInput(new Date(Date.now() + 5 * 60 * 1000)) : undefined}
                            aria-invalid={errors.startDate ? "true" : undefined}
                            aria-describedby={errors.startDate ? "startDate-error" : undefined}
                            onChange={(e) => updateExpoField("startDate", e.target.value)}
                            onBlur={() => handleExpoBlur("startDate")}
                        />
                    </Field>
                    <Field label="End date" required error={errors.endDate} errorId="endDate-error" labelFor="expo-endDate">
                        <input
                            id="expo-endDate"
                            ref={(node) => {
                                fieldRefs.current.endDate = node;
                            }}
                            type="datetime-local"
                            className={`input ${errors.endDate ? "border-danger" : ""}`}
                            value={form.endDate}
                            required
                            min={form.startDate || undefined}
                            max={form.startDate ? toLocalInput(new Date(new Date(form.startDate).getTime() + 30 * 24 * 60 * 60 * 1000)) : undefined}
                            aria-invalid={errors.endDate ? "true" : undefined}
                            aria-describedby={errors.endDate ? "endDate-error" : undefined}
                            onChange={(e) => updateExpoField("endDate", e.target.value)}
                            onBlur={() => handleExpoBlur("endDate")}
                        />
                    </Field>
                    <Field label="Registration deadline" required error={errors.registrationDeadline} errorId="registrationDeadline-error" labelFor="expo-registrationDeadline">
                        <input
                            id="expo-registrationDeadline"
                            ref={(node) => {
                                fieldRefs.current.registrationDeadline = node;
                            }}
                            type="datetime-local"
                            className={`input ${errors.registrationDeadline ? "border-danger" : ""}`}
                            value={form.registrationDeadline}
                            required
                            max={form.startDate || undefined}
                            aria-invalid={errors.registrationDeadline ? "true" : undefined}
                            aria-describedby={errors.registrationDeadline ? "registrationDeadline-error" : undefined}
                            onChange={(e) => updateExpoField("registrationDeadline", e.target.value)}
                            onBlur={() => handleExpoBlur("registrationDeadline")}
                        />
                    </Field>
                    <Field label="Banner image URL" error={errors.bannerImage} errorId="bannerImage-error" labelFor="expo-bannerImage">
                        <input
                            id="expo-bannerImage"
                            ref={(node) => {
                                fieldRefs.current.bannerImage = node;
                            }}
                            className={`input ${errors.bannerImage ? "border-danger" : ""}`}
                            value={form.bannerImage}
                            maxLength={500}
                            aria-invalid={errors.bannerImage ? "true" : undefined}
                            aria-describedby={errors.bannerImage ? "bannerImage-error" : undefined}
                            onChange={(e) => updateExpoField("bannerImage", e.target.value)}
                            onBlur={() => handleExpoBlur("bannerImage")}
                        />
                    </Field>
                    <div className="sm:col-span-2">
                        <Button variant="primary" fullWidth className="sm:w-auto" type="submit" icon={CheckCircle2} loading={savingExpo} disabled={savingExpo}>Save expo</Button>
                    </div>
                </form>
            </Modal>
        </>
    );
};

export { default as OrganizerVenuePanel } from "./OrganizerVenuePanel";

const FLOOR_PLAN_MIN = 300;
const FLOOR_PLAN_MAX = 4000;
const DEFAULT_ZONE_COLOR = "#F5EAF4";
const DEFAULT_CANVAS_SETTINGS = { backgroundColor: "#F5EAF4", gridSize: 40, showGrid: true };
const LAST_FLOOR_PLAN_EXPO_KEY = "EventSphere.floorplans.lastExpoId";
const LEGACY_LAST_FLOOR_PLAN_EXPO_KEY = "eventsphere.floorplans.lastExpoId";

/* Keep floor-plan selection from the old brand without breaking saved state. */
const readLastFloorPlanExpo = () => {
    try {
        return localStorage.getItem(LAST_FLOOR_PLAN_EXPO_KEY)
            || localStorage.getItem(LEGACY_LAST_FLOOR_PLAN_EXPO_KEY)
            || "";
    } catch {
        return "";
    }
};

const writeLastFloorPlanExpo = (id) => {
    try {
        localStorage.setItem(LAST_FLOOR_PLAN_EXPO_KEY, id);
        localStorage.removeItem(LEGACY_LAST_FLOOR_PLAN_EXPO_KEY);
    } catch {
        /* storage unavailable */
    }
};

const floorPlanText = (value) => String(value ?? "").trim();

const emptyFloorPlanForm = () => ({
    title: "Main Floor Plan",
    description: "",
    width: 900,
    height: 600,
    zones: [],
    entranceEnabled: false,
    entrance: { x: 390, y: 540, width: 120, height: 34 }
});

const planToFloorPlanForm = (plan) => {
    const width = Number(plan?.dimensions?.width) || 900;
    const height = Number(plan?.dimensions?.height) || 600;
    const entrance = plan?.entrance;

    return {
        title: plan?.title || "Main Floor Plan",
        description: plan?.description || "",
        width,
        height,
        zones: (Array.isArray(plan?.zones) ? plan.zones : []).map((zone) => ({
            name: zone?.name || "",
            x: zone?.x ?? "",
            y: zone?.y ?? "",
            width: zone?.width ?? "",
            height: zone?.height ?? "",
            color: zone?.color || DEFAULT_ZONE_COLOR
        })),
        entranceEnabled: Boolean(
            entrance && (entrance.x != null || entrance.y != null || entrance.width != null)
        ),
        entrance: {
            x: entrance?.x ?? Math.max(0, Math.round(width / 2 - 60)),
            y: entrance?.y ?? Math.max(0, height - 34),
            width: entrance?.width ?? 120,
            height: entrance?.height ?? 34
        }
    };
};

const validateFloorPlanForm = (form) => {
    const errors = {};
    const blank = (value) => value === "" || value === null || value === undefined;
    const numeric = (value) => (blank(value) ? NaN : Number(value));

    if (!floorPlanText(form.title)) errors.title = "Give this plan a title.";

    const width = numeric(form.width);
    const height = numeric(form.height);

    if (!Number.isFinite(width) || width < FLOOR_PLAN_MIN || width > FLOOR_PLAN_MAX) {
        errors.width = `Canvas width must be between ${FLOOR_PLAN_MIN} and ${FLOOR_PLAN_MAX}.`;
    }
    if (!Number.isFinite(height) || height < FLOOR_PLAN_MIN || height > FLOOR_PLAN_MAX) {
        errors.height = `Canvas height must be between ${FLOOR_PLAN_MIN} and ${FLOOR_PLAN_MAX}.`;
    }

    const zoneErrors = (form.zones || []).map((zone) => {
        const row = {};
        const x = numeric(zone.x);
        const y = numeric(zone.y);
        const zoneWidth = numeric(zone.width);
        const zoneHeight = numeric(zone.height);

        if (!floorPlanText(zone.name)) row.name = "Zone name is required.";
        if (!Number.isFinite(x) || x < 0) row.x = "X must be 0 or more.";
        if (!Number.isFinite(y) || y < 0) row.y = "Y must be 0 or more.";
        if (!Number.isFinite(zoneWidth) || zoneWidth <= 0) row.width = "Width must be greater than 0.";
        if (!Number.isFinite(zoneHeight) || zoneHeight <= 0) row.height = "Height must be greater than 0.";

        if (
            Number.isFinite(x) && Number.isFinite(y) &&
            Number.isFinite(zoneWidth) && Number.isFinite(zoneHeight) &&
            Number.isFinite(width) && Number.isFinite(height) &&
            (x + zoneWidth > width || y + zoneHeight > height)
        ) {
            row.bounds = "Keep this zone inside the canvas.";
        }

        return row;
    });

    if (zoneErrors.some((row) => Object.keys(row).length > 0)) errors.zones = zoneErrors;

    if (form.entranceEnabled) {
        const entranceErrors = {};
        const x = numeric(form.entrance?.x);
        const y = numeric(form.entrance?.y);
        const entranceWidth = numeric(form.entrance?.width);
        const entranceHeight = numeric(form.entrance?.height);

        if (!Number.isFinite(x) || x < 0) entranceErrors.x = "X must be 0 or more.";
        if (!Number.isFinite(y) || y < 0) entranceErrors.y = "Y must be 0 or more.";
        if (!Number.isFinite(entranceWidth) || entranceWidth <= 0) entranceErrors.width = "Width must be greater than 0.";
        if (!Number.isFinite(entranceHeight) || entranceHeight <= 0) entranceErrors.height = "Height must be greater than 0.";

        if (
            Number.isFinite(x) && Number.isFinite(y) &&
            Number.isFinite(entranceWidth) && Number.isFinite(entranceHeight) &&
            Number.isFinite(width) && Number.isFinite(height) &&
            (x + entranceWidth > width || y + entranceHeight > height)
        ) {
            entranceErrors.bounds = "Keep the entrance inside the canvas.";
        }

        if (Object.keys(entranceErrors).length > 0) errors.entrance = entranceErrors;
    }

    return errors;
};

const buildFloorPlanPayload = (form) => {
    const payload = {
        title: floorPlanText(form.title),
        description: form.description || "",
        dimensions: { width: Number(form.width), height: Number(form.height) },
        zones: (form.zones || []).map((zone) => ({
            name: floorPlanText(zone.name),
            x: Number(zone.x),
            y: Number(zone.y),
            width: Number(zone.width),
            height: Number(zone.height),
            color: zone.color || DEFAULT_ZONE_COLOR
        })),
        canvasSettings: { ...DEFAULT_CANVAS_SETTINGS }
    };

    payload.entrance = form.entranceEnabled
        ? {
            x: Number(form.entrance.x),
            y: Number(form.entrance.y),
            width: Number(form.entrance.width),
            height: Number(form.entrance.height)
        }
        : null;

    return payload;
};

const EditorNumber = ({ label, id, value, error, onChange, min = 0 }) => (
    <div>
        <label htmlFor={id} className="mb-1 block text-[11px] font-semibold text-slate-600">{label}</label>
        <input
            id={id}
            type="number"
            min={min}
            step="1"
            className={`input text-xs ${error ? "border-danger" : ""}`}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            aria-invalid={error ? "true" : undefined}
        />
        {error && <p className="mt-0.5 text-[10px] text-danger">{error}</p>}
    </div>
);

const FloorPlanPreview = ({ form }) => {
    const width = Number(form.width) || 900;
    const height = Number(form.height) || 600;

    return (
        <div className="rounded-field border border-line bg-app p-2">
            <svg
                viewBox={`0 0 ${width} ${height}`}
                className="mx-auto block max-h-44 w-full rounded-lg border border-line bg-white"
                role="img"
                aria-label="Floor plan preview"
            >
                <defs>
                    <pattern id="floor-preview-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#E4DDF0" strokeWidth="1" />
                    </pattern>
                </defs>
                <rect width={width} height={height} fill="url(#floor-preview-grid)" />
                {(form.zones || []).map((zone, index) => (
                    <g key={`preview-zone-${index}`}>
                        <rect
                            x={Number(zone.x) || 0}
                            y={Number(zone.y) || 0}
                            width={Number(zone.width) || 0}
                            height={Number(zone.height) || 0}
                            rx="8"
                            fill={zone.color || DEFAULT_ZONE_COLOR}
                            fillOpacity="0.7"
                            stroke="#E4DDF0"
                            strokeDasharray="5 4"
                        />
                        <text
                            x={(Number(zone.x) || 0) + 8}
                            y={(Number(zone.y) || 0) + 16}
                            fill="#15132D"
                            fontSize="12"
                            fontWeight="700"
                        >
                            {zone.name || `Zone ${index + 1}`}
                        </text>
                    </g>
                ))}
                {form.entranceEnabled && (
                    <g>
                        <rect
                            x={Number(form.entrance.x) || 0}
                            y={Number(form.entrance.y) || 0}
                            width={Number(form.entrance.width) || 0}
                            height={Number(form.entrance.height) || 0}
                            rx="7"
                            fill="#3B3857"
                        />
                        <text
                            x={(Number(form.entrance.x) || 0) + (Number(form.entrance.width) || 0) / 2}
                            y={(Number(form.entrance.y) || 0) + 20}
                            textAnchor="middle"
                            fill="white"
                            fontSize="11"
                            fontWeight="700"
                        >
                            ENTRANCE
                        </text>
                    </g>
                )}
            </svg>
        </div>
    );
};

const FloorPlanFormFields = ({
    form,
    setForm,
    errors,
    booths,
    boothPosition,
    setBoothPosition,
    onSaveBoothPosition,
    positionSaving,
    onSubmit
}) => {
    const zoneErrors = Array.isArray(errors.zones) ? errors.zones : [];
    const entranceErrors = errors.entrance || {};

    const updateZone = (index, field, value) => {
        setForm((current) => ({
            ...current,
            zones: current.zones.map((zone, zoneIndex) =>
                zoneIndex === index ? { ...zone, [field]: value } : zone
            )
        }));
    };

    const addZone = () => {
        setForm((current) => ({
            ...current,
            zones: [
                ...current.zones,
                { name: "", x: 0, y: 0, width: 120, height: 80, color: DEFAULT_ZONE_COLOR }
            ]
        }));
    };

    const removeZone = (index) => {
        setForm((current) => ({
            ...current,
            zones: current.zones.filter((_, zoneIndex) => zoneIndex !== index)
        }));
    };

    const updateEntrance = (field, value) => {
        setForm((current) => ({
            ...current,
            entrance: { ...current.entrance, [field]: value }
        }));
    };

    const useBottomCenter = () => {
        const width = Number(form.width) || 900;
        const height = Number(form.height) || 600;
        const entranceWidth = Number(form.entrance.width) || 120;
        const entranceHeight = Number(form.entrance.height) || 34;

        setForm((current) => ({
            ...current,
            entrance: {
                ...current.entrance,
                x: Math.max(0, Math.round((width - entranceWidth) / 2)),
                y: Math.max(0, height - entranceHeight)
            }
        }));
    };

    const selectBooth = (boothId) => {
        const booth = booths.find((item) => item._id === boothId);
        setBoothPosition({
            boothId,
            x: booth?.position?.x ?? 0,
            y: booth?.position?.y ?? 0
        });
    };

    const positionValid =
        boothPosition.boothId &&
        Number.isFinite(Number(boothPosition.x)) &&
        Number.isFinite(Number(boothPosition.y)) &&
        Number(boothPosition.x) >= 0 &&
        Number(boothPosition.y) >= 0;

    return (
        <form id="floor-plan-form" onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required error={errors.title} errorId="floor-title-error">
                <input
                    id="floor-title"
                    className={`input ${errors.title ? "border-danger" : ""}`}
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    aria-invalid={errors.title ? "true" : undefined}
                    aria-describedby={errors.title ? "floor-title-error" : undefined}
                />
            </Field>
            <Field label="Description">
                <textarea
                    className="input"
                    rows="1"
                    value={form.description}
                    onChange={(event) => setForm({ ...form, description: event.target.value })}
                />
            </Field>
            <EditorNumber
                label="Canvas width"
                id="floor-width"
                min={FLOOR_PLAN_MIN}
                value={form.width}
                error={errors.width}
                onChange={(value) => setForm({ ...form, width: value })}
            />
            <EditorNumber
                label="Canvas height"
                id="floor-height"
                min={FLOOR_PLAN_MIN}
                value={form.height}
                error={errors.height}
                onChange={(value) => setForm({ ...form, height: value })}
            />

            <Field
                label="Zones"
                className="sm:col-span-2"
                hint="Add named areas such as Food court or Networking lounge."
                error={Array.isArray(errors.zones) ? "Fix the highlighted zone values." : errors.zones}
                errorId="floor-zones-error"
            >
                <div className="space-y-2">
                    {form.zones.length === 0 && (
                        <p className="rounded-field border border-dashed border-line p-3 text-xs text-slate-500">
                            No zones yet. Add one below if you want labelled areas on the plan.
                        </p>
                    )}
                    {form.zones.map((zone, index) => {
                        const rowErrors = zoneErrors[index] || {};

                        return (
                            <div key={`zone-${index}`} className="rounded-field border border-line bg-white p-2">
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-8">
                                    <div className="col-span-2 sm:col-span-2">
                                        <label htmlFor={`zone-${index}-name`} className="mb-1 block text-[11px] font-semibold text-slate-600">
                                            Name
                                        </label>
                                        <input
                                            id={`zone-${index}-name`}
                                            className={`input text-xs ${rowErrors.name ? "border-danger" : ""}`}
                                            value={zone.name}
                                            onChange={(event) => updateZone(index, "name", event.target.value)}
                                            aria-invalid={rowErrors.name ? "true" : undefined}
                                        />
                                    </div>
                                    <EditorNumber label="X" id={`zone-${index}-x`} value={zone.x} error={rowErrors.x} onChange={(value) => updateZone(index, "x", value)} />
                                    <EditorNumber label="Y" id={`zone-${index}-y`} value={zone.y} error={rowErrors.y} onChange={(value) => updateZone(index, "y", value)} />
                                    <EditorNumber label="Width" id={`zone-${index}-width`} value={zone.width} error={rowErrors.width} onChange={(value) => updateZone(index, "width", value)} />
                                    <EditorNumber label="Height" id={`zone-${index}-height`} value={zone.height} error={rowErrors.height} onChange={(value) => updateZone(index, "height", value)} />
                                    <div>
                                        <label htmlFor={`zone-${index}-color`} className="mb-1 block text-[11px] font-semibold text-slate-600">
                                            Color
                                        </label>
                                        <input
                                            id={`zone-${index}-color`}
                                            type="color"
                                            className="input h-9 w-full p-1"
                                            value={zone.color || DEFAULT_ZONE_COLOR}
                                            onChange={(event) => updateZone(index, "color", event.target.value)}
                                        />
                                    </div>
                                    <div className="flex items-end justify-center">
                                        <Button
                                            variant="icon-delete"
                                            size="icon"
                                            icon={Trash2}
                                            title={`Remove zone ${index + 1}`}
                                            aria-label={`Remove zone ${index + 1}`}
                                            onClick={() => removeZone(index)}
                                        />
                                    </div>
                                </div>
                                {rowErrors.bounds && <p className="mt-1 text-[10px] text-danger">{rowErrors.bounds}</p>}
                            </div>
                        );
                    })}
                    <Button variant="secondary" size="sm" icon={Plus} onClick={addZone}>Add zone</Button>
                </div>
            </Field>

            <Field
                label="Entrance (optional)"
                className="sm:col-span-2"
                error={entranceErrors.bounds}
                errorId="floor-entrance-error"
            >
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                        type="checkbox"
                        className="h-4 w-4 accent-steel-600"
                        checked={form.entranceEnabled}
                        onChange={(event) => setForm({ ...form, entranceEnabled: event.target.checked })}
                    />
                    Show entrance marker
                </label>
                {form.entranceEnabled && (
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <EditorNumber label="X" id="entrance-x" value={form.entrance.x} error={entranceErrors.x} onChange={(value) => updateEntrance("x", value)} />
                        <EditorNumber label="Y" id="entrance-y" value={form.entrance.y} error={entranceErrors.y} onChange={(value) => updateEntrance("y", value)} />
                        <EditorNumber label="Width" id="entrance-width" value={form.entrance.width} error={entranceErrors.width} onChange={(value) => updateEntrance("width", value)} />
                        <EditorNumber label="Height" id="entrance-height" value={form.entrance.height} error={entranceErrors.height} onChange={(value) => updateEntrance("height", value)} />
                        <div className="flex items-end">
                            <Button variant="subtle" size="sm" onClick={useBottomCenter}>Bottom center</Button>
                        </div>
                    </div>
                )}
            </Field>

            <Field label="Booth positions" className="sm:col-span-2" hint="Saved on each booth and shown on the published plan.">
                {booths.length === 0 ? (
                    <p className="rounded-field border border-dashed border-line p-3 text-xs text-slate-500">
                        Add booths in the Halls &amp; booths tab to place them here.
                    </p>
                ) : (
                    <div className="grid gap-2 sm:grid-cols-4">
                        <div>
                            <label htmlFor="booth-position-select" className="mb-1 block text-[11px] font-semibold text-slate-600">Booth</label>
                            <select
                                id="booth-position-select"
                                className="input text-xs"
                                value={boothPosition.boothId}
                                onChange={(event) => selectBooth(event.target.value)}
                            >
                                <option value="">Choose a booth...</option>
                                {booths.map((booth) => (
                                    <option key={booth._id} value={booth._id}>
                                        {booth.boothNumber}{booth.boothName ? ` · ${booth.boothName}` : ""}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <EditorNumber label="X" id="booth-position-x" value={boothPosition.x} onChange={(value) => setBoothPosition({ ...boothPosition, x: value })} />
                        <EditorNumber label="Y" id="booth-position-y" value={boothPosition.y} onChange={(value) => setBoothPosition({ ...boothPosition, y: value })} />
                        <div className="flex items-end">
                            <Button
                                variant="secondary"
                                size="sm"
                                loading={positionSaving}
                                disabled={!positionValid || positionSaving}
                                onClick={onSaveBoothPosition}
                            >
                                Save position
                            </Button>
                        </div>
                    </div>
                )}
            </Field>

            <Field label="Live preview" className="sm:col-span-2" hint="Scaled preview; values are in canvas units.">
                <FloorPlanPreview form={form} />
            </Field>

            <details className="rounded-field border border-line bg-white sm:col-span-2">
                <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-slate-700">
                    Advanced (generated JSON)
                </summary>
                <pre className="thin-scroll max-h-40 overflow-auto border-t border-line px-3 py-2 font-mono text-[10px] leading-relaxed text-slate-600">
                    {JSON.stringify(buildFloorPlanPayload(form), null, 2)}
                </pre>
            </details>
        </form>
    );
};

export const OrganizerFloorPlansPanel = () => {
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const [expoId, setExpoId] = useState(searchParams.get("expo") || "");
    const expoIdRef = useRef(expoId);
    const [hasExpos, setHasExpos] = useState(true);
    const [plan, setPlan] = useState(null);
    const [formOpen, setFormOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState(false);
    const [form, setForm] = useState(emptyFloorPlanForm);
    const [saving, setSaving] = useState(false);
    const [positionSaving, setPositionSaving] = useState(false);
    const [boothPosition, setBoothPosition] = useState({ boothId: "", x: 0, y: 0 });

    const selectExpo = useCallback((nextId) => {
        if (!nextId || nextId === expoIdRef.current) return;
        expoIdRef.current = nextId;
        setExpoId(nextId);
        writeLastFloorPlanExpo(nextId);
        setSearchParams((previous) => {
            const params = new URLSearchParams(previous);
            params.set("tab", "floorplans");
            params.set("expo", nextId);
            return params;
        }, { replace: true });
    }, [setSearchParams]);

    const handleExposLoaded = useCallback((expos) => {
        setHasExpos(expos.length > 0);

        if (expos.length === 0) {
            if (expoIdRef.current) {
                expoIdRef.current = "";
                setExpoId("");
            }
            return;
        }

        let savedId = "";
        savedId = readLastFloorPlanExpo();

        const currentId = expoIdRef.current;
        const nextId = expos.some((expo) => expo._id === currentId)
            ? currentId
            : expos.find((expo) => expo._id === savedId)?._id || expos[0]?._id;

        if (nextId && nextId !== currentId) selectExpo(nextId);
    }, [selectExpo]);

    const load = async () => {
        if (!expoId) return setPlan(null);
        try {
            const response = await http.get(`/floor-plans/expo/${expoId}`);
            setPlan(response.floorPlan || null);
        } catch {
            setPlan(null);
        }
    };

    useEffect(() => {
        setPlan(null);
        load();
    }, [expoId]);

    const mapData = useAsync(
        () => (expoId ? http.get(`/public/expos/${expoId}/map`) : Promise.resolve({ halls: [], booths: [] })),
        [expoId]
    );

    const boothsForEditor = mapData.data?.booths || [];

    useEffect(() => {
        const booths = mapData.data?.booths || [];
        setBoothPosition((current) => {
            if (current.boothId && booths.some((booth) => booth._id === current.boothId)) return current;
            const first = booths[0];
            return first
                ? { boothId: first._id, x: first.position?.x ?? 0, y: first.position?.y ?? 0 }
                : { boothId: "", x: 0, y: 0 };
        });
    }, [mapData.data?.booths]);

    useExpoLiveUpdates(expoId, {
        onBoothChanged: () => mapData.run(),
        onFloorPlanChanged: () => {
            load();
            mapData.run();
        }
    });

    const formErrors = useMemo(() => validateFloorPlanForm(form), [form]);
    const formInvalid = Object.keys(formErrors).length > 0;

    const openCreate = () => {
        setEditingPlan(false);
        setForm(emptyFloorPlanForm());
        setFormOpen(true);
    };

    const openEdit = () => {
        setEditingPlan(true);
        setForm(planToFloorPlanForm(plan));
        setFormOpen(true);
    };

    const save = async (event) => {
        event.preventDefault();
        if (formInvalid || saving) return;

        setSaving(true);
        try {
            const payload = buildFloorPlanPayload(form);
            const response = editingPlan && plan
                ? await http.patch(`/floor-plans/${plan._id}`, payload)
                : await http.post(`/floor-plans/expo/${expoId}`, payload);

            setPlan(response.floorPlan);
            setFormOpen(false);
            toast.success(editingPlan ? "Floor plan updated." : "Floor plan created.");
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const saveBoothPosition = async () => {
        if (!boothPosition.boothId || positionSaving) return;

        setPositionSaving(true);
        try {
            await http.put(`/booths/${boothPosition.boothId}`, {
                position: { x: Number(boothPosition.x), y: Number(boothPosition.y) }
            });
            toast.success("Booth position saved.");
            mapData.run();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setPositionSaving(false);
        }
    };

    const publish = async () => {
        try {
            const response = await http.patch(`/floor-plans/${plan._id}/publish`);
            setPlan(response.floorPlan);
            toast.success("Floor plan published.");
        } catch (err) { toast.error(err.message); }
    };

    return (
        <>
            <PanelIntro title="Interactive floor plans" description="Design a map and publish it for attendees." />
            <div className="card mb-5 grid gap-4 p-5 sm:grid-cols-2">
                <ExpoSelect
                    value={expoId}
                    onChange={selectExpo}
                    includePlaceholder={false}
                    autoSelectFirst={false}
                    hideEmptyMessage
                    onExposLoaded={handleExposLoaded}
                />
                <div className="flex flex-wrap items-end gap-2">
                    {plan && <Button variant="secondary" onClick={openEdit} icon={Pencil}>Edit floor plan</Button>}
                    {plan?.status !== "Published" && plan && (
                        <Button variant="secondary" onClick={publish} icon={Radio}>Publish</Button>
                    )}
                </div>
            </div>

            {!hasExpos ? (
                <div className="card">
                    <EmptyState
                        title="Create an expo first"
                        description="Add an expo in the My expos tab, then design its floor plan here."
                        icon={MapPinned}
                    />
                </div>
            ) : !expoId ? (
                <div className="card"><Loading label="Opening floor plan..." /></div>
            ) : plan ? (
                <FloorPlanCanvas
                    floorPlan={plan}
                    halls={mapData.data?.halls || []}
                    booths={mapData.data?.booths || []}
                />
            ) : (
                <div className="card">
                    <EmptyState
                        title="No floor plan for this expo"
                        description="Create one to show booth positions to attendees."
                        icon={MapPinned}
                        action={<Button variant="primary" onClick={openCreate} icon={FilePlus2}>Create floor plan</Button>}
                    />
                </div>
            )}

            <Modal
                open={formOpen}
                onClose={() => !saving && setFormOpen(false)}
                title={editingPlan ? "Edit floor plan" : "Create floor plan"}
                description="Draw zones and an entrance without typing JSON."
                size="xl"
                busy={saving}
                footer={
                    <Button
                        type="submit"
                        form="floor-plan-form"
                        variant="primary"
                        icon={FilePlus2}
                        loading={saving}
                        disabled={formInvalid || saving}
                    >
                        {editingPlan ? "Save changes" : "Create floor plan"}
                    </Button>
                }
            >
                <FloorPlanFormFields
                    form={form}
                    setForm={setForm}
                    errors={formErrors}
                    booths={boothsForEditor}
                    boothPosition={boothPosition}
                    setBoothPosition={setBoothPosition}
                    onSaveBoothPosition={saveBoothPosition}
                    positionSaving={positionSaving}
                    onSubmit={save}
                />
            </Modal>
        </>
    );
};

export const OrganizerApplicationsPanel = () => {
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const [expoId, setExpoId] = useState(searchParams.get("expo") || "");
    const { data, loading, error, run } = useAsync(
        () => (expoId ? http.get(`/exhibitors/expo/${expoId}/applications`) : Promise.resolve({ applications: [] })),
        [expoId]
    );

    const selectExpo = useCallback((nextId) => {
        setExpoId(nextId);
        setSearchParams((previous) => {
            const params = new URLSearchParams(previous);
            params.set("tab", "applications");
            if (nextId) params.set("expo", nextId);
            else params.delete("expo");
            return params;
        }, { replace: true });
    }, [setSearchParams]);

    const review = async (application, status) => {
        try {
            await http.patch(`/exhibitors/applications/${application._id}/review`, { status, organizerResponse: `Application ${status.toLowerCase()}.` });
            toast.success(`Application ${status.toLowerCase()}.`);
            run();
        } catch (err) { toast.error(err.message); }
    };

    return (
        <>
            <PanelIntro title="Exhibitor applications" description="Approve or reject companies requesting a place at your expo." />
            <div className="card mb-5 grid gap-4 p-5 sm:grid-cols-2"><ExpoSelect value={expoId} onChange={selectExpo} /></div>
            {!expoId ? <div className="card"><EmptyState title="Select an expo to review applications" icon={Users} /></div> : loading ? <Loading /> : error ? <div className="card"><ErrorState message={error.message} onRetry={run} /></div> : data.applications.length === 0 ? <div className="card"><EmptyState title="No applications received" /></div> : (
                <div className="card overflow-hidden">
                    <ResponsiveTable headers={["Exhibitor", "Requirements", "Status", "Applied", "Actions"]}>
                        {data.applications.map((item) => (
                            <tr key={item._id}>
                                <td className="px-4 py-3 font-semibold text-slate-800">{item.exhibitor?.fullName || "Exhibitor"}</td>
                                <td className="px-4 py-3 text-slate-600">{item.boothRequirements || "-"}</td>
                                <td className="px-4 py-3"><StatusBadge value={item.status} /></td>
                                <td className="px-4 py-3 text-xs text-slate-500">{formatDate(item.createdAt)}</td>
                                <td className="px-4 py-3">
                                    {item.status === "Pending" ? (
                                        <div className="flex gap-2">
                                            <Button variant="secondary" size="sm" onClick={() => review(item, "Approved")}>Approve</Button>
                                            <Button variant="danger" size="sm" onClick={() => review(item, "Rejected")}>Reject</Button>
                                        </div>
                                    ) : <span className="text-xs text-muted">Reviewed</span>}
                                </td>
                            </tr>
                        ))}
                    </ResponsiveTable>
                </div>
            )}
        </>
    );
};

export const OrganizerReservationsPanel = () => {
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();
    const [expoId, setExpoId] = useState(searchParams.get("expo") || "");
    const [rejectTarget, setRejectTarget] = useState(null);
    const [rejectionReason, setRejectionReason] = useState("");
    const [rejecting, setRejecting] = useState(false);
    const { data, loading, error, run } = useAsync(
        () => (expoId ? http.get(`/booth-reservations/expo/${expoId}`) : Promise.resolve({ reservations: [] })),
        [expoId]
    );

    useExpoLiveUpdates(expoId, {
        onBoothChanged: () => run()
    });

    const selectExpo = useCallback((nextId) => {
        setExpoId(nextId);
        setSearchParams((previous) => {
            const params = new URLSearchParams(previous);
            params.set("tab", "reservations");
            if (nextId) params.set("expo", nextId);
            else params.delete("expo");
            return params;
        }, { replace: true });
    }, [setSearchParams]);

    const review = async (reservation, status) => {
        try {
            await http.patch(`/booth-reservations/${reservation._id}/review`, { status });
            toast.success(`Reservation ${status.toLowerCase()}.`);
            run();
        } catch (err) { toast.error(err.message); }
    };

    const closeReject = () => {
        if (rejecting) return;
        setRejectTarget(null);
        setRejectionReason("");
    };

    const confirmReject = async () => {
        const reason = rejectionReason.trim();
        if (!reason || rejecting || !rejectTarget) return;
        setRejecting(true);
        try {
            await http.patch(`/booth-reservations/${rejectTarget._id}/review`, {
                status: "Rejected",
                rejectionReason: reason
            });
            setRejectTarget(null);
            setRejectionReason("");
            toast.success("Reservation rejected");
            await run().catch(() => {});
        } catch (err) { toast.error(err.message); }
        finally { setRejecting(false); }
    };

    return (
        <>
            <PanelIntro title="Booth reservations" description="Review exhibitor requests and allocate booths." />
            <div className="card mb-5 grid gap-4 p-5 sm:grid-cols-2"><ExpoSelect value={expoId} onChange={selectExpo} /></div>
            {!expoId ? <div className="card"><EmptyState title="Select an expo to review reservations" icon={Store} /></div> : loading ? <Loading /> : error ? <div className="card"><ErrorState message={error.message} onRetry={run} /></div> : data.reservations.length === 0 ? <div className="card"><EmptyState title="No reservation requests" /></div> : (
                <div className="card overflow-hidden">
                    <ResponsiveTable headers={["Exhibitor", "Booth", "Message", "Status", "Actions"]}>
                        {data.reservations.map((item) => (
                            <tr key={item._id}>
                                <td className="px-4 py-3 font-semibold text-slate-800">{item.exhibitor?.fullName || "Exhibitor"}</td>
                                <td className="px-4 py-3 text-slate-600">{item.booth?.boothNumber || "-"}</td>
                                <td className="px-4 py-3 text-slate-500">{item.message || "-"}</td>
                                <td className="px-4 py-3"><StatusBadge value={item.status} /></td>
                                <td className="px-4 py-3">
                                    {item.status === "Pending" ? (
                                        <div className="flex gap-2">
                                            <Button variant="secondary" size="sm" onClick={() => review(item, "Approved")}>Approve</Button>
                                            <Button variant="danger" size="sm" onClick={() => {
                                                setRejectionReason("");
                                                setRejectTarget(item);
                                            }}>Reject</Button>
                                        </div>
                                    ) : <span className="text-xs text-muted">-</span>}
                                </td>
                            </tr>
                        ))}
                    </ResponsiveTable>
                </div>
            )}
            <Modal
                open={Boolean(rejectTarget)}
                onClose={closeReject}
                title="Reject reservation"
                description={`${rejectTarget?.exhibitor?.fullName || "Exhibitor"}, Booth ${rejectTarget?.booth?.boothNumber || "-"}`}
                size="sm"
                busy={rejecting}
                footer={
                    <Button
                        variant="danger"
                        loading={rejecting}
                        disabled={rejecting || !rejectionReason.trim()}
                        onClick={confirmReject}
                    >
                        Reject
                    </Button>
                }
            >
                <Field label="Rejection reason" required>
                    <textarea
                        className="input min-h-28 resize-y"
                        maxLength={500}
                        disabled={rejecting}
                        value={rejectionReason}
                        onChange={(event) => setRejectionReason(event.target.value)}
                        placeholder="Explain why this request was rejected."
                    />
                </Field>
                {!rejectionReason.trim() && (
                    <p className="mt-2 text-xs text-slate-500">Enter a reason to enable rejection.</p>
                )}
            </Modal>
        </>
    );
};


export { default as OrganizerSessionsPanel } from "./sessions/SessionsWorkspace";
