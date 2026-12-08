import { useEffect } from "react";

import { http } from "../../../api/client";
import { useAsync } from "../../../hooks/useAsync";
import { useAuth } from "../../../context/AuthContext";
import Loading from "../../../components/Loading";
import { ErrorState, Field, PageHeader } from "../../../components/Ui";

export const ExpoSelect = ({
    value,
    onChange,
    label = "Expo",
    includePlaceholder = true,
    autoSelectFirst = true,
    hideEmptyMessage = false,
    onExposLoaded,
    emptyMessage
}) => {
    const { data, loading, error, run } = useAsync(() => http.get("/expos/my-expos"), []);
    const expos = data?.expos || [];

    useEffect(() => {
        onExposLoaded?.(expos);
        const firstId = expos[0]?._id;
        if (autoSelectFirst && firstId && !value) onChange(firstId);
    }, [data, value, onChange, autoSelectFirst, onExposLoaded]);

    if (loading) return <Loading label="Loading your expos…" />;
    if (error) return <div className="card"><ErrorState message={error.message} onRetry={run} /></div>;

    if (expos.length === 0) {
        if (hideEmptyMessage) return null;
        return (
            <div className="rounded-field border border-warning/40 bg-warning-soft p-4 text-sm text-heading">
                {emptyMessage ?? <>Create an expo first using the <strong>My expos</strong> tab.</>}
            </div>
        );
    }

    return (
        <Field label={label}>
            <select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
                {includePlaceholder && <option value="">Select an expo…</option>}
                {expos.map((expo) => (
                    <option key={expo._id} value={expo._id}>{expo.title}</option>
                ))}
            </select>
        </Field>
    );
};

export const PanelIntro = ({ title, description, action }) => {
    const { role } = useAuth();

    return (
        <PageHeader
            eyebrow={`${role} workspace`}
            title={title}
            subtitle={description}
            actions={action}
        />
    );
};

export const ResponsiveTable = ({ headers, children, minWidth = 700 }) => (
    <div className="thin-scroll overflow-x-auto">
        <table className="w-full text-left" style={{ minWidth }}>
            <thead className="table-head">
                <tr>
                    {headers.map((header) => (
                        <th key={header} className="px-4 py-3.5">{header}</th>
                    ))}
                </tr>
            </thead>
            <tbody className="divide-y divide-line">{children}</tbody>
        </table>
    </div>
);