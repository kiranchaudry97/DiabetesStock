const API_BASE_URL = "http://localhost:8080/api";

let defectReports = [];
let selectedReportId = null;
let selectedPickupDate = null;

document.addEventListener("DOMContentLoaded", () => {
    if (!checkAuthentication()) return;

    initializeUserInfo();
    initializeTabs();
    initializePickupModal();
    initializeLogout();

    loadAppointments();
    loadDefectReports();
});

/* =========================================
   1. AUTHENTICATIE
========================================= */

function checkAuthentication() {
    const userId = sessionStorage.getItem("userId");
    const basicAuth = sessionStorage.getItem("basicAuth");

    if (!userId || !basicAuth) {
        window.location.href = "../../login.html";
        return false;
    }

    return true;
}

function getUserId() {
    return sessionStorage.getItem("userId");
}

function getAuthHeaders() {
    return {
        Authorization: sessionStorage.getItem("basicAuth"),
        "Content-Type": "application/json",
        Accept: "application/json"
    };
}

/* =========================================
   2. GEBRUIKERSGEGEVENS
========================================= */

function initializeUserInfo() {
    const userName = sessionStorage.getItem("userName") || "Patiënt";

    const nameElement = document.getElementById("userName");
    const avatarElement = document.getElementById("userAvatar");

    if (nameElement) {
        nameElement.textContent = userName;
    }

    if (avatarElement) {
        avatarElement.textContent = userName.charAt(0).toUpperCase();
    }
}

/* =========================================
   3. TABS
========================================= */

function initializeTabs() {
    const appointmentsTab = document.getElementById("appointmentsTab");
    const reportsTab = document.getElementById("reportsTab");

    if (!appointmentsTab || !reportsTab) return;

    appointmentsTab.addEventListener("click", () => {
        showTab("appointments");
    });

    reportsTab.addEventListener("click", () => {
        showTab("reports");
    });

    showTab("appointments");
}

function showTab(selectedTab) {
    const appointmentsTab = document.getElementById("appointmentsTab");
    const reportsTab = document.getElementById("reportsTab");

    const appointmentsPanel = document.getElementById("appointmentsPanel");
    const reportsPanel = document.getElementById("reportsPanel");

    const showAppointments = selectedTab === "appointments";

    appointmentsTab.classList.toggle("active", showAppointments);
    reportsTab.classList.toggle("active", !showAppointments);

    appointmentsTab.setAttribute("aria-selected", String(showAppointments));
    reportsTab.setAttribute("aria-selected", String(!showAppointments));

    appointmentsPanel.hidden = !showAppointments;
    reportsPanel.hidden = showAppointments;
}

/* =========================================
   4. API RESPONSE
========================================= */

async function handleResponse(response) {
    if (response.status === 401) {
        throw new Error("Je sessie is verlopen. Log opnieuw in.");
    }

    if (response.status === 403) {
        throw new Error("Je hebt geen toegang tot deze gegevens.");
    }

    if (response.status === 404) {
        throw new Error("De gevraagde gegevens werden niet gevonden.");
    }

    if (!response.ok) {
        let message = `Er ging iets mis (${response.status}).`;

        try {
            const data = await response.json();
            message = data.message || data.error || message;
        } catch (_) {
            // Geen JSON-response beschikbaar.
        }

        throw new Error(message);
    }

    if (response.status === 204) return null;

    const contentType = response.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
        return response.json();
    }

    return null;
}

/* =========================================
   5. GEWONE AFSPRAKEN OPHALEN
========================================= */

async function loadAppointments() {
    const list = document.getElementById("appointmentsList");
    const empty = document.getElementById("emptyAppointments");

    if (!list) return;

    list.innerHTML = "<p>Afspraken worden geladen...</p>";

    try {
        const response = await fetch(
            `${API_BASE_URL}/appointments/user/${getUserId()}`,
            {
                method: "GET",
                headers: getAuthHeaders()
            }
        );

        const appointments = await handleResponse(response);

        displayAppointments(
            Array.isArray(appointments) ? appointments : []
        );

    } catch (error) {
        console.error("Fout bij ophalen afspraken:", error);

        list.innerHTML = `
            <p class="error-message">
                ${escapeHTML(error.message)}
            </p>
        `;

        if (empty) empty.hidden = true;

        handleSessionError(error);
    }
}

/* =========================================
   6. AFSPRAKEN WEERGEVEN
========================================= */

function displayAppointments(appointments) {
    const list = document.getElementById("appointmentsList");
    const empty = document.getElementById("emptyAppointments");

    if (!list) return;

    list.innerHTML = "";

    /*
       Gewone afspraken
    */

    appointments.forEach(appointment => {
        const title =
            appointment.type ||
            appointment.titel ||
            appointment.naam ||
            "Materiaalafspraak";

        const date =
            appointment.datum ||
            appointment.date ||
            appointment.afspraakDatum ||
            "";

        const note =
            appointment.opmerking ||
            appointment.beschrijving ||
            "";

        const status = appointment.status || "GEPLAND";

        const item = document.createElement("article");
        item.className = "appointment-list-item";

        item.innerHTML = `
            <div class="list-item-icon">
                ${getAppointmentIcon()}
            </div>

            <div class="list-item-info">
                <strong>${escapeHTML(title)}</strong>

                <span>
                    Datum: ${escapeHTML(formatDate(date))}
                </span>

                <span>
                    Opmerking: ${escapeHTML(note || "-")}
                </span>
            </div>

            <span class="report-status ${getStatusClass(status)}">
                ${escapeHTML(formatAppointmentStatus(status))}
            </span>
        `;

        list.appendChild(item);
    });

    /*
       Bevestigde sensorophalingen toevoegen.
       Een defectmelding wordt niet automatisch als
       een effectief opgehaalde sensor beschouwd.
    */

    const pickupAppointments = defectReports.filter(report =>
        [
            "AFSPRAAK_BEVESTIGD",
            "OPGEHAALD"
        ].includes(normalizeStatus(report.status))
        && report.gekozenOphaaldatum
    );

    pickupAppointments.forEach(report => {
        const item = document.createElement("article");
        item.className = "appointment-list-item";

        const serial = report.serienummer || "-";

        item.innerHTML = `
            <div class="list-item-icon">
                ${getAppointmentIcon()}
            </div>

            <div class="list-item-info">
                <strong>
                    Ophaalafspraak - vervangende sensor
                </strong>

                <span>
                    Serienummer: ${escapeHTML(serial)}
                </span>

                <span>
                    Datum: ${escapeHTML(formatDate(report.gekozenOphaaldatum))}
                </span>

                <span>
                    Ophaalperiode: 12:00–16:00
                </span>
            </div>

            <span class="report-status ${getStatusClass(report.status)}">
                ${escapeHTML(getReportStatus(report.status))}
            </span>
        `;

        list.appendChild(item);
    });

    const hasAppointments = list.children.length > 0;

    if (empty) {
        empty.hidden = hasAppointments;
    }
}

/* =========================================
   7. DEFECTMELDINGEN OPHALEN
========================================= */

async function loadDefectReports() {
    const list = document.getElementById("defectReportsList");
    const empty = document.getElementById("emptyReports");

    if (!list) return;

    list.innerHTML = "<p>Defectmeldingen worden geladen...</p>";

    try {
        const response = await fetch(
            `${API_BASE_URL}/defect-reports/patient/${getUserId()}`,
            {
                method: "GET",
                headers: getAuthHeaders()
            }
        );

        const reports = await handleResponse(response);

        defectReports = Array.isArray(reports) ? reports : [];

        displayDefectReports(defectReports);

        /*
           Vernieuw ook het afsprakenoverzicht,
           zodat bevestigde ophalingen zichtbaar zijn.
        */
        loadAppointments();

    } catch (error) {
        console.error("Fout bij ophalen defectmeldingen:", error);

        list.innerHTML = `
            <p class="error-message">
                ${escapeHTML(error.message)}
            </p>
        `;

        if (empty) empty.hidden = true;

        handleSessionError(error);
    }
}

/* =========================================
   8. DEFECTMELDINGEN WEERGEVEN
========================================= */

function displayDefectReports(reports) {
    const list = document.getElementById("defectReportsList");
    const empty = document.getElementById("emptyReports");

    if (!list) return;

    list.innerHTML = "";

    if (!Array.isArray(reports) || reports.length === 0) {
        if (empty) empty.hidden = false;
        return;
    }

    if (empty) empty.hidden = true;

    reports.forEach(report => {
        const item = document.createElement("article");
        item.className = "appointment-list-item";

        const status = normalizeStatus(report.status);
        const statusLabel = getReportStatus(status);
        const statusClass = getStatusClass(status);

        const materialName = report.materialNaam || "Defecte sensor";
        const serial = report.serienummer || "-";

        const installDate = report.installatiedatum;
        const defectDate = report.defectdatum;

        const availableDates = Array.isArray(report.beschikbareOphaaldata)
            ? report.beschikbareOphaaldata
            : [];

        const canChooseDate =
            status === "WACHT_OP_PATIENT" &&
            availableDates.length > 0;

        const chosenDate = report.gekozenOphaaldatum;

        let actionHTML = "";

        if (canChooseDate) {
            actionHTML = `
                <div class="report-actions">
                    <button
                        type="button"
                        class="pickup-choice-button"
                        data-pickup-report="${escapeHTML(report.id)}">
                        Kies ophaaldatum
                    </button>
                </div>
            `;
        }

        let pickupSummary = "";

        if (chosenDate) {
            pickupSummary = `
                <div class="pickup-summary">
                    <strong>Gekozen ophaaldatum:</strong>
                    ${escapeHTML(formatDate(chosenDate))}
                    <br>
                    <strong>Ophaalperiode:</strong> 12:00–16:00
                </div>
            `;
        } else if (status === "WACHT_OP_PATIENT") {
            pickupSummary = `
                <div class="pickup-summary">
                    Je zorgverlener heeft ophaaldata voorgesteld.
                    Kies hieronder de datum die voor jou past.
                </div>
            `;
        }

        item.innerHTML = `
            <div class="list-item-icon defect-item-icon">
                ${getDefectIcon()}
            </div>

            <div class="list-item-info">
                <strong>
                    ${escapeHTML(materialName)} - ${escapeHTML(serial)}
                </strong>

                <span>
                    Installatiedatum: ${escapeHTML(formatDate(installDate))}
                </span>

                <span>
                    Defectdatum: ${escapeHTML(formatDate(defectDate))}
                </span>

                <span>
                    Reden: ${escapeHTML(report.reden || "-")}
                </span>

                ${report.opmerking ? `
                    <span>
                        Opmerking: ${escapeHTML(report.opmerking)}
                    </span>
                ` : ""}

                ${pickupSummary}
                ${actionHTML}
            </div>

            <span class="report-status ${statusClass}">
                ${escapeHTML(statusLabel)}
            </span>
        `;

        list.appendChild(item);
    });

    /*
       Eventlisteners voor datumkeuze
    */

    list.querySelectorAll("[data-pickup-report]").forEach(button => {
        button.addEventListener("click", () => {
            const reportId = button.dataset.pickupReport;
            openPickupModal(reportId);
        });
    });
}

/* =========================================
   9. OPHAALDATUM MODAL
========================================= */

function initializePickupModal() {
    const modal = document.getElementById("pickupModal");

    const closeButton = document.getElementById("closePickupModal");
    const cancelButton = document.getElementById("cancelPickupChoice");
    const confirmButton = document.getElementById("confirmPickupChoice");

    if (!modal) return;

    closeButton.addEventListener("click", closePickupModal);
    cancelButton.addEventListener("click", closePickupModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closePickupModal();
        }
    });

    confirmButton.addEventListener("click", confirmPickupDate);

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !modal.hidden) {
            closePickupModal();
        }
    });
}

/* =========================================
   10. MODAL OPENEN EN DATUMS OPHALEN
========================================= */

async function openPickupModal(reportId) {
    selectedReportId = reportId;
    selectedPickupDate = null;

    const modal = document.getElementById("pickupModal");
    const optionsContainer = document.getElementById("pickupDateOptions");
    const confirmButton = document.getElementById("confirmPickupChoice");
    const errorElement = document.getElementById("pickupModalError");

    modal.hidden = false;
    optionsContainer.innerHTML = "<p>Beschikbare datums worden geladen...</p>";
    confirmButton.disabled = true;
    errorElement.hidden = true;

    try {
        /*
           Datums opnieuw bij de backend ophalen.
           Zo gebruiken we de actuele voorgestelde opties.
        */

        const response = await fetch(
            `${API_BASE_URL}/defect-reports/${reportId}/pickup-options`,
            {
                method: "GET",
                headers: getAuthHeaders()
            }
        );

        const dates = await handleResponse(response);

        if (!Array.isArray(dates) || dates.length === 0) {
            optionsContainer.innerHTML = `
                <p>Er zijn momenteel geen beschikbare ophaaldata.</p>
            `;
            return;
        }

        renderPickupDateOptions(dates);

    } catch (error) {
        console.error("Fout bij ophalen ophaaldata:", error);

        optionsContainer.innerHTML = `
            <p class="error-message">
                ${escapeHTML(error.message)}
            </p>
        `;

        handleSessionError(error);
    }
}

/* =========================================
   11. DATUMOPTIES WEERGEVEN
========================================= */

function renderPickupDateOptions(dates) {
    const container = document.getElementById("pickupDateOptions");
    const confirmButton = document.getElementById("confirmPickupChoice");

    container.innerHTML = "";

    dates.forEach((date, index) => {
        const label = document.createElement("label");
        label.className = "pickup-date-option";

        label.innerHTML = `
            <input
                type="radio"
                name="pickupDate"
                value="${escapeHTML(date)}"
                ${index === 0 ? "" : ""}>

            <span>
                <strong>${escapeHTML(formatDate(date))}</strong>
                <small>Ophaling tussen 12:00 en 16:00</small>
            </span>
        `;

        const radio = label.querySelector("input");

        radio.addEventListener("change", () => {
            selectedPickupDate = radio.value;

            container.querySelectorAll(".pickup-date-option")
                .forEach(option => option.classList.remove("selected"));

            label.classList.add("selected");

            confirmButton.disabled = false;
        });

        container.appendChild(label);
    });

    confirmButton.disabled = true;
}

/* =========================================
   12. DATUM BEVESTIGEN
========================================= */

async function confirmPickupDate() {
    if (!selectedReportId || !selectedPickupDate) {
        showPickupModalError("Selecteer eerst een ophaaldatum.");
        return;
    }

    const confirmButton = document.getElementById("confirmPickupChoice");
    const originalText = confirmButton.textContent;

    const confirmed = window.confirm(
        `Wil je ${formatDate(selectedPickupDate)} bevestigen als ophaaldatum?`
    );

    if (!confirmed) return;

    confirmButton.disabled = true;
    confirmButton.textContent = "Bezig...";

    try {
        const response = await fetch(
            `${API_BASE_URL}/defect-reports/${selectedReportId}/choose-pickup`,
            {
                method: "PUT",
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    ophaaldatum: selectedPickupDate
                })
            }
        );

        const updatedReport = await handleResponse(response);

        closePickupModal();

        showPageMessage(
            "Je ophaaldatum werd succesvol bevestigd.",
            "success"
        );

        /*
           De backend is leidend.
           We laden de defectmeldingen opnieuw op.
        */

        await loadDefectReports();

    } catch (error) {
        console.error("Fout bij bevestigen ophaaldatum:", error);

        showPickupModalError(error.message);
        handleSessionError(error);

    } finally {
        confirmButton.disabled = false;
        confirmButton.textContent = originalText;
    }
}

/* =========================================
   13. MODAL SLUITEN
========================================= */

function closePickupModal() {
    const modal = document.getElementById("pickupModal");

    if (modal) {
        modal.hidden = true;
    }

    selectedReportId = null;
    selectedPickupDate = null;
}

function showPickupModalError(message) {
    const errorElement = document.getElementById("pickupModalError");

    errorElement.textContent = message;
    errorElement.hidden = false;
}

/* =========================================
   14. STATUS DEFECTMELDINGEN
========================================= */

function normalizeStatus(status) {
    return String(status || "").toUpperCase();
}

function getReportStatus(status) {
    const statuses = {
        NIEUW: "Nieuw",
        IN_BEHANDELING: "In behandeling",
        WACHT_OP_PATIENT: "Wacht op jouw keuze",
        AFSPRAAK_BEVESTIGD: "Afspraak bevestigd",
        OPGEHAALD: "Opgehaald",
        AFGEHANDELD: "Afgehandeld"
    };

    return statuses[normalizeStatus(status)] || status || "Onbekend";
}

/* =========================================
   15. STATUS GEWONE AFSPRAKEN
========================================= */

function formatAppointmentStatus(status) {
    const statuses = {
        GEPLAND: "Gepland",
        BEVESTIGD: "Bevestigd",
        IN_BEHANDELING: "In behandeling",
        AFGEHANDELD: "Afgehandeld",
        GEANNULEERD: "Geannuleerd",
        OPGEHAALD: "Opgehaald"
    };

    return statuses[normalizeStatus(status)] || status || "Onbekend";
}

/* =========================================
   16. STATUS CSS-KLASSEN
========================================= */

function getStatusClass(status) {
    switch (normalizeStatus(status)) {
        case "NIEUW":
            return "pending";

        case "WACHT_OP_PATIENT":
        case "GEPLAND":
            return "waiting";

        case "IN_BEHANDELING":
        case "AFSPRAAK_BEVESTIGD":
        case "BEVESTIGD":
            return "pending";

        case "OPGEHAALD":
        case "AFGEHANDELD":
            return "completed";

        case "GEANNULEERD":
            return "cancelled";

        default:
            return "";
    }
}

/* =========================================
   17. ICONEN
========================================= */

function getAppointmentIcon() {
    return `
        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.8"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">
            <rect x="3" y="5" width="18" height="16" rx="2"/>
            <path d="M16 3v4M8 3v4M3 10h18"/>
            <path d="M8 14h.01M12 14h.01M16 14h.01"/>
        </svg>
    `;
}

function getDefectIcon() {
    return `
        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.8"
             stroke-linecap="round"
             stroke-linejoin="round"
             aria-hidden="true">
            <path d="M12 3 22 20H2L12 3z"/>
            <path d="M12 9v5M12 17h.01"/>
        </svg>
    `;
}

/* =========================================
   18. DATUM FORMATEREN
========================================= */

function formatDate(value) {
    if (!value) return "-";

    const match = String(value).match(
        /^(\d{4})-(\d{2})-(\d{2})$/
    );

    if (match) {
        return `${match[3]}/${match[2]}/${match[1]}`;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return new Intl.DateTimeFormat("nl-BE", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    }).format(date);
}

/* =========================================
   19. HTML VEILIG WEERGEVEN
========================================= */

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/* =========================================
   20. MELDINGEN
========================================= */

function showPageMessage(message, type = "success") {
    const element = document.getElementById("pageMessage");

    if (!element) return;

    element.textContent = message;
    element.className = `page-message ${type}`;
    element.hidden = false;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    window.setTimeout(() => {
        element.hidden = true;
    }, 5000);
}

/* =========================================
   21. SESSIECONTROLE
========================================= */

function handleSessionError(error) {
    if (
        error.message.includes("sessie is verlopen") ||
        error.message.includes("401")
    ) {
        sessionStorage.clear();
        window.location.href = "../../login.html";
    }
}

/* =========================================
   22. UITLOGGEN
========================================= */

function initializeLogout() {
    const logoutLink = document.getElementById("logoutLink");

    if (!logoutLink) return;

    logoutLink.addEventListener("click", () => {
        sessionStorage.clear();
    });
}