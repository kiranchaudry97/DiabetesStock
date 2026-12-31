
/* DiabetesStock – gecombineerde afspraken- en meldingenlogica
 * De bestaande modules blijven afzonderlijk afgeschermd om naamconflicten te voorkomen.
 */

/* ==================== AFSPRAKEN ==================== */
document.addEventListener("DOMContentLoaded", () => {
    const API = "http://localhost:8080/api";
    const APPOINTMENTS_URL = `${API}/appointments`;
    const USERS_URL = `${API}/users`;
    const DEFECT_URL = `${API}/defect-reports`;

    const auth = sessionStorage.getItem("basicAuth");
    const role = sessionStorage.getItem("userRole");
    const $ = id => document.getElementById(id);

    const el = {
        caregiverName: $("caregiverName"),
        message: $("appointmentsMessage"),
        logout: $("logoutButton"),

        // Gewone afspraken
        generalTable: $("generalAppointmentsTable"),
        generalEmpty: $("generalAppointmentsEmpty"),
        generalSearch: $("generalSearch"),
        generalFilter: $("generalStatusFilter"),
        generalSort: $("generalSortFilter"),
        totalCount: $("generalTotalCount"),
        plannedCount: $("generalPlannedCount"),
        pickedCount: $("generalPickedCount"),
        cancelledCount: $("generalCancelledCount"),
        generalModal: $("generalAppointmentModal"),
        generalForm: $("generalAppointmentForm"),
        generalModalTitle: $("generalModalTitle"),
        appointmentDetailsModal: $("appointmentDetailsModal"),
        closeAppointmentDetails: $("closeAppointmentDetails"),
        closeAppointmentDetailsButton: $("closeAppointmentDetailsButton"),
        appointmentDetailPatient: $("appointmentDetailPatient"),
        appointmentDetailType: $("appointmentDetailType"),
        appointmentDetailDate: $("appointmentDetailDate"),
        appointmentDetailStatus: $("appointmentDetailStatus"),
        appointmentDetailNote: $("appointmentDetailNote"),
        patient: $("generalPatient"),
        type: $("generalType"),
        date: $("generalDate"),
        status: $("generalStatus"),
        note: $("generalNote"),
        saveGeneral: $("saveGeneralAppointment"),

        // Defectmeldingen
        newCount: $("newCount"),
        waitingCount: $("waitingCount"),
        confirmedCount: $("confirmedCount"),
        completedCount: $("completedCount"),
        defectSearch: $("appointmentSearch"),
        defectFilter: $("appointmentStatusFilter"),
        defectTable: $("appointmentsTable"),
        defectEmpty: $("appointmentsEmpty"),
        workflowModal: $("workflowModal"),
        workflowDescription: $("workflowDescription"),
        modalPatient: $("modalPatient"),
        modalSerial: $("modalSerial"),
        modalDefectDate: $("modalDefectDate"),
        modalStatus: $("modalStatus"),
        offerSection: $("offerDatesSection"),
        detailsSection: $("pickupDetailsSection"),
        date1: $("pickupDate1"),
        date2: $("pickupDate2"),
        date3: $("pickupDate3"),
        availableDates: $("modalAvailableDates"),
        chosenDate: $("modalChosenDate"),
        pickupPeriod: $("modalPickupPeriod"),
        pickedUpAt: $("modalPickedUpAt"),
        offerButton: $("offerPickupDates"),
        pickupButton: $("markPickedUp"),
        completeButton: $("completeReport")
    };

    let patients = [];
    let generalAppointments = [];
    let reports = [];
    let editingAppointmentId = null;
    let selectedReportId = null;

    // Controleer login en rol
    if (!auth || !auth.startsWith("Basic ") || role !== "CAREGIVER") {
        sessionStorage.clear();
        window.location.href = "../../login.html";
        return;
    }

    const headers = {
        Authorization: auth,
        "Content-Type": "application/json",
        Accept: "application/json"
    };

    if (el.caregiverName) {
        el.caregiverName.textContent =
            sessionStorage.getItem("userName") || "Zorgverlener";
    }

    // -------------------------
    // Algemene helpers
    // -------------------------

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function unwrapList(data) {
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.data)) return data.data;
        if (Array.isArray(data?.content)) return data.content;
        if (Array.isArray(data?.patients)) return data.patients;
        return [];
    }

    async function readResponse(response) {
        if (response.status === 401) {
            throw new Error("Je sessie is verlopen. Log opnieuw in.");
        }

        if (response.status === 403) {
            throw new Error("Je hebt geen toegang tot deze gegevens.");
        }

        if (!response.ok) {
            let message = `Serverfout (${response.status}).`;

            try {
                const data = await response.json();
                message = data.message || data.error || message;
            } catch (_) {}

            throw new Error(message);
        }

        if (response.status === 204) return null;

        const contentType = response.headers.get("content-type") || "";

        return contentType.includes("application/json")
            ? response.json()
            : null;
    }

    async function api(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                ...headers,
                ...(options.headers || {})
            }
        });

        return readResponse(response);
    }

    function showMessage(message, type = "success") {
        if (!el.message) return;

        el.message.textContent = message;
        el.message.className = `message ${type}`;
        el.message.hidden = false;

        window.clearTimeout(showMessage.timer);

        showMessage.timer = window.setTimeout(() => {
            el.message.hidden = true;
        }, 6000);
    }

    function getPatientId(patient) {
        return patient.id ?? patient.userId ?? patient.patientId;
    }

    function getPatientName(patient) {
        return patient.naam ||
            patient.name ||
            [patient.voornaam, patient.familienaam]
                .filter(Boolean)
                .join(" ") ||
            `Patiënt ${getPatientId(patient)}`;
    }

    function patientNameById(id) {
        const patient = patients.find(
            p => String(getPatientId(p)) === String(id)
        );

        return patient
            ? getPatientName(patient)
            : `Patiënt ${id ?? "-"}`;
    }

    function formatDate(value) {
        if (!value) return "-";

        const raw = String(value);
        const datePart = raw.includes("T")
            ? raw.split("T")[0]
            : raw;

        const parts = datePart.split("-");

        return parts.length === 3
            ? `${parts[2]}/${parts[1]}/${parts[0]}`
            : raw;
    }

    function formatDateTime(value) {
        if (!value) return "-";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return String(value);
        }

        return new Intl.DateTimeFormat("nl-BE", {
            dateStyle: "short",
            timeStyle: "short"
        }).format(date);
    }

    function toDateTimeInput(value) {
        if (!value) return "";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return String(value).slice(0, 16);
        }

        const local = new Date(
            date.getTime() - date.getTimezoneOffset() * 60000
        );

        return local.toISOString().slice(0, 16);
    }

    function statusLabel(status) {
        return ({
            GEPLAND: "Gepland",
            GEDEELTELIJK_OVERGEDRAGEN: "Gedeeltelijk overgedragen",
            OPGEHAALD: "Opgehaald",
            GEANNULEERD: "Geannuleerd",
            NIEUW: "Nieuw",
            IN_BEHANDELING: "In behandeling",
            WACHT_OP_PATIENT: "Wacht op patiënt",
            AFSPRAAK_BEVESTIGD: "Afspraak bevestigd",
            AFGEHANDELD: "Afgehandeld"
        })[String(status || "").toUpperCase()] || status || "-";
    }

    function statusClass(status) {
        const value = String(status || "").toUpperCase();

        if (
            value === "OPGEHAALD" ||
            value === "AFGEHANDELD"
        ) {
            return "status-completed";
        }

        if (value === "GEANNULEERD") {
            return "status-cancelled";
        }

        if (value === "NIEUW") {
            return "status-new";
        }

        return "status-pending";
    }

    // Herken beide mogelijke namen voor een materiaalafspraak.
    function isMaterialPickup(appointment) {
        const type = String(appointment?.type || "").toUpperCase();

        return (
            type === "MATERIAAL" ||
            type === "MATERIAALOPHALING"
        );
    }

    // -------------------------
    // GEWONE AFSPRAKEN
    // -------------------------

    async function loadPatients() {
        const data = await api(`${USERS_URL}/patients`);

        patients = unwrapList(data);

        el.patient.innerHTML =
            '<option value="">Selecteer een patiënt</option>';

        patients.forEach(patient => {
            const id = getPatientId(patient);

            if (id == null) return;

            const option = document.createElement("option");

            option.value = id;
            option.textContent = getPatientName(patient);

            el.patient.appendChild(option);
        });
    }

    async function loadGeneralAppointments() {
        if (!patients.length) {
            generalAppointments = [];
            renderGeneralAppointments();
            return;
        }

        const results = await Promise.allSettled(
            patients.map(async patient => {
                const id = getPatientId(patient);

                const data = await api(
                    `${APPOINTMENTS_URL}/user/${encodeURIComponent(id)}`
                );

                return unwrapList(data).map(item => ({
                    ...item,
                    patientId: item.userId ?? id,
                    patientName:
                        item.patientNaam ||
                        item.userName ||
                        getPatientName(patient)
                }));
            })
        );

        const failed = results.filter(
            result => result.status === "rejected"
        );

        generalAppointments = results
            .filter(result => result.status === "fulfilled")
            .flatMap(result => result.value)
            .filter(item => item.type !== "DEFECT_SENSOR_OPHALING");

        renderGeneralAppointments();

        if (failed.length && !generalAppointments.length) {
            throw new Error(
                "De afspraken konden niet worden geladen. Controleer de patiëntkoppelingen en API."
            );
        }
    }

    function filteredGeneralAppointments() {
        const query = el.generalSearch.value.trim().toLowerCase();
        const status = el.generalFilter.value;

        return generalAppointments
            .filter(item => {
                const name =
                    item.patientName ||
                    patientNameById(item.userId);

                const matchesText =
                    name.toLowerCase().includes(query) ||
                    String(item.opmerking || "")
                        .toLowerCase()
                        .includes(query);

                return matchesText &&
                    (status === "ALL" || item.status === status);
            })
            .sort((a, b) => {
                const mode = el.generalSort?.value || "date-asc";
                const nameA = String(a.patientName || patientNameById(a.userId)).toLocaleLowerCase("nl");
                const nameB = String(b.patientName || patientNameById(b.userId)).toLocaleLowerCase("nl");
                if (mode === "patient-asc") return nameA.localeCompare(nameB, "nl");
                if (mode === "patient-desc") return nameB.localeCompare(nameA, "nl");
                if (mode === "type-asc") return String(a.type || "").localeCompare(String(b.type || ""), "nl");
                if (mode === "status") return String(a.status || "").localeCompare(String(b.status || ""), "nl");
                const byDate = String(a.datum || "").localeCompare(String(b.datum || ""));
                return mode === "date-desc" ? -byDate : byDate;
            });
    }

    function renderGeneralAppointments() {
        if (!el.generalTable || !el.generalEmpty) return;
        const filtered = filteredGeneralAppointments();

        el.generalTable.innerHTML = "";
        el.generalEmpty.hidden = filtered.length !== 0;

        el.totalCount.textContent = generalAppointments.length;

        el.plannedCount.textContent =
            generalAppointments.filter(
                a => a.status === "GEPLAND"
            ).length;

        el.pickedCount.textContent =
            generalAppointments.filter(
                a => a.status === "OPGEHAALD"
            ).length;

        el.cancelledCount.textContent =
            generalAppointments.filter(
                a => a.status === "GEANNULEERD"
            ).length;

        filtered.forEach(item => {
            const row = document.createElement("tr");

            const patientName =
                item.patientName ||
                patientNameById(item.userId);

            row.innerHTML = `
                <td>
                    <div class="patient-cell">
                        <div class="patient-avatar">
                            ${escapeHTML(patientName.charAt(0).toUpperCase())}
                        </div>
                        <div>
                            <div class="patient-name">
                                ${escapeHTML(patientName)}
                            </div>
                            <div class="subtext">
                                ID: ${escapeHTML(item.userId ?? item.patientId ?? "-")}
                            </div>
                        </div>
                    </div>
                </td>

                <td>
                    ${escapeHTML(
                isMaterialPickup(item)
                    ? "Materiaalophaling"
                    : item.type || "-"
            )}
                </td>

                <td>${escapeHTML(formatDateTime(item.datum))}</td>

                <td>
                    <span class="status-badge ${statusClass(item.status)}">
                        ${escapeHTML(statusLabel(item.status))}
                    </span>
                </td>

                <td>${escapeHTML(item.opmerking || "-")}</td>

                <td>
                    <button class="btn-manage" type="button" data-details="${escapeHTML(item.id)}">
                        <i class="fa-solid fa-eye"></i> Details bekijken
                    </button>
                    ${
                isMaterialPickup(item)
                    ? '<span class="subtext">Bevestigen via Materiaal toewijzen</span>'
                    : `
                                <button
                                    class="btn-manage"
                                    type="button"
                                    data-edit="${escapeHTML(item.id)}"
                                >
                                    <i class="fa-solid fa-pen"></i>
                                    Bewerken
                                </button>

                                <button
                                    class="btn-manage"
                                    type="button"
                                    data-delete="${escapeHTML(item.id)}"
                                    aria-label="Afspraak verwijderen"
                                >
                                    <i class="fa-solid fa-trash"></i>
                                </button>
                            `
            }
                </td>
            `;

            el.generalTable.appendChild(row);
        });
    }

    function openAppointmentDetails(appointment) {
        if (!appointment || !el.appointmentDetailsModal) return;

        el.appointmentDetailPatient.textContent =
            appointment.patientName || patientNameById(appointment.userId);
        el.appointmentDetailType.textContent =
            isMaterialPickup(appointment) ? "Materiaalophaling" : (appointment.type || "-");
        el.appointmentDetailDate.textContent = formatDateTime(appointment.datum);
        el.appointmentDetailStatus.textContent = statusLabel(appointment.status);
        el.appointmentDetailNote.textContent = appointment.opmerking || "-";

        el.appointmentDetailsModal.hidden = false;
    }

    function closeAppointmentDetails() {
        if (el.appointmentDetailsModal) el.appointmentDetailsModal.hidden = true;
    }

    function openGeneralModal(appointment = null) {
        editingAppointmentId = appointment?.id ?? null;

        if (!appointment) return;

        el.generalModalTitle.textContent = "Afspraak wijzigen";

        el.generalForm.reset();

        el.patient.value = appointment?.userId ?? "";
        el.type.value = appointment?.type || "MATERIAALOPHALING";
        el.date.value = toDateTimeInput(appointment?.datum);
        el.status.value = appointment?.status || "GEPLAND";
        el.note.value = appointment?.opmerking || "";

        el.patient.disabled = Boolean(appointment);
        el.generalModal.hidden = false;
    }

    function closeGeneralModal() {
        el.generalModal.hidden = true;
        el.patient.disabled = false;
        editingAppointmentId = null;
    }

    async function saveGeneralAppointment(event) {
        event.preventDefault();

        if (editingAppointmentId === null) return;

        const payload = {
            type: el.type.value,
            datum: el.date.value,
            status: el.status.value,
            opmerking: el.note.value.trim() || null
        };

        el.saveGeneral.disabled = true;
        el.saveGeneral.textContent = "Opslaan...";

        try {
            await api(
                `${APPOINTMENTS_URL}/${encodeURIComponent(editingAppointmentId)}`,
                {
                    method: "PUT",
                    body: JSON.stringify(payload)
                }
            );

            showMessage("De afspraak is bijgewerkt.");

            closeGeneralModal();
            await loadGeneralAppointments();

        } catch (error) {
            showMessage(error.message, "error");

        } finally {
            el.saveGeneral.disabled = false;
            el.saveGeneral.textContent = "Opslaan";
        }
    }

    async function deleteGeneralAppointment(id) {
        const appointment = generalAppointments.find(
            item => String(item.id) === String(id)
        );

        if (!appointment) return;

        // Automatische materiaalafspraken mogen niet via deze pagina
        // verwijderd worden. De voorraadworkflow beheert deze afspraken.
        if (isMaterialPickup(appointment)) {
            showMessage(
                "Beheer deze materiaalafhaling via Materiaal toewijzen.",
                "error"
            );
            return;
        }

        const patientName =
            appointment.patientName ||
            patientNameById(appointment.userId);

        if (!window.confirm(
            `Wil je de afspraak van ${patientName} verwijderen?`
        )) {
            return;
        }

        try {
            await api(
                `${APPOINTMENTS_URL}/${encodeURIComponent(id)}`,
                { method: "DELETE" }
            );

            showMessage("De afspraak is verwijderd.");

            await loadGeneralAppointments();

        } catch (error) {
            showMessage(error.message, "error");
        }
    }

    // -------------------------
    // DEFECTMELDINGEN
    // -------------------------

    function reportStatus(report) {
        return String(report.status || "").toUpperCase();
    }

    function reportPatient(report) {
        return report.patientNaam ||
            report.patientName ||
            "-";
    }

    function reportSerial(report) {
        return report.serienummer ||
            report.serialNumber ||
            "-";
    }

    function reportDefectDate(report) {
        return report.defectdatum ||
            report.defectDate ||
            null;
    }

    function updateDefectStatistics() {
        const count = status =>
            reports.filter(
                report => reportStatus(report) === status
            ).length;

        el.newCount.textContent = count("NIEUW");
        el.waitingCount.textContent = count("WACHT_OP_PATIENT");
        el.confirmedCount.textContent = count("AFSPRAAK_BEVESTIGD");
        el.completedCount.textContent = count("AFGEHANDELD");
    }

    function renderDefectTable() {
        if (!el.defectTable || !el.defectEmpty || !el.defectSearch || !el.defectFilter) return;
        const query = el.defectSearch.value.trim().toLowerCase();
        const statusFilter = el.defectFilter.value;

        const filtered = reports.filter(report => {
            const matchesSearch =
                reportPatient(report).toLowerCase().includes(query) ||
                reportSerial(report).toLowerCase().includes(query);

            return matchesSearch &&
                (statusFilter === "ALL" ||
                    reportStatus(report) === statusFilter);
        });

        el.defectTable.innerHTML = "";
        el.defectEmpty.hidden = filtered.length !== 0;

        filtered.forEach(report => {
            const status = reportStatus(report);
            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${escapeHTML(reportPatient(report))}</td>

                <td>${escapeHTML(reportSerial(report))}</td>

                <td>${escapeHTML(formatDate(report.installatiedatum || report.installationDate || report.installDate))}</td>

                <td>${escapeHTML(formatDate(reportDefectDate(report)))}</td>

                <td>${escapeHTML(report.reden || report.reason || report.defectReason || "-")}</td>

                <td>${escapeHTML(formatDate(report.gekozenOphaaldatum || report.pickupDate))}</td>

                <td>
                    <span class="status-badge ${statusClass(status)}">
                        ${escapeHTML(statusLabel(status))}
                    </span>
                </td>

                <td>
                    <button class="btn-manage" type="button">
                        <i class="fa-solid fa-calendar-check"></i>
                        Beheren
                    </button>
                </td>
            `;

            row.querySelector("button").addEventListener(
                "click",
                () => openWorkflow(report)
            );

            el.defectTable.appendChild(row);
        });
    }

    async function loadReports() {
        const data = await api(DEFECT_URL);

        reports = unwrapList(data);

        updateDefectStatistics();
        renderDefectTable();
    }

    function openWorkflow(report) {
        selectedReportId = report.id;

        const status = reportStatus(report);

        el.modalPatient.textContent = reportPatient(report);
        el.modalSerial.textContent = reportSerial(report);
        el.modalDefectDate.textContent =
            formatDate(reportDefectDate(report));

        el.modalStatus.textContent = statusLabel(status);
        el.modalStatus.className =
            `status-badge ${statusClass(status)}`;

        const canOffer = [
            "NIEUW",
            "IN_BEHANDELING",
            "WACHT_OP_PATIENT"
        ].includes(status);

        const canPickup = status === "AFSPRAAK_BEVESTIGD";
        const canComplete = status === "OPGEHAALD";

        el.offerSection.hidden = !canOffer;

        el.detailsSection.hidden = ![
            "WACHT_OP_PATIENT",
            "AFSPRAAK_BEVESTIGD",
            "OPGEHAALD",
            "AFGEHANDELD"
        ].includes(status);

        el.offerButton.hidden = !canOffer;
        el.pickupButton.hidden = !canPickup;
        el.completeButton.hidden = !canComplete;

        const dates = report.beschikbareOphaaldata || [];

        el.date1.value = dates[0] || "";
        el.date2.value = dates[1] || "";
        el.date3.value = dates[2] || "";

        el.availableDates.textContent = dates.length
            ? dates.map(formatDate).join(", ")
            : "-";

        el.chosenDate.textContent =
            formatDate(report.gekozenOphaaldatum);

        el.pickupPeriod.textContent =
            report.ophaalperiode || "12:00–15:00";

        el.pickedUpAt.textContent =
            formatDateTime(report.opgehaaldOp);

        if (status === "WACHT_OP_PATIENT") {
            el.workflowDescription.textContent =
                "De patiënt moet nog een ophaaldatum kiezen.";

        } else if (status === "AFSPRAAK_BEVESTIGD") {
            el.workflowDescription.textContent =
                "De patiënt heeft een datum gekozen. Registreer de ophaling wanneer deze effectief heeft plaatsgevonden.";

        } else if (status === "OPGEHAALD") {
            el.workflowDescription.textContent =
                "De ophaling is geregistreerd. Je kunt de melding nu afhandelen.";

        } else {
            el.workflowDescription.textContent =
                "Beheer de ophaalafspraak voor deze defectmelding.";
        }

        el.workflowModal.hidden = false;
    }

    function closeWorkflowModal() {
        el.workflowModal.hidden = true;
        selectedReportId = null;
    }

    async function performDefectAction(
        endpoint,
        method,
        body,
        button,
        successText
    ) {
        if (selectedReportId == null) return;

        const originalText = button.textContent;

        button.disabled = true;
        button.textContent = "Bezig...";

        try {
            await api(
                `${DEFECT_URL}/${encodeURIComponent(selectedReportId)}/${endpoint}`,
                {
                    method,
                    ...(body
                        ? { body: JSON.stringify(body) }
                        : {})
                }
            );

            closeWorkflowModal();

            await loadReports();

            showMessage(successText);

        } catch (error) {
            showMessage(error.message, "error");

        } finally {
            button.disabled = false;
            button.textContent = originalText;
        }
    }

    async function offerPickupDates() {
        const dates = [
            el.date1.value,
            el.date2.value,
            el.date3.value
        ];

        const uniqueDates = [
            ...new Set(dates.filter(Boolean))
        ].sort();

        if (!uniqueDates.length) {
            showMessage(
                "Selecteer minstens één ophaaldatum.",
                "error"
            );
            return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const invalid = uniqueDates.some(value => {
            const date = new Date(`${value}T00:00:00`);

            return Number.isNaN(date.getTime()) ||
                date < today;
        });

        if (invalid) {
            showMessage(
                "Kies alleen toekomstige ophaaldata.",
                "error"
            );
            return;
        }

        await performDefectAction(
            "pickup-options",
            "POST",
            { beschikbareOphaaldata: uniqueDates },
            el.offerButton,
            "De ophaaldata zijn voorgesteld."
        );
    }

    async function markPickedUp() {
        const report = reports.find(
            item => String(item.id) === String(selectedReportId)
        );

        if (
            !report ||
            reportStatus(report) !== "AFSPRAAK_BEVESTIGD"
        ) {
            showMessage(
                "Er is nog geen bevestigde ophaalafspraak.",
                "error"
            );
            return;
        }

        await performDefectAction(
            "mark-picked-up",
            "PUT",
            null,
            el.pickupButton,
            "De ophaling werd geregistreerd."
        );
    }

    async function completeReport() {
        const report = reports.find(
            item => String(item.id) === String(selectedReportId)
        );

        if (!report || reportStatus(report) !== "OPGEHAALD") {
            showMessage(
                "Registreer eerst de effectieve ophaling.",
                "error"
            );
            return;
        }

        await performDefectAction(
            "complete",
            "PUT",
            null,
            el.completeButton,
            "De defectmelding werd afgehandeld."
        );
    }

    // -------------------------
    // EVENTS
    // -------------------------

    $("closeGeneralModal")?.addEventListener(
        "click",
        closeGeneralModal
    );

    $("cancelGeneralModal")?.addEventListener(
        "click",
        closeGeneralModal
    );

    el.closeAppointmentDetails?.addEventListener("click", closeAppointmentDetails);
    el.closeAppointmentDetailsButton?.addEventListener("click", closeAppointmentDetails);
    el.appointmentDetailsModal?.addEventListener("click", event => {
        if (event.target === el.appointmentDetailsModal) closeAppointmentDetails();
    });

    el.generalModal?.addEventListener("click", event => {
        if (event.target === el.generalModal) {
            closeGeneralModal();
        }
    });

    el.generalForm?.addEventListener(
        "submit",
        saveGeneralAppointment
    );

    el.generalSearch?.addEventListener(
        "input",
        renderGeneralAppointments
    );

    el.generalFilter?.addEventListener(
        "change",
        renderGeneralAppointments
    );

    el.generalSort?.addEventListener("change", renderGeneralAppointments);

    el.generalTable?.addEventListener("click", event => {
        const detailsButton = event.target.closest("[data-details]");
        if (detailsButton) {
            const item = generalAppointments.find(a => String(a.id) === detailsButton.dataset.details);
            if (item) {
                openAppointmentDetails(item);
            }
        }
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");

        if (editButton) {
            const appointment = generalAppointments.find(
                item => String(item.id) === editButton.dataset.edit
            );

            if (appointment && !isMaterialPickup(appointment)) {
                openGeneralModal(appointment);
            }
        }

        if (deleteButton) {
            deleteGeneralAppointment(deleteButton.dataset.delete);
        }
    });

    $("closeWorkflowModal")?.addEventListener(
        "click",
        closeWorkflowModal
    );

    $("cancelWorkflow")?.addEventListener(
        "click",
        closeWorkflowModal
    );

    el.workflowModal?.addEventListener("click", event => {
        if (event.target === el.workflowModal) {
            closeWorkflowModal();
        }
    });

    el.defectSearch?.addEventListener(
        "input",
        renderDefectTable
    );

    el.defectFilter?.addEventListener(
        "change",
        renderDefectTable
    );

    el.offerButton?.addEventListener(
        "click",
        offerPickupDates
    );

    el.pickupButton?.addEventListener(
        "click",
        markPickedUp
    );

    el.completeButton?.addEventListener(
        "click",
        completeReport
    );

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            if (!el.generalModal.hidden) {
                closeGeneralModal();
            }

            if (!el.workflowModal.hidden) {
                closeWorkflowModal();
            }
        }
    });

    el.logout?.addEventListener("click", () => {
        sessionStorage.clear();
    });

    // -------------------------
    // INITIALISATIE
    // -------------------------

    async function initialize() {
        try {
            await loadPatients();

            await Promise.all([
                loadGeneralAppointments(),
                loadReports()
            ]);

        } catch (error) {
            console.error(error);

            showMessage(error.message, "error");

            if (error.message.includes("sessie")) {
                sessionStorage.clear();
                window.location.href = "../../login.html";
            }
        }
    }

    initialize();
});


/* ==================== MELDINGEN ==================== */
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
        workflowTabButton: document.getElementById("workflowTabButton"),
        workflowTab: document.getElementById("workflowTab"),
        defectsTabButton: document.getElementById("defectsTabButton"),
        monthlyTabButton: document.getElementById("monthlyTabButton"),
        replacementsTabButton: document.getElementById("replacementsTabButton"),
        defectsTab: document.getElementById("defectsTab"),
        monthlyTab: document.getElementById("monthlyTab"),
        replacementsTab: document.getElementById("replacementsTab"),
        replacementTotal: document.getElementById("replacementTotal"),
        replacementsTable: document.getElementById("sensorReplacementsTable"),
        replacementsEmpty: document.getElementById("sensorReplacementsEmpty"),

        // Filters
        search: document.getElementById("reportSearch"),
        statusFilter: document.getElementById("statusFilter"),
        monthFilter: document.getElementById("monthFilter"),
        reportSortFilter: document.getElementById("reportSortFilter"),
        reportDateFrom: document.getElementById("reportDateFrom"),
        reportDateTo: document.getElementById("reportDateTo"),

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

            WACHT_OP_PATIENT: "WACHT_OP_PATIENT",
            WAITING_FOR_PATIENT: "WACHT_OP_PATIENT",
            AFSPRAAK_BEVESTIGD: "AFSPRAAK_BEVESTIGD",
            APPOINTMENT_CONFIRMED: "AFSPRAAK_BEVESTIGD",
            OPGEHAALD: "OPGEHAALD",
            PICKED_UP: "OPGEHAALD",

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
            WACHT_OP_PATIENT: "Wacht op patiënt",
            AFSPRAAK_BEVESTIGD: "Afspraak bevestigd",
            OPGEHAALD: "Opgehaald",
            AFGEHANDELD: "Afgehandeld"
        };

        const normalized = normalizeStatus(status);

        return statuses[normalized] || status || "Onbekend";
    }


    function getStatusClass(status) {

        const classes = {

            NIEUW: "status-new",
            IN_BEHANDELING: "status-pending",
            WACHT_OP_PATIENT: "status-pending",
            AFSPRAAK_BEVESTIGD: "status-pending",
            OPGEHAALD: "status-completed",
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
            renderSensorReplacements();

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

            [
                "IN_BEHANDELING",
                "WACHT_OP_PATIENT",
                "AFSPRAAK_BEVESTIGD",
                "OPGEHAALD"
            ].includes(normalizeStatus(report.status))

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


        const filtered = defectReports.filter(report => {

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

        const from = elements.reportDateFrom?.value || "";
        const to = elements.reportDateTo?.value || "";
        let result = filtered.filter(report => {
            const date = String(getDefectDate(report) || "").slice(0, 10);
            return (!from || date >= from) && (!to || date <= to);
        });
        const mode = elements.reportSortFilter?.value || "date-desc";
        result.sort((a, b) => {
            if (mode === "patient-asc") return getPatientName(a).localeCompare(getPatientName(b), "nl");
            if (mode === "patient-desc") return getPatientName(b).localeCompare(getPatientName(a), "nl");
            if (mode === "serial-asc") return getSerialNumber(a).localeCompare(getSerialNumber(b), "nl");
            if (mode === "serial-desc") return getSerialNumber(b).localeCompare(getSerialNumber(a), "nl");
            if (mode === "status") return normalizeStatus(a.status).localeCompare(normalizeStatus(b.status));
            const da = String(getDefectDate(a) || "");
            const db = String(getDefectDate(b) || "");
            return mode === "date-asc" ? da.localeCompare(db) : db.localeCompare(da);
        });
        return result;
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

                <td>${escapeHTML(getReason(report))}</td>

                <td>${formatDate(report.gekozenOphaaldatum || report.pickupDate || report.ophhaaldatum)}</td>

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

                        ${["NIEUW", "IN_BEHANDELING"].includes(normalizeStatus(report.status)) ? `
                        <button
                            type="button"
                            class="btn-edit-report"
                            title="Status aanpassen"
                            aria-label="Status aanpassen">

                            <i class="fa-solid fa-pen"></i>

                        </button>` : ""}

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


            if (editButton) {
                editButton.addEventListener("click", () => {
                    openStatusModal(reportId);
                });
            }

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

        if (
            !report ||
            !elements.statusModal ||
            !["NIEUW", "IN_BEHANDELING"].includes(normalizeStatus(report.status))
        ) return;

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

            return status !== "AFGEHANDELD";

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
    // 23. SENSORVERVANGINGEN
    // =====================================================

    function renderSensorReplacements() {

        const replacements = defectReports.filter(report => {
            const status = normalizeStatus(report.status);
            return status === "OPGEHAALD" || status === "AFGEHANDELD";
        }).sort((a, b) => {
            const dateA = getValue(a, ["opgehaaldOp", "pickedUpAt"], "");
            const dateB = getValue(b, ["opgehaaldOp", "pickedUpAt"], "");
            return String(dateB).localeCompare(String(dateA));
        });

        setText(elements.replacementTotal, replacements.length);

        if (!elements.replacementsTable) return;

        elements.replacementsTable.innerHTML = "";

        if (elements.replacementsEmpty) {
            elements.replacementsEmpty.hidden = replacements.length > 0;
        }

        replacements.forEach(report => {
            const row = document.createElement("tr");
            const pickedUpAt = getValue(report, ["opgehaaldOp", "pickedUpAt"], null);
            const chosenDate = getValue(report, ["gekozenOphaaldatum", "chosenPickupDate"], null);
            const effectiveDate = pickedUpAt ? formatDate(pickedUpAt) : formatDate(chosenDate);

            row.innerHTML = `
                <td>${escapeHTML(getPatientName(report))}</td>
                <td>${escapeHTML(getSerialNumber(report))}</td>
                <td>${escapeHTML(formatDate(getDefectDate(report)))}</td>
                <td>${escapeHTML(formatDate(chosenDate))}</td>
                <td>${escapeHTML(effectiveDate)}</td>
                <td><span class="status-badge ${getStatusClass(report.status)}">${escapeHTML(formatStatus(report.status))}</span></td>
            `;

            elements.replacementsTable.appendChild(row);
        });
    }


    // =====================================================
    // 23. TABS WISSELEN
    // =====================================================

    function switchTab(tab) {
        const isWorkflow = tab === "workflow";
        const isDefects = tab === "defects";
        const isMonthly = tab === "monthly";
        const isReplacements = tab === "replacements";

        if (elements.workflowTab) elements.workflowTab.hidden = !isWorkflow;
        if (elements.defectsTab) elements.defectsTab.hidden = !isDefects;
        if (elements.monthlyTab) elements.monthlyTab.hidden = !isMonthly;
        if (elements.replacementsTab) elements.replacementsTab.hidden = !isReplacements;

        elements.workflowTabButton?.classList.toggle("active", isWorkflow);
        elements.defectsTabButton?.classList.toggle("active", isDefects);
        elements.monthlyTabButton?.classList.toggle("active", isMonthly);
        elements.replacementsTabButton?.classList.toggle("active", isReplacements);

        elements.workflowTabButton?.setAttribute("aria-selected", String(isWorkflow));
        elements.defectsTabButton?.setAttribute("aria-selected", String(isDefects));
        elements.monthlyTabButton?.setAttribute("aria-selected", String(isMonthly));
        elements.replacementsTabButton?.setAttribute("aria-selected", String(isReplacements));

        if (isMonthly) renderMonthlyOverview();
        if (isReplacements) renderSensorReplacements();
    }

    elements.workflowTabButton?.addEventListener("click", () => switchTab("workflow"));

    elements.defectsTabButton?.addEventListener(
        "click",
        () => switchTab("defects")
    );

    elements.monthlyTabButton?.addEventListener(
        "click",
        () => switchTab("monthly")
    );

    elements.replacementsTabButton?.addEventListener(
        "click",
        () => switchTab("replacements")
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

    elements.reportSortFilter?.addEventListener("change", renderDefectReports);
    elements.reportDateFrom?.addEventListener("change", renderDefectReports);
    elements.reportDateTo?.addEventListener("change", renderDefectReports);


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
    switchTab("workflow");


    // Defectmeldingen ophalen
    loadDefectReports();


    // =====================================================
    // 28. PDF GENEREREN
    // =====================================================

    function exportMonthlyPDF() {

        const selectedMonth = elements.monthlyMonth?.value;
        if (!selectedMonth) {
            showMessage("Selecteer eerst een maand.", "error");
            return;
        }

        const monthlyReports = getMonthlyReports(selectedMonth);
        if (monthlyReports.length === 0) {
            showMessage("Er zijn geen defectmeldingen voor deze maand.", "error");
            return;
        }

        if (!window.jspdf || !window.jspdf.jsPDF) {
            showMessage("De PDF-bibliotheek is niet geladen.", "error");
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        const monthName = formatMonth(selectedMonth);
        const total = monthlyReports.length;

        doc.setFontSize(20);
        doc.text("DiabetesStock", 14, 18);
        doc.setFontSize(15);
        doc.text("Maandelijkse defectmeldingenlijst", 14, 29);
        doc.setFontSize(11);
        doc.text(`Maand: ${monthName}`, 14, 39);
        doc.setFontSize(10);
        doc.text(`Totaal aantal defecte sensoren: ${total}`, 14, 50);

        const tableData = monthlyReports.map(report => [
            getPatientName(report),
            getSerialNumber(report),
            getReason(report)
        ]);

        if (typeof doc.autoTable !== "function") {
            showMessage("De PDF-tabelbibliotheek is niet correct geladen.", "error");
            return;
        }

        doc.autoTable({
            startY: 60,
            head: [["Patiënt", "Serienummer", "Reden van defect"]],
            body: tableData,
            theme: "grid",
            styles: { fontSize: 9, cellPadding: 3, overflow: "linebreak" },
            headStyles: { fillColor: [35, 70, 111], textColor: [255, 255, 255] },
            alternateRowStyles: { fillColor: [245, 248, 252] },
            margin: { left: 14, right: 14 }
        });

        const finalY = doc.lastAutoTable.finalY + 12;
        doc.setFontSize(9);
        doc.text("Dit overzicht bevat geregistreerde defectmeldingen.", 14, finalY);
        doc.text("Een defectmelding betekent niet automatisch dat een sensor vervangen is.", 14, finalY + 6);
        doc.save(`DiabetesStock-Defectmeldingen-${selectedMonth}.pdf`);
        showMessage("De PDF werd succesvol gegenereerd.", "success");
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

