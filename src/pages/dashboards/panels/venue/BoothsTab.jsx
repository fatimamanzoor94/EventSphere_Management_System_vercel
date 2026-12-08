import {
    Ban,
    CheckCircle2,
    LayoutGrid,
    Plus,
    Search,
    Table2,
    Trash2,
    X
} from "lucide-react";

import Button from "../../../../components/Button";
import { BOOTH_STATUS_META, ErrorState } from "../../../../components/Ui";
import BoothCard from "./BoothCard";
import BoothsTable from "./BoothsTable";
import {
    BoothListSkeleton,
    SelectAllCheckbox,
    VenueEmpty
} from "./VenuePrimitives";
import VenuePagination from "./VenuePagination";

const STATUS_CHIPS = [
    { value: "", label: "All" },
    { value: "Available", label: "Available" },
    { value: "Booked", label: "Booked" },
    { value: "Blocked", label: "Blocked" }
];

const BoothsTab = ({
    booths = [],
    loading = false,
    error,
    onRetry,
    filters,
    onFilterChange,
    onSort,
    onLimit,
    onPage,
    pagination,
    hallOptions = [],
    showExpo = true,
    counts = {},
    countsLoading = false,
    canAddBooth = true,
    onAddBooth,
    onEdit,
    onBlock,
    onDuplicate,
    onDelete,
    selectedIds,
    onToggleSelected,
    onToggleSelectAll,
    onClearSelection,
    onBulkAction,
    bulkBusy = false,
    viewMode = "table",
    onViewModeChange
}) => {
    const total = Number(pagination?.total) || Number(counts?.total) || 0;
    const activeFilters = Boolean(
        filters.search || filters.hallId || filters.status
    );
    const pageIds = booths.map((booth) => booth._id);
    const allSelected =
        pageIds.length > 0 && pageIds.every((id) => selectedIds?.has(id));
    const someSelected = pageIds.some((id) => selectedIds?.has(id));
    const selectedCount = selectedIds?.size || 0;

    const clearFilters = () =>
        onFilterChange?.({ search: "", hallId: "", status: "", page: 1 });

    const toggleSelectAll = () => onToggleSelectAll?.(pageIds);

    const chipCount = (value) => {
        if (countsLoading) return "…";
        if (!value) return counts?.total ?? total;
        return counts?.[value.toLowerCase()] ?? 0;
    };

    const renderCards = (items) =>
        items.map((booth) => (
            <BoothCard
                key={booth._id}
                booth={booth}
                selected={selectedIds?.has(booth._id)}
                onToggleSelected={onToggleSelected}
                showExpo={showExpo}
                onEdit={() => onEdit?.(booth)}
                onBlock={() => onBlock?.(booth)}
                onDuplicate={() => onDuplicate?.(booth)}
                onDelete={() => onDelete?.(booth)}
            />
        ));

    const selectAllBar = (
        <div className="card flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-muted">
                <SelectAllCheckbox
                    checked={allSelected}
                    indeterminate={someSelected && !allSelected}
                    onChange={toggleSelectAll}
                    label="Select all booths on this page"
                />
                Select all on page
            </label>
            <span className="text-xs tabular-nums text-muted">
                {booths.length} shown
            </span>
        </div>
    );

    return (
        <div aria-busy={loading}>
            <div className="card mb-4 p-3 sm:p-4">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
                    <div className="relative min-w-0 flex-1 xl:max-w-xs">
                        <Search
                            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                            strokeWidth={1.75}
                            aria-hidden="true"
                        />
                        <input
                            className="input pl-10"
                            placeholder="Number, name, hall or description"
                            value={filters.search}
                            onChange={(event) =>
                                onFilterChange?.({ search: event.target.value })
                            }
                            aria-label="Search booths"
                        />
                    </div>

                    <select
                        className="input sm:max-w-[210px]"
                        value={filters.hallId}
                        onChange={(event) =>
                            onFilterChange?.({ hallId: event.target.value })
                        }
                        aria-label="Filter booths by hall"
                    >
                        <option value="">All halls</option>
                        {hallOptions.map((hall) => (
                            <option key={hall._id} value={hall._id}>
                                {hall.hallName} ({hall.hallCode})
                            </option>
                        ))}
                    </select>

                    <div
                        className="thin-scroll -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5"
                        role="group"
                        aria-label="Filter booths by status"
                    >
                        {STATUS_CHIPS.map((chip) => {
                            const active = filters.status === chip.value;
                            const meta = chip.value
                                ? BOOTH_STATUS_META[chip.value]
                                : null;
                            return (
                                <button
                                    key={chip.value || "all"}
                                    type="button"
                                    aria-pressed={active}
                                    title={
                                        meta?.description ||
                                        "Show booths in every state"
                                    }
                                    onClick={() =>
                                        onFilterChange?.({ status: chip.value })
                                    }
                                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                        active
                                            ? "border-transparent bg-grad-primary text-white shadow-pill"
                                            : "border-line bg-white text-muted hover:border-violet/40 hover:bg-ice hover:text-royal"
                                    }`}
                                >
                                    {chip.label}
                                    <span
                                        className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                                            active
                                                ? "bg-white/20 text-white"
                                                : "bg-bg-soft text-muted"
                                        }`}
                                    >
                                        {chipCount(chip.value)}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 xl:ml-auto">
                        {activeFilters && (
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="text-xs font-semibold text-royal hover:underline"
                            >
                                Clear filters
                            </button>
                        )}

                        <div
                            className="inline-flex items-center gap-0.5 rounded-full border border-line bg-white p-0.5"
                            role="group"
                            aria-label="Booth view"
                        >
                            <button
                                type="button"
                                aria-pressed={viewMode === "table"}
                                aria-label="Table view"
                                title="Table view"
                                onClick={() => onViewModeChange?.("table")}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                                    viewMode === "table"
                                        ? "bg-lavender text-royal"
                                        : "text-muted hover:bg-ice hover:text-royal"
                                }`}
                            >
                                <Table2
                                    className="h-4 w-4"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                />
                            </button>
                            <button
                                type="button"
                                aria-pressed={viewMode === "grid"}
                                aria-label="Grid view"
                                title="Grid view"
                                onClick={() => onViewModeChange?.("grid")}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                                    viewMode === "grid"
                                        ? "bg-lavender text-royal"
                                        : "text-muted hover:bg-ice hover:text-royal"
                                }`}
                            >
                                <LayoutGrid
                                    className="h-4 w-4"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <p className="sr-only" aria-live="polite">
                {loading
                    ? "Loading booths"
                    : `${total} ${total === 1 ? "booth" : "booths"} found`}
            </p>

            {loading && !booths.length ? (
                <BoothListSkeleton />
            ) : error ? (
                <div className="card">
                    <ErrorState message={error.message} onRetry={onRetry} />
                </div>
            ) : booths.length === 0 ? (
                total > 0 || activeFilters ? (
                    <VenueEmpty
                        icon={Search}
                        title="No booths match your filters"
                        description="Try a different search, hall or status."
                        action={
                            <Button
                                variant="secondary"
                                icon={X}
                                onClick={clearFilters}
                            >
                                Clear filters
                            </Button>
                        }
                    />
                ) : (
                    <VenueEmpty
                        icon={Plus}
                        title="No booths yet"
                        description="Add a booth to one of your halls to see it here."
                        action={
                            <Button
                                variant="primary"
                                icon={Plus}
                                onClick={onAddBooth}
                                disabled={!canAddBooth}
                                title={
                                    canAddBooth
                                        ? "Add a booth"
                                        : "Create a hall first, then add a booth"
                                }
                            >
                                Add booth
                            </Button>
                        }
                    />
                )
            ) : viewMode === "table" ? (
                <>
                    <div className="hidden md:block">
                        <BoothsTable
                            booths={booths}
                            showExpo={showExpo}
                            filters={filters}
                            onSort={onSort}
                            selectedIds={selectedIds}
                            onToggleSelected={onToggleSelected}
                            allSelected={allSelected}
                            someSelected={someSelected}
                            onToggleSelectAll={toggleSelectAll}
                            onEdit={onEdit}
                            onBlock={onBlock}
                            onDuplicate={onDuplicate}
                            onDelete={onDelete}
                            footer={
                                <VenuePagination
                                    pagination={pagination}
                                    limit={filters.limit}
                                    onLimit={onLimit}
                                    onPage={onPage}
                                    itemLabel="booths"
                                />
                            }
                        />
                    </div>

                    <div className="space-y-3 md:hidden">
                        {selectAllBar}
                        {renderCards(booths)}
                        <div className="card overflow-hidden">
                            <VenuePagination
                                pagination={pagination}
                                limit={filters.limit}
                                onLimit={onLimit}
                                onPage={onPage}
                                itemLabel="booths"
                            />
                        </div>
                    </div>
                </>
            ) : (
                <div className="space-y-3">
                    {selectAllBar}
                    <div
                        className="grid gap-3"
                        style={{
                            gridTemplateColumns:
                                "repeat(auto-fill, minmax(180px, 1fr))"
                        }}
                    >
                        {renderCards(booths)}
                    </div>
                    <div className="card overflow-hidden">
                        <VenuePagination
                            pagination={pagination}
                            limit={filters.limit}
                            onLimit={onLimit}
                            onPage={onPage}
                            itemLabel="booths"
                        />
                    </div>
                </div>
            )}

            {selectedCount > 0 && (
                <div className="sticky bottom-4 z-20 mt-4 flex flex-wrap items-center gap-2 rounded-full border border-line bg-white px-4 py-3 shadow-lift">
                    <p
                        className="mr-auto flex items-center gap-2 text-xs font-semibold text-heading"
                        role="status"
                        aria-live="polite"
                    >
                        <span className="tabular-nums">
                            {selectedCount} selected
                        </span>
                        {bulkBusy && (
                            <span
                                className="h-3 w-3 animate-spin rounded-full border-2 border-violet border-r-transparent"
                                aria-hidden="true"
                            />
                        )}
                    </p>
                    <Button
                        variant="secondary"
                        size="sm"
                        icon={Ban}
                        disabled={bulkBusy}
                        onClick={() => onBulkAction?.("block")}
                    >
                        Block
                    </Button>
                    <Button
                        variant="secondary"
                        size="sm"
                        icon={CheckCircle2}
                        disabled={bulkBusy}
                        onClick={() => onBulkAction?.("unblock")}
                    >
                        Unblock
                    </Button>
                    <Button
                        variant="danger"
                        size="sm"
                        icon={Trash2}
                        disabled={bulkBusy}
                        onClick={() => onBulkAction?.("delete")}
                    >
                        Delete
                    </Button>
                    <Button
                        variant="subtle"
                        size="sm"
                        icon={X}
                        disabled={bulkBusy}
                        onClick={onClearSelection}
                    >
                        Clear
                    </Button>
                </div>
            )}
        </div>
    );
};

export default BoothsTab;
