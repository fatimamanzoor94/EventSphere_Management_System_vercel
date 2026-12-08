import { useSearchParams } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import OverviewPanel from "./panels/OverviewPanel";
import {
    AdminActivityPanel,
    AdminExposPanel,
    AdminFeedbackPanel,
    AdminReportsPanel,
    AdminUsersPanel
} from "./panels/AdminPanels";
import {
    OrganizerApplicationsPanel,
    OrganizerExposPanel,
    OrganizerFloorPlansPanel,
    OrganizerReservationsPanel,
    OrganizerSessionsPanel,
    OrganizerVenuePanel
} from "./panels/OrganizerPanels";
import {
    ExhibitorApplicationsPanel,
    ExhibitorDirectoryPanel,
    ExhibitorProfilePanel,
    ExhibitorReservationsPanel
} from "./panels/ExhibitorPanels";
import {
    AttendeeBookmarksPanel,
    AttendeeExplorePanel,
    AttendeeFeedbackPanel,
    AttendeeRegistrationsPanel
} from "./panels/AttendeePanels";
import { EmptyState } from "../../components/Ui";

const panels = {
    Admin: {
        overview: { label: "Overview", Component: OverviewPanel },
        users: { label: "Users", Component: AdminUsersPanel },
        expos: { label: "Expos", Component: AdminExposPanel },
        activity: { label: "Activity log", Component: AdminActivityPanel },
        reports: { label: "Reports", Component: AdminReportsPanel },
        feedback: { label: "Feedback", Component: AdminFeedbackPanel }
    },
    Organizer: {
        overview: { label: "Overview", Component: OverviewPanel },
        expos: { label: "My expos", Component: OrganizerExposPanel },
        venue: { label: "Halls & booths", Component: OrganizerVenuePanel },
        floorplans: { label: "Floor plans", Component: OrganizerFloorPlansPanel },
        applications: { label: "Applications", Component: OrganizerApplicationsPanel },
        reservations: { label: "Reservations", Component: OrganizerReservationsPanel },
        sessions: { label: "Speakers & sessions", Component: OrganizerSessionsPanel }
    },
    Exhibitor: {
        overview: { label: "Overview", Component: OverviewPanel },
        profile: { label: "Company profile", Component: ExhibitorProfilePanel },
        applications: { label: "My applications", Component: ExhibitorApplicationsPanel },
        reservations: { label: "Booth reservations", Component: ExhibitorReservationsPanel },
        directory: { label: "Exhibitor directory", Component: ExhibitorDirectoryPanel }
    },
    Attendee: {
        overview: { label: "Overview", Component: OverviewPanel },
        registrations: { label: "My registrations", Component: AttendeeRegistrationsPanel },
        bookmarks: { label: "Bookmarks", Component: AttendeeBookmarksPanel },
        explore: { label: "Explore expo", Component: AttendeeExplorePanel },
        feedback: { label: "Give feedback", Component: AttendeeFeedbackPanel }
    }
};

const DashboardPage = () => {
    const { role } = useAuth();
    const [params] = useSearchParams();

    const rolePanels = panels[role] || {};
    const tab = params.get("tab") || "overview";
    const active = rolePanels[tab];

    if (!active) {
        return (
            <div className="card">
                <EmptyState
                    title="This section is not available"
                    description="Choose a workspace section from the sidebar to continue."
                />
            </div>
        );
    }

    const { Component } = active;

    return <Component key={`${role}-${tab}`} />;
};

export default DashboardPage;
