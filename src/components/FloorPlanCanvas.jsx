import { useMemo, useState } from "react";
import { Info, Maximize2, Minus, Plus } from "lucide-react";
import Button from "./Button";
import { BOOTH_STATUS_META } from "./Ui";

/* Floor-plan fills reuse the design tokens so SVGs match the rest of the app. */
const bookedColor = { fill: "#F5EAF4", stroke: "#8064A8", text: "#15132D" };
const colors = {
    Available: { fill: "#E7F6ED", stroke: "#16A34A", text: "#15132D" },
    Reserved: bookedColor,
    Booked: bookedColor,
    Assigned: bookedColor,
    Occupied: bookedColor,
    Blocked: { fill: "#FDEAEA", stroke: "#DC2626", text: "#15132D" },
    Unavailable: { fill: "#FDEAEA", stroke: "#DC2626", text: "#15132D" }
};

const FloorPlanCanvas = ({
    floorPlan,
    halls = [],
    booths = [],
    onBoothClick,
    onBoothOpen,
    className = ""
}) => {
    const [zoom, setZoom] = useState(1);
    const [selected, setSelected] = useState(null);

    const width = floorPlan?.dimensions?.width || 900;
    const height = floorPlan?.dimensions?.height || 600;
    const settings = floorPlan?.canvasSettings || {};
    const zones = floorPlan?.zones || [];

    const positionedBooths = useMemo(() => {
        return booths.map((booth, index) => {
            const layout = booth.layout || {};
            const boothWidth = Number(layout.width) || 86;
            const boothHeight = Number(layout.height) || 66;

            const position =
                booth.position && Number.isFinite(Number(booth.position.x))
                    ? booth.position
                    : {
                          x: 70 + (index % 6) * 130,
                          y: 90 + Math.floor(index / 6) * 110
                      };

            return {
                booth,
                x: Number(position.x) || 0,
                y: Number(position.y) || 0,
                width: boothWidth,
                height: boothHeight,
                color: colors[booth.status] || colors.Available
            };
        });
    }, [booths]);

    return (
        <div className={`overflow-hidden rounded-2xl border border-line bg-white ${className}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                <div>
                    <h3 className="text-sm font-bold text-heading">
                        {floorPlan?.title || "Interactive floor plan"}
                    </h3>
                    <p className="text-xs text-slate-500">
                        {floorPlan?.status === "Published" ? "Published" : "Draft"} · {booths.length} booths
                    </p>
                </div>
                <div className="flex items-center gap-1.5">
                    <Button variant="icon-neutral" size="icon" type="button" onClick={() => setZoom((value) => Math.max(0.6, value - 0.15))} aria-label="Zoom out" icon={Minus} />
                    <span className="w-10 text-center text-xs font-semibold text-slate-600">
                        {Math.round(zoom * 100)}%
                    </span>
                    <Button variant="icon-neutral" size="icon" type="button" onClick={() => setZoom((value) => Math.min(1.8, value + 0.15))} aria-label="Zoom in" icon={Plus} />
                    <Button variant="icon-neutral" size="icon" type="button" onClick={() => setZoom(1)} aria-label="Reset zoom" icon={Maximize2} />
                </div>
            </div>

            <div className="thin-scroll overflow-auto bg-app p-4">
                <div
                    className="mx-auto origin-top transition-transform"
                    style={{ width, transform: `scale(${zoom})`, marginBottom: (zoom - 1) * height }}
                >
                    <svg
                        viewBox={`0 0 ${width} ${height}`}
                        className="w-full rounded-xl border border-line shadow-inner"
                        style={{ backgroundColor: settings.backgroundColor || "#F5EAF4" }}
                        role="img"
                        aria-label="Expo floor plan"
                    >
                        <defs>
                            <pattern
                                id="floor-grid"
                                width={settings.gridSize || 40}
                                height={settings.gridSize || 40}
                                patternUnits="userSpaceOnUse"
                            >
                                <path
                                    d={`M ${settings.gridSize || 40} 0 L 0 0 0 ${settings.gridSize || 40}`}
                                    fill="none"
                                    stroke="#E4DDF0"
                                    strokeWidth="1"
                                />
                            </pattern>
                        </defs>

                        {settings.showGrid !== false && (
                            <rect width={width} height={height} fill="url(#floor-grid)" />
                        )}

                        {floorPlan?.entrance != null && (
                            <g>
                                <rect
                                    x={floorPlan.entrance.x ?? width / 2 - 60}
                                    y={floorPlan.entrance.y ?? height - 40}
                                    width={floorPlan.entrance.width || 120}
                                    height={floorPlan.entrance.height || 34}
                                    rx="8"
                                    fill="#3B3857"
                                />
                                <text
                                    x={(floorPlan.entrance.x ?? width / 2 - 60) + (floorPlan.entrance.width || 120) / 2}
                                    y={(floorPlan.entrance.y ?? height - 40) + 22}
                                    textAnchor="middle"
                                    fill="white"
                                    fontSize="12"
                                    fontWeight="700"
                                >
                                    ENTRANCE
                                </text>
                            </g>
                        )}

                        {zones.map((zone, index) => (
                            <g key={`zone-${index}`}>
                                <rect
                                    x={zone.x || 0}
                                    y={zone.y || 0}
                                    width={zone.width || 120}
                                    height={zone.height || 80}
                                    rx="10"
                                    fill={zone.color || "#F5EAF4"}
                                    fillOpacity="0.6"
                                    stroke="#E4DDF0"
                                    strokeDasharray="5 4"
                                />
                                <text
                                    x={(zone.x || 0) + 10}
                                    y={(zone.y || 0) + 20}
                                    fill="#15132D"
                                    fontSize="11"
                                    fontWeight="700"
                                >
                                    {zone.name}
                                </text>
                            </g>
                        ))}

                        {halls.map((hall) => {
                            const layout = hall.layout || {};
                            const hallWidth = Number(layout.width) || Math.min(width - 80, 620);
                            const hallHeight = Number(layout.height) || Math.min(height - 100, 360);
                            const hallX = Number(layout.x) || 40;
                            const hallY = Number(layout.y) || 50;

                            return (
                                <rect
                                    key={hall._id}
                                    x={hallX}
                                    y={hallY}
                                    width={hallWidth}
                                    height={hallHeight}
                                    rx="14"
                                    fill="none"
                                    stroke="#6B6889"
                                    strokeWidth="2"
                                    strokeDasharray="8 5"
                                />
                            );
                        })}

                        {halls.map((hall) => {
                            const layout = hall.layout || {};
                            return (
                                <text
                                    key={`hall-label-${hall._id}`}
                                    x={Number(layout.x) || 40 + 14}
                                    y={(Number(layout.y) || 50) + 26}
                                    fill="#6B6889"
                                    fontSize="12"
                                    fontWeight="700"
                                >
                                    {hall.hallName} ({hall.hallCode})
                                </text>
                            );
                        })}

                        {positionedBooths.map(({ booth, x, y, width: bw, height: bh, color }) => {
                            const isSelected = selected === booth._id;

                            return (
                                <g
                                    key={booth._id}
                                    className={onBoothClick ? "cursor-pointer" : ""}
                                    onClick={() => {
                                        setSelected(isSelected ? null : booth._id);
                                        onBoothClick?.(booth);
                                        onBoothOpen?.(booth);
                                    }}
                                >
                                    <title>
                                        {`Booth ${booth.boothNumber || ""} — ${
                                            BOOTH_STATUS_META[booth.status]?.label || booth.status || "Available"
                                        }${BOOTH_STATUS_META[booth.status]?.description ? `: ${BOOTH_STATUS_META[booth.status].description}` : ""}`}
                                    </title>
                                    <rect
                                        x={x}
                                        y={y}
                                        width={bw}
                                        height={bh}
                                        rx="8"
                                        fill={color.fill}
                                        stroke={isSelected ? "#8064A8" : color.stroke}
                                        strokeWidth={isSelected ? 3 : 1.5}
                                    />
                                    <text
                                        x={x + bw / 2}
                                        y={y + bh / 2 - 2}
                                        textAnchor="middle"
                                        fill={color.text}
                                        fontSize="12"
                                        fontWeight="800"
                                    >
                                        {booth.boothNumber || "Booth"}
                                    </text>
                                    <text
                                        x={x + bw / 2}
                                        y={y + bh / 2 + 14}
                                        textAnchor="middle"
                                        fill={color.text}
                                        fontSize="9"
                                    >
                                        {BOOTH_STATUS_META[booth.status]?.label || booth.status || "Available"}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
                {Object.entries(colors).map(([label, value]) => (
                    <span key={label} className="flex items-center gap-1.5">
                        <span
                            className="h-3 w-3 rounded"
                            style={{ background: value.fill, border: `1px solid ${value.stroke}` }}
                        />
                        {label}
                    </span>
                ))}
                {!floorPlan && (
                    <span className="ml-auto flex items-center gap-1.5 text-muted">
                        <Info className="h-3.5 w-3.5" /> No published map yet
                    </span>
                )}
            </div>
        </div>
    );
};

export default FloorPlanCanvas;
