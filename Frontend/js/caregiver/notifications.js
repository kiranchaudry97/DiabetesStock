document.addEventListener("DOMContentLoaded", () => {

    // =====================================================
    // 1. CONFIGURATIE
    // =====================================================

    const API_BASE_URL = "http://localhost:8080/api";
    const API_URL = `${API_BASE_URL}/defect-reports`;

    const auth = sessionStorage.getItem("basicAuth");
    const userRole = sessionStorage.getItem("userRole");

    let defectReports = [];
    let selectedReportId = null;


    // =====================================================
    // 2. HTML ELEMENTEN
    // =====================================================

    const elements = {

        caregiverName: document.getElementById("caregiverName"),

        // Algemene statistieken
        newReportsCount: document.getElementById("newReportsCount"),
        inProgressCount: document.getElementById("inProgressCount"),
        thisMonthCount: document.getElementById("thisMonthCount"),

        message: document.getElementById("notificationsMessage"),

        // Tabs
        defectsTabButton: document.getElementById("defectsTabButton"),
        monthlyTabButton: document.getElementById("monthlyTabButton"),
        defectsTab: document.getElementById("defectsTab"),
        monthlyTab: document.getElementById("monthlyTab"),

        // Filters
        search: document.getElementById("reportSearch"),
        statusFilter: document.getElementById("statusFilter"),
        monthFilter: document.getElementById("monthFilter"),

        // Defectmeldingen
        defectTable: document.getElementById("defectReportsTable"),
        reportsEmpty: document.getElementById("reportsEmpty"),

        // Maandelijkse vervangingslijst
        monthlyMonth: document.getElementById("monthlyMonth"),
        monthlyTable: document.getElementById("monthlyReportsTable"),
        monthlyEmpty: document.getElementById("monthlyEmpty"),
        monthlyTotal: document.getElementById("monthlyTotal"),
        monthlyOpen: document.getElementById("monthlyOpen"),
        monthlyCompleted: document.getElementById("monthlyCompleted"),

        // Status modal
        statusModal: document.getElementById("statusModal"),
        newReportStatus: document.getElementById("newReportStatus"),
        saveReportStatus: document.getElementById("saveReportStatus"),
        cancelStatusModal: document.getElementById("cancelStatusModal"),
        closeStatusModal: document.getElementById("closeStatusModal"),

        // Details modal
        detailsModal: document.getElementById("detailsModal"),
        closeDetailsModal: document.getElementById("closeDetailsModal"),
        closeDetailsButton: document.getElementById("closeDetailsButton"),

        detailPatient: document.getElementById("detailPatient"),
        detailSerial: document.getElementById("detailSerial"),
        detailInstallationDate: document.getElementById("detailInstallationDate"),
        detailDefectDate: document.getElementById("detailDefectDate"),
        detailReason: document.getElementById("detailReason"),
        detailRegistrationDate: document.getElementById("detailRegistrationDate"),
        detailComment: document.getElementById("detailComment"),
        detailStatus: document.getElementById("detailStatus")
    };


    // =====================================================
    // 3. AUTHENTICATIE
    // =====================================================

    if (!auth || !auth.startsWith("Basic ")) {

        sessionStorage.clear();
        window.location.href = "../../login.html";
        return;
    }

    if (userRole !== "CAREGIVER") {

        window.location.href = "../../login.html";
        return;
    }

    // basicAuth bevat al "Basic ".
    // Voeg dit dus niet opnieuw toe.

    const requestHeaders = {
        "Authorization": auth,
        "Content-Type": "application/json",
        "Accept": "application/json"
    };


    // =====================================================
    // 4. HEADER GEBRUIKER
    // =====================================================

    if (elements.caregiverName) {

        elements.caregiverName.textContent =
            sessionStorage.getItem("userName") || "Zorgverlener";
    }


    // =====================================================
    // 5. ALGEMENE HELPERS
    // =====================================================

    function escapeHTML(value) {

        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }


    function getValue(object, keys, fallback = "") {

        for (const key of keys) {

            const value = object?.[key];

            if (value !== undefined && value !== null) {
                return value;
            }
        }

        return fallback;
    }


    function setText(element, value) {

        if (element) {
            element.textContent = value ?? "-";
        }
    }


    // =====================================================
    // 6. GEGEVENS OPHALEN UIT MELDING
    // =====================================================

    function getPatientName(report) {

        const patient = report.patient;

        if (typeof patient === "string") {
            return patient;
        }

        if (patient && typeof patient === "object") {

            const name = [
                patient.voornaam || patient.firstName || "",
                patient.achternaam || patient.lastName || ""
            ].join(" ").trim();

            if (name) return name;
        }

        return getValue(report, [
            "patientNaam",
            "patientName",
            "naamPatient",
            "naam"
        ], "-");
    }


    function getSerialNumber(report) {

        return getValue(report, [
            "serienummer",
            "serialNumber",
            "sensorSerienummer",
            "serial"
        ], "-");
    }


    function getInstallationDate(report) {

        return getValue(report, [
            "installatiedatum",
            "installationDate",
            "installDate"
        ], null);
    }


    function getDefectDate(report) {

        return getValue(report, [
            "defectdatum",
            "defectDate",
            "failureDate"
        ], null);
    }


    function getRegistrationDate(report) {

        return getValue(report, [
            "registratiedatum",
            "registrationDate",
            "createdAt",
            "datum"
        ], null);
    }


    function getReason(report) {

        return getValue(report, [
            "reden",
            "reason",
            "defectReason"
        ], "-");
    }


    function getComment(report) {

        return getValue(report, [
            "opmerking",
            "comment",
            "beschrijving",
            "description"
        ], "Geen opmerking toegevoegd.");
    }


    function getReportId(report) {

        return getValue(report, [
            "id",
            "defectReportId",
            "meldingId"
        ], null);
    }


    // =====================================================
    // 7. DATUM HELPERS
    // =====================================================

    function parseDate(value) {

        if (!value) return null;

        // yyyy-MM-dd correct verwerken
        if (typeof value === "string") {

            const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

            if (match) {

                return new Date(
                    Number(match[1]),
                    Number(match[2]) - 1,
                    Number(match[3])
                );
            }
        }

        const date = new Date(value);

        return Number.isNaN(date.getTime()) ? null : date;
    }


    function formatDate(value) {

        const date = parseDate(value);

        if (!date) return "-";

        return new Intl.DateTimeFormat("nl-BE", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        }).format(date);
    }


    function getMonthKey(value) {

        const date = parseDate(value);

        if (!date) return null;

        const year = date.getFullYear();

        const month = String(
            date.getMonth() + 1
        ).padStart(2, "0");

        return `${year}-${month}`;
    }


    function getCurrentMonth() {

        const now = new Date();

        return `${now.getFullYear()}-${String(
            now.getMonth() + 1
        ).padStart(2, "0")}`;
    }


    function formatMonth(monthKey) {

        if (!monthKey) return "-";

        const [year, month] = monthKey.split("-");

        const date = new Date(
            Number(year),
            Number(month) - 1,
            1
        );

        return new Intl.DateTimeFormat("nl-BE", {
            month: "long",
            year: "numeric"
        }).format(date);
    }


    // =====================================================
    // 8. STATUS HELPERS
    // =====================================================

    function normalizeStatus(status) {

        const value = String(status || "")
            .trim()
            .toUpperCase()
            .replace(/[\s-]+/g, "_");

        const aliases = {

            NIEUW: "NIEUW",
            NEW: "NIEUW",

            IN_BEHANDELING: "IN_BEHANDELING",
            PENDING: "IN_BEHANDELING",
            IN_PROGRESS: "IN_BEHANDELING",

            AFGEHANDELD: "AFGEHANDELD",
            COMPLETED: "AFGEHANDELD",
            CLOSED: "AFGEHANDELD",
            DONE: "AFGEHANDELD"
        };

        return aliases[value] || value;
    }


    function formatStatus(status) {

        const statuses = {

            NIEUW: "Nieuw",
            IN_BEHANDELING: "In behandeling",
            AFGEHANDELD: "Afgehandeld"
        };

        const normalized = normalizeStatus(status);

        return statuses[normalized] || status || "Onbekend";
    }


    function getStatusClass(status) {

        const classes = {

            NIEUW: "status-new",
            IN_BEHANDELING: "status-pending",
            AFGEHANDELD: "status-completed"
        };

        return classes[normalizeStatus(status)] || "status-unknown";
    }


    // =====================================================
    // 9. MELDINGEN TONEN
    // =====================================================

    function showMessage(message, type = "success") {

        if (!elements.message) return;

        elements.message.textContent = message;
        elements.message.className = `message ${type}`;
        elements.message.hidden = false;
    }


    function hideMessage() {

        if (!elements.message) return;

        elements.message.hidden = true;
        elements.message.textContent = "";
    }


    // =====================================================
    // 10. API RESPONSE VERWERKEN
    // =====================================================

    async function handleResponse(response) {

        if (response.status === 401) {

            throw new Error(
                "Je sessie is niet geldig. Log opnieuw in."
            );
        }

        if (response.status === 403) {

            throw new Error(
                "Je hebt geen toegang tot deze gegevens."
            );
        }

        if (response.status === 404) {

            throw new Error(
                "Het defectmeldingen-endpoint werd niet gevonden."
            );
        }

        if (!response.ok) {

            throw new Error(
                `Serverfout: ${response.status}`
            );
        }

        if (response.status === 204) {
            return null;
        }

        const contentType =
            response.headers.get("content-type") || "";

        if (contentType.includes("application/json")) {
            return await response.json();
        }

        return null;
    }


    // =====================================================
    // 11. DEFECTMELDINGEN OPHALEN
    // =====================================================

    async function loadDefectReports() {

        hideMessage();

        if (elements.defectTable) {

            elements.defectTable.innerHTML = `
                <tr>
                    <td colspan="6">
                        Meldingen worden geladen...
                    </td>
                </tr>
            `;
        }

        try {

            const response = await fetch(API_URL, {

                method: "GET",
                headers: requestHeaders
            });

            const result = await handleResponse(response);

            if (Array.isArray(result)) {

                defectReports = result;

            } else {

                defectReports =
                    result?.data ||
                    result?.content ||
                    result?.defectReports ||
                    result?.meldingen ||
                    [];
            }

            if (!Array.isArray(defectReports)) {

                throw new Error(
                    "Ongeldige API-response ontvangen."
                );
            }

            console.log(
                "Defectmeldingen geladen:",
                defectReports
            );

            updateStatistics();
            populateMonthFilter();
            renderDefectReports();
            renderMonthlyOverview();

        } catch (error) {

            console.error(
                "Fout bij ophalen defectmeldingen:",
                error
            );

            if (elements.defectTable) {
                elements.defectTable.innerHTML = "";
            }

            if (error.message.includes("sessie")) {

                showMessage(error.message, "error");

                setTimeout(() => {
                    sessionStorage.clear();
                    window.location.href = "../../login.html";
                }, 1500);

                return;
            }

            showMessage(
                error.message ||
                "De defectmeldingen konden niet worden geladen.",
                "error"
            );
        }
    }


    // =====================================================
    // 12. ALGEMENE STATISTIEKEN
    // =====================================================

    function updateStatistics() {

        const newReports = defectReports.filter(report =>

            normalizeStatus(report.status) === "NIEUW"

        ).length;


        const inProgress = defectReports.filter(report =>

            normalizeStatus(report.status) === "IN_BEHANDELING"

        ).length;


        // Deze algemene statistiek blijft gebaseerd op registratiedatum.
        const currentMonth = getCurrentMonth();

        const thisMonth = defectReports.filter(report =>

            getMonthKey(getRegistrationDate(report)) === currentMonth

        ).length;


        setText(elements.newReportsCount, newReports);
        setText(elements.inProgressCount, inProgress);
        setText(elements.thisMonthCount, thisMonth);
    }


    // =====================================================
    // 13. MAAND FILTER VULLEN
    // =====================================================

    function populateMonthFilter() {

        if (!elements.monthFilter) return;

        const previousValue = elements.monthFilter.value;

        const months = [

            ...new Set(

                defectReports
                    .map(report =>
                        getMonthKey(getRegistrationDate(report))
                    )
                    .filter(Boolean)

            )

        ].sort().reverse();


        elements.monthFilter.innerHTML = `
            <option value="ALL">Alle maanden</option>
        `;


        months.forEach(month => {

            const option = document.createElement("option");

            option.value = month;
            option.textContent = formatMonth(month);

            elements.monthFilter.appendChild(option);
        });


        if (
            previousValue === "ALL" ||
            months.includes(previousValue)
        ) {

            elements.monthFilter.value = previousValue;

        } else {

            elements.monthFilter.value = "ALL";
        }
    }


    // =====================================================
    // 14. ZOEKEN EN FILTEREN
    // =====================================================

    function getFilteredReports() {

        const searchTerm =
            elements.search?.value.trim().toLowerCase() || "";

        const selectedStatus =
            elements.statusFilter?.value || "ALL";

        const selectedMonth =
            elements.monthFilter?.value || "ALL";


        return defectReports.filter(report => {

            const patientName =
                String(getPatientName(report)).toLowerCase();

            const serialNumber =
                String(getSerialNumber(report)).toLowerCase();


            const matchesSearch =

                patientName.includes(searchTerm) ||
                serialNumber.includes(searchTerm);


            const matchesStatus =

                selectedStatus === "ALL" ||
                normalizeStatus(report.status) ===
                normalizeStatus(selectedStatus);


            const matchesMonth =

                selectedMonth === "ALL" ||
                getMonthKey(getRegistrationDate(report)) ===
                selectedMonth;


            return matchesSearch &&
                matchesStatus &&
                matchesMonth;
        });
    }


    // =====================================================
    // 15. DEFECTMELDINGEN WEERGEVEN
    // =====================================================

    function renderDefectReports() {

        const tbody = elements.defectTable;

        if (!tbody) return;

        tbody.innerHTML = "";

        const filteredReports = getFilteredReports();


        if (filteredReports.length === 0) {

            if (elements.reportsEmpty) {
                elements.reportsEmpty.hidden = false;
            }

            return;
        }


        if (elements.reportsEmpty) {
            elements.reportsEmpty.hidden = true;
        }


        filteredReports.forEach(report => {

            const reportId = getReportId(report);

            const row = document.createElement("tr");

            row.innerHTML = `

                <td>
                    ${escapeHTML(getPatientName(report))}
                </td>

                <td>
                    ${escapeHTML(getSerialNumber(report))}
                </td>

                <td>
                    ${formatDate(getInstallationDate(report))}
                </td>

                <td>
                    ${formatDate(getDefectDate(report))}
                </td>

                <td>
                    <span class="status-badge ${getStatusClass(report.status)}">
                        ${escapeHTML(formatStatus(report.status))}
                    </span>
                </td>

                <td>

                    <div class="table-actions">

                        <button
                            type="button"
                            class="btn-view-report"
                            title="Details bekijken"
                            aria-label="Details bekijken">

                            <i class="fa-solid fa-eye"></i>

                        </button>

                        <button
                            type="button"
                            class="btn-edit-report"
                            title="Status aanpassen"
                            aria-label="Status aanpassen">

                            <i class="fa-solid fa-pen"></i>

                        </button>

                    </div>

                </td>
            `;


            const viewButton =
                row.querySelector(".btn-view-report");

            const editButton =
                row.querySelector(".btn-edit-report");


            viewButton.addEventListener("click", () => {

                openDetailsModal(reportId);

            });


            editButton.addEventListener("click", () => {

                openStatusModal(reportId);

            });


            tbody.appendChild(row);
        });
    }


    // =====================================================
    // 16. DETAILS MODAL OPENEN
    // =====================================================

    function openDetailsModal(reportId) {

        const report = defectReports.find(item =>

            String(getReportId(item)) === String(reportId)

        );

        if (!report || !elements.detailsModal) return;


        setText(
            elements.detailPatient,
            getPatientName(report)
        );

        setText(
            elements.detailSerial,
            getSerialNumber(report)
        );

        setText(
            elements.detailInstallationDate,
            formatDate(getInstallationDate(report))
        );

        setText(
            elements.detailDefectDate,
            formatDate(getDefectDate(report))
        );

        setText(
            elements.detailReason,
            getReason(report)
        );

        setText(
            elements.detailRegistrationDate,
            formatDate(getRegistrationDate(report))
        );

        setText(
            elements.detailComment,
            getComment(report)
        );

        setText(
            elements.detailStatus,
            formatStatus(report.status)
        );


        if (elements.detailStatus) {

            elements.detailStatus.className =
                `status-badge ${getStatusClass(report.status)}`;
        }


        elements.detailsModal.hidden = false;
    }


    // =====================================================
    // 17. DETAILS MODAL SLUITEN
    // =====================================================

    function closeDetailsModal() {

        if (elements.detailsModal) {
            elements.detailsModal.hidden = true;
        }
    }


    elements.closeDetailsModal?.addEventListener(
        "click",
        closeDetailsModal
    );


    elements.closeDetailsButton?.addEventListener(
        "click",
        closeDetailsModal
    );


    elements.detailsModal?.addEventListener("click", event => {

        if (event.target === elements.detailsModal) {
            closeDetailsModal();
        }

    });


    // =====================================================
    // 18. STATUS MODAL OPENEN
    // =====================================================

    function openStatusModal(reportId) {

        const report = defectReports.find(item =>

            String(getReportId(item)) === String(reportId)

        );

        if (!report || !elements.statusModal) return;

        selectedReportId = getReportId(report);

        if (elements.newReportStatus) {

            elements.newReportStatus.value =
                normalizeStatus(report.status);
        }

        elements.statusModal.hidden = false;
    }


    // =====================================================
    // 19. STATUS MODAL SLUITEN
    // =====================================================

    function closeStatusModal() {

        if (elements.statusModal) {
            elements.statusModal.hidden = true;
        }

        selectedReportId = null;
    }


    elements.closeStatusModal?.addEventListener(
        "click",
        closeStatusModal
    );


    elements.cancelStatusModal?.addEventListener(
        "click",
        closeStatusModal
    );


    elements.statusModal?.addEventListener("click", event => {

        if (event.target === elements.statusModal) {
            closeStatusModal();
        }

    });


    // =====================================================
    // 20. STATUS WIJZIGEN
    // =====================================================

    async function updateReportStatus() {

        if (
            selectedReportId === null ||
            !elements.newReportStatus ||
            !elements.saveReportStatus
        ) {
            return;
        }


        const newStatus = elements.newReportStatus.value;

        const button = elements.saveReportStatus;

        const originalContent = button.innerHTML;

        button.disabled = true;
        button.textContent = "Opslaan...";


        try {

            const response = await fetch(

                `${API_URL}/${encodeURIComponent(selectedReportId)}/status`,

                {
                    method: "PUT",

                    headers: requestHeaders,

                    body: JSON.stringify({
                        status: newStatus
                    })
                }

            );


            await handleResponse(response);


            closeStatusModal();

            await loadDefectReports();

            showMessage(
                "De status van de defectmelding is bijgewerkt.",
                "success"
            );


        } catch (error) {

            console.error(
                "Fout bij wijzigen status:",
                error
            );

            showMessage(
                error.message ||
                "De status kon niet worden gewijzigd.",
                "error"
            );


        } finally {

            button.disabled = false;
            button.innerHTML = originalContent;
        }
    }


    elements.saveReportStatus?.addEventListener(
        "click",
        updateReportStatus
    );


    // =====================================================
    // 21. MAANDELIJKSE VERVANGINGSLIJST
    // =====================================================

    // BELANGRIJK:
    // De maandelijkse lijst gebruikt de DEFECTDATUM.
    // Niet de registratiedatum.
    //
    // Alle meldingen blijven zichtbaar:
    // - Nieuw
    // - In behandeling
    // - Afgehandeld

    function getMonthlyReports(selectedMonth) {

        return defectReports.filter(report =>

            getMonthKey(getDefectDate(report)) === selectedMonth

        );
    }


    function renderMonthlyOverview() {

        const selectedMonth =
            elements.monthlyMonth?.value || getCurrentMonth();


        const monthlyReports = getMonthlyReports(selectedMonth);


        const total = monthlyReports.length;


        // Nieuw + In behandeling = nog niet afgehandeld.
        const open = monthlyReports.filter(report => {

            const status = normalizeStatus(report.status);

            return status === "NIEUW" ||
                status === "IN_BEHANDELING";

        }).length;


        const completed = monthlyReports.filter(report =>

            normalizeStatus(report.status) === "AFGEHANDELD"

        ).length;


        setText(elements.monthlyTotal, total);
        setText(elements.monthlyOpen, open);
        setText(elements.monthlyCompleted, completed);


        renderMonthlyTable(monthlyReports);
    }


    // =====================================================
    // 22. MAANDELIJKSE TABEL
    // =====================================================

    function renderMonthlyTable(reports) {

        const tbody = elements.monthlyTable;

        if (!tbody) return;

        tbody.innerHTML = "";


        if (reports.length === 0) {

            if (elements.monthlyEmpty) {
                elements.monthlyEmpty.hidden = false;
            }

            tbody.innerHTML = `
                <tr>
                    <td colspan="5">
                        Geen meldingen geregistreerd.
                    </td>
                </tr>
            `;

            return;
        }


        if (elements.monthlyEmpty) {
            elements.monthlyEmpty.hidden = true;
        }


        reports.forEach(report => {

            const row = document.createElement("tr");

            row.innerHTML = `

                <td>
                    ${escapeHTML(getPatientName(report))}
                </td>

                <td>
                    ${escapeHTML(getSerialNumber(report))}
                </td>

                <td>
                    ${formatDate(getDefectDate(report))}
                </td>

                <td>
                    ${escapeHTML(getReason(report))}
                </td>

                <td>

                    <span class="status-badge ${getStatusClass(report.status)}">
                        ${escapeHTML(formatStatus(report.status))}
                    </span>

                </td>
            `;

            tbody.appendChild(row);
        });
    }


    // =====================================================
    // 23. TABS WISSELEN
    // =====================================================

    function switchTab(tab) {

        const isDefects = tab === "defects";


        if (elements.defectsTab) {
            elements.defectsTab.hidden = !isDefects;
        }

        if (elements.monthlyTab) {
            elements.monthlyTab.hidden = isDefects;
        }


        elements.defectsTabButton?.classList.toggle(
            "active",
            isDefects
        );

        elements.monthlyTabButton?.classList.toggle(
            "active",
            !isDefects
        );


        elements.defectsTabButton?.setAttribute(
            "aria-selected",
            String(isDefects)
        );

        elements.monthlyTabButton?.setAttribute(
            "aria-selected",
            String(!isDefects)
        );


        if (!isDefects) {
            renderMonthlyOverview();
        }
    }


    elements.defectsTabButton?.addEventListener(
        "click",
        () => switchTab("defects")
    );


    elements.monthlyTabButton?.addEventListener(
        "click",
        () => switchTab("monthly")
    );


    // =====================================================
    // 24. FILTER EVENTS
    // =====================================================

    elements.search?.addEventListener(
        "input",
        renderDefectReports
    );


    elements.statusFilter?.addEventListener(
        "change",
        renderDefectReports
    );


    elements.monthFilter?.addEventListener(
        "change",
        renderDefectReports
    );


    elements.monthlyMonth?.addEventListener(
        "change",
        renderMonthlyOverview
    );


    // =====================================================
    // 25. ESCAPE OM MODALS TE SLUITEN
    // =====================================================

    document.addEventListener("keydown", event => {

        if (event.key !== "Escape") return;


        if (
            elements.statusModal &&
            !elements.statusModal.hidden
        ) {
            closeStatusModal();
        }


        if (
            elements.detailsModal &&
            !elements.detailsModal.hidden
        ) {
            closeDetailsModal();
        }

    });


    // =====================================================
    // 26. UITLOGGEN
    // =====================================================

    document.getElementById("logoutButton")?.addEventListener(
        "click",
        () => {
            sessionStorage.clear();
        }
    );


    // =====================================================
    // 27. INITIALISATIE
    // =====================================================

    if (elements.caregiverName) {

        elements.caregiverName.textContent =
            sessionStorage.getItem("userName") || "Zorgverlener";
    }


    // Huidige maand instellen
    if (elements.monthlyMonth) {

        elements.monthlyMonth.value = getCurrentMonth();
    }


    // Standaard tab openen
    switchTab("defects");


    // Defectmeldingen ophalen
    loadDefectReports();


    // =====================================================
    // 28. PDF GENEREREN
    // =====================================================

    function exportMonthlyPDF() {

        const selectedMonth = elements.monthlyMonth?.value;

        if (!selectedMonth) {

            showMessage(
                "Selecteer eerst een maand.",
                "error"
            );

            return;
        }


        // Dezelfde defectdatum-filter gebruiken als de maandelijkse lijst.
        const monthlyReports = getMonthlyReports(selectedMonth);


        if (monthlyReports.length === 0) {

            showMessage(
                "Er zijn geen defectmeldingen voor deze maand.",
                "error"
            );

            return;
        }


        if (!window.jspdf || !window.jspdf.jsPDF) {

            showMessage(
                "De PDF-bibliotheek is niet geladen.",
                "error"
            );

            return;
        }


        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        const monthName = formatMonth(selectedMonth);

        const total = monthlyReports.length;


        const open = monthlyReports.filter(report => {

            const status = normalizeStatus(report.status);

            return status === "NIEUW" ||
                status === "IN_BEHANDELING";

        }).length;


        const completed = monthlyReports.filter(report =>

            normalizeStatus(report.status) === "AFGEHANDELD"

        ).length;


        // Titel
        doc.setFontSize(20);
        doc.text("DiabetesStock", 14, 18);

        doc.setFontSize(15);
        doc.text("Maandelijkse defectmeldingenlijst", 14, 29);

        doc.setFontSize(11);
        doc.text(`Maand: ${monthName}`, 14, 39);


        // Statistieken
        doc.setFontSize(10);

        doc.text(`Totaal: ${total}`, 14, 50);

        doc.text(
            `Nog niet afgehandeld: ${open}`,
            75,
            50
        );

        doc.text(
            `Afgehandeld: ${completed}`,
            145,
            50
        );


        // Tabelgegevens
        const tableData = monthlyReports.map(report => [

            getPatientName(report),
            getSerialNumber(report),
            formatDate(getInstallationDate(report)),
            formatDate(getDefectDate(report)),
            getReason(report),
            formatStatus(report.status)

        ]);


        // PDF-tabel
        if (typeof doc.autoTable !== "function") {

            showMessage(
                "De PDF-tabelbibliotheek is niet correct geladen.",
                "error"
            );

            return;
        }


        doc.autoTable({

            startY: 60,

            head: [[
                "Patient",
                "Serienummer",
                "Installatie",
                "Defectdatum",
                "Reden",
                "Status"
            ]],

            body: tableData,

            theme: "grid",

            styles: {
                fontSize: 8,
                cellPadding: 3,
                overflow: "linebreak"
            },

            headStyles: {
                fillColor: [35, 70, 111],
                textColor: [255, 255, 255]
            },

            alternateRowStyles: {
                fillColor: [245, 248, 252]
            },

            margin: {
                left: 14,
                right: 14
            }
        });


        // Onderaan PDF
        const finalY = doc.lastAutoTable.finalY + 12;

        doc.setFontSize(9);

        doc.text(
            "Dit overzicht bevat geregistreerde defectmeldingen.",
            14,
            finalY
        );

        doc.text(
            "Een defectmelding betekent niet automatisch dat een sensor vervangen is.",
            14,
            finalY + 6
        );


        // PDF downloaden
        doc.save(
            `DiabetesStock-Defectmeldingen-${selectedMonth}.pdf`
        );

        showMessage(
            "De PDF werd succesvol gegenereerd.",
            "success"
        );
    }


    // =====================================================
    // 29. AFDRUKKEN
    // =====================================================

    function printMonthlyList() {

        const selectedMonth = elements.monthlyMonth?.value;

        if (!selectedMonth) {

            showMessage(
                "Selecteer eerst een maand.",
                "error"
            );

            return;
        }


        // Dezelfde defectdatum-filter gebruiken.
        const monthlyReports = getMonthlyReports(selectedMonth);


        if (monthlyReports.length === 0) {

            showMessage(
                "Er zijn geen defectmeldingen om af te drukken.",
                "error"
            );

            return;
        }


        switchTab("monthly");

        window.print();
    }


    // =====================================================
    // 30. KNOPPEN KOPPELEN
    // =====================================================

    document.getElementById("exportMonthlyPdf")
        ?.addEventListener("click", exportMonthlyPDF);


    document.getElementById("printMonthlyList")
        ?.addEventListener("click", printMonthlyList);


});