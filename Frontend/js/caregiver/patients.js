
const API_BASE_URL = "http://localhost:8080/api";

const PATIENTS_PER_PAGE = 6;

let allePatienten = [];
let gefilterdePatienten = [];
let huidigePagina = 1;
let uitnodigingsLink = "";


/* ==========================================
   INITIALISATIE
========================================== */

document.addEventListener("DOMContentLoaded", async () => {

    if (!controleerAuthenticatie()) return;

    initialiseerEventListeners();
    initialiseerPatientModal();

    await Promise.all([
        laadGebruiker(),
        laadPatienten()
    ]);

});


/* ==========================================
   AUTHENTICATIE
========================================== */

function controleerAuthenticatie() {

    const basicAuth = sessionStorage.getItem("basicAuth");
    const userRole = sessionStorage.getItem("userRole");

    if (!basicAuth) {
        window.location.href = "../../login.html";
        return false;
    }

    if (userRole && userRole !== "CAREGIVER") {
        window.location.href = "../../login.html";
        return false;
    }

    return true;
}


/* ==========================================
   API REQUEST
========================================== */

async function apiRequest(endpoint, options = {}) {

    const basicAuth = sessionStorage.getItem("basicAuth");

    if (!basicAuth) {
        throw new Error("Je sessie is verlopen. Log opnieuw in.");
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {

        ...options,

        headers: {
            "Authorization": basicAuth,
            "Accept": "application/json",

            ...(options.body ? {
                "Content-Type": "application/json"
            } : {}),

            ...options.headers
        }

    });

    const responseText = await response.text();

    let data = null;

    try {
        data = responseText ? JSON.parse(responseText) : null;
    } catch {
        data = responseText;
    }

    if (response.status === 401 || response.status === 403) {
        throw new Error("Je hebt geen toegang tot deze gegevens.");
    }

    if (!response.ok) {

        const message =
            typeof data === "object" && data !== null
                ? data.message || data.detail || data.error
                : data;

        throw new Error(
            message || `Er is een fout opgetreden (${response.status}).`
        );

    }

    return data;

}


/* ==========================================
   EVENT LISTENERS
========================================== */

function initialiseerEventListeners() {

    const searchInput = document.getElementById("patientSearch");
    const statusFilter = document.getElementById("patientStatusFilter");

    const previousButton = document.getElementById("previousPage");
    const nextButton = document.getElementById("nextPage");

    const tableBody = document.getElementById("patientsTableBody");

    searchInput?.addEventListener("input", pasFiltersToe);
    statusFilter?.addEventListener("change", pasFiltersToe);

    previousButton?.addEventListener("click", vorigePagina);
    nextButton?.addEventListener("click", volgendePagina);

    document.getElementById("addPatientButton")
        ?.addEventListener("click", openPatientModal);

    /*
       Acties via event delegation.
       Zo worden geen dubbele eventlisteners toegevoegd
       wanneer de tabel opnieuw wordt opgebouwd.
    */

    tableBody?.addEventListener("click", async event => {

        const viewButton = event.target.closest("[data-view-patient]");
        const deleteButton = event.target.closest("[data-delete-patient]");

        if (viewButton) {

            const patientId = viewButton.dataset.viewPatient;

            bekijkPatient(patientId);

            return;
        }

        if (deleteButton) {

            const patientId = deleteButton.dataset.deletePatient;

            if (!patientId) {
                toonMelding(
                    "De patiënt kon niet geïdentificeerd worden.",
                    "danger"
                );

                return;
            }

            await verwijderPatient(patientId);

        }

    });

}


/* ==========================================
   PATIËNT MODAL
========================================== */

function initialiseerPatientModal() {

    document.getElementById("closePatientModal")
        ?.addEventListener("click", sluitPatientModal);

    document.getElementById("cancelPatientModal")
        ?.addEventListener("click", sluitPatientModal);

    document.getElementById("addPatientForm")
        ?.addEventListener("submit", maakPatientAan);

    document.getElementById("copyInvitationLink")
        ?.addEventListener("click", kopieerUitnodigingslink);

    document.getElementById("finishPatientCreation")
        ?.addEventListener("click", sluitPatientModal);

    document.getElementById("addPatientModal")
        ?.addEventListener("click", event => {

            if (event.target.id === "addPatientModal") {
                sluitPatientModal();
            }

        });

    document.addEventListener("keydown", event => {

        if (
            event.key === "Escape" &&
            document.getElementById("addPatientModal")
                ?.classList.contains("show")
        ) {
            sluitPatientModal();
        }

    });

}


function openPatientModal() {

    const modal = document.getElementById("addPatientModal");
    const form = document.getElementById("addPatientForm");

    if (!modal || !form) return;

    form.reset();

    uitnodigingsLink = "";

    const errorElement = document.getElementById("addPatientError");
    const result = document.getElementById("patientCreatedResult");

    if (errorElement) {
        errorElement.hidden = true;
        errorElement.textContent = "";
    }

    if (result) {
        result.hidden = true;
    }

    form.style.display = "block";

    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";

    document.getElementById("newPatientName")?.focus();

}


function sluitPatientModal() {

    const modal = document.getElementById("addPatientModal");

    if (!modal) return;

    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";

}


/* ==========================================
   PATIËNT AANMAKEN
   POST /api/users/patients
========================================== */

async function maakPatientAan(event) {

    event.preventDefault();

    const naam = document.getElementById("newPatientName")
        .value.trim();

    const email = document.getElementById("newPatientEmail")
        .value.trim();

    const patientnummer = document
        .getElementById("newPatientNationalNumber")
        .value.trim();

    const errorElement = document.getElementById("addPatientError");
    const saveButton = document.getElementById("savePatientButton");

    if (errorElement) {
        errorElement.hidden = true;
        errorElement.textContent = "";
    }

    if (!naam || !email || !patientnummer) {

        toonPatientFormError(
            "Vul alle verplichte velden in."
        );

        return;
    }

    if (naam.length < 2) {

        toonPatientFormError(
            "De naam moet minstens 2 tekens bevatten."
        );

        return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

        toonPatientFormError(
            "Vul een geldig e-mailadres in."
        );

        return;
    }

    // Eigen patiëntnummer controleren.
    // Geen Belgische rijksregisternummercontrole.

    if (!controleerPatientnummer(patientnummer)) {

        toonPatientFormError(
            "Ongeldig patiëntnummer. Gebruik het formaat JJ.MM.DD-XXX.XX."
        );

        return;
    }

    // Bestaande backend-property behouden.
    const requestData = {
        naam: naam,
        email: email,
        rijksregisternummer: patientnummer
    };

    saveButton.disabled = true;

    saveButton.innerHTML =
        '<i class="fa-solid fa-spinner fa-spin"></i> Bezig...';

    try {

        const result = await apiRequest("/users/patients", {

            method: "POST",
            body: JSON.stringify(requestData)

        });

        if (!result || !result.patient || !result.uitnodigingslink) {
            throw new Error(
                "De server gaf geen volledige bevestiging terug."
            );
        }

        uitnodigingsLink = result.uitnodigingslink;

        toonPatientAangemaakt();

        await laadPatienten();

    } catch (error) {

        console.error("Patiënt aanmaken mislukt:", error);

        toonPatientFormError(
            error.message || "De patiënt kon niet worden aangemaakt."
        );

    } finally {

        saveButton.disabled = false;

        saveButton.innerHTML =
            '<i class="fa-solid fa-user-plus"></i> Patiënt aanmaken';

    }

}


/* ==========================================
   PATIËNTNUMMER CONTROLEREN
   Eigen identificatienummer DiabetesStock
========================================== */

function controleerPatientnummer(waarde) {

    const nummer = waarde.trim();

    // Formaat: JJ.MM.DD-XXX.XX
    // Alleen formaatcontrole.
    // Geen Belgische controlesom of geboortedatumcontrole.

    const patroon = /^\d{2}\.\d{2}\.\d{2}-\d{3}\.\d{2}$/;

    return patroon.test(nummer);

}


/* ==========================================
   PATIËNTNUMMER MASKEREN
========================================== */

function maskRijksregisternummer(waarde) {

    if (!waarde || waarde === "—") {
        return "—";
    }

    const nummer = String(waarde);

    const aantalCijfers = (nummer.match(/\d/g) || []).length;

    let teller = 0;

    return nummer.replace(/\d/g, cijfer => {

        teller++;

        // Alleen de laatste twee cijfers zichtbaar.
        if (teller > aantalCijfers - 2) {
            return cijfer;
        }

        return "•";

    });

}


/* ==========================================
   PATIËNT AANGEMAAKT
========================================== */

function toonPatientAangemaakt() {

    const form = document.getElementById("addPatientForm");
    const result = document.getElementById("patientCreatedResult");

    if (!form || !result) return;

    form.style.display = "none";

    result.hidden = false;

    document.getElementById("invitationLink").value =
        uitnodigingsLink;

}


function toonPatientFormError(bericht) {

    const errorElement = document.getElementById("addPatientError");

    if (!errorElement) return;

    errorElement.textContent = bericht;
    errorElement.hidden = false;

}


/* ==========================================
   UITNODIGINGSLINK KOPIËREN
========================================== */

async function kopieerUitnodigingslink() {

    if (!uitnodigingsLink) return;

    const button = document.getElementById("copyInvitationLink");

    try {

        await navigator.clipboard.writeText(uitnodigingsLink);

        if (button) {

            button.innerHTML = '<i class="fa-solid fa-check"></i>';

            setTimeout(() => {
                button.innerHTML = '<i class="fa-solid fa-copy"></i>';
            }, 1500);

        }

    } catch (error) {

        const input = document.getElementById("invitationLink");

        if (input) {

            input.select();
            input.setSelectionRange(0, 99999);

            document.execCommand("copy");

        }

    }

}


/* ==========================================
   ZORGVERLENER OPHALEN
========================================== */

async function laadGebruiker() {

    try {

        const gebruiker = await apiRequest("/users/me");

        if (gebruiker.rol !== "CAREGIVER") {
            window.location.href = "../../login.html";
            return;
        }

        const caregiverName = document.getElementById("caregiverName");

        if (caregiverName) {
            caregiverName.textContent = gebruiker.naam;
        }

    } catch (error) {

        toonMelding(error.message, "danger");

    }

}


/* ==========================================
   PATIËNTEN OPHALEN
========================================== */

async function laadPatienten() {

    const tableBody = document.getElementById("patientsTableBody");

    try {

        const patienten = await apiRequest("/users/patients");

        allePatienten = patienten.filter(
            patient => patient.rol === "PATIENT"
        );

        pasFiltersToe();

    } catch (error) {

        console.error("Patiënten laden mislukt:", error);

        if (tableBody) {

            tableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        <div class="empty-state">
                            <i class="fa-solid fa-triangle-exclamation"></i>
                            <h3>Patiënten konden niet geladen worden</h3>
                            <p>${escapeHTML(error.message)}</p>
                        </div>
                    </td>
                </tr>
            `;

        }

        toonMelding(error.message, "danger");

    }

}


/* ==========================================
   ZOEKEN EN FILTEREN
========================================== */

function pasFiltersToe() {

    const zoekterm = (
        document.getElementById("patientSearch")?.value || ""
    ).trim().toLowerCase();

    const statusFilter =
        document.getElementById("patientStatusFilter")?.value || "ALL";

    gefilterdePatienten = allePatienten.filter(patient => {

        const naam = (patient.naam || "").toLowerCase();

        // Zoeken op patiëntnummer.
        const patientnummer =
            (patient.rijksregisternummer || "").toLowerCase();

        const voldoetAanZoekterm =
            naam.includes(zoekterm) ||
            patientnummer.includes(zoekterm);

        let voldoetAanStatus = true;

        if (statusFilter === "ACTIVE") {
            voldoetAanStatus = patient.actief === true;
        }

        if (statusFilter === "INACTIVE") {
            voldoetAanStatus = patient.actief === false;
        }

        return voldoetAanZoekterm && voldoetAanStatus;

    });

    huidigePagina = 1;

    toonPatienten();
    updatePatientCount();

}


/* ==========================================
   PATIËNTSTATUS
========================================== */

function toonPatientStatus(patient) {

    if (patient.actief === true) {

        return `
            <span class="status-badge status-success">
                <i class="fa-solid fa-circle-check"></i>
                Actief
            </span>
        `;

    }

    if (patient.actief === false) {

        return `
            <span class="status-badge status-danger">
                <i class="fa-solid fa-circle-xmark"></i>
                Inactief
            </span>
        `;

    }

    return `
        <span class="status-badge status-warning">
            Onbekend
        </span>
    `;

}


/* ==========================================
   PATIËNTEN WEERGEVEN
========================================== */

function toonPatienten() {

    const tableBody = document.getElementById("patientsTableBody");
    const emptyMessage = document.getElementById("noPatientsMessage");

    if (!tableBody) return;

    if (gefilterdePatienten.length === 0) {

        tableBody.innerHTML = "";

        if (emptyMessage) {
            emptyMessage.style.display = "block";
        }

        updatePaginering();

        return;
    }

    if (emptyMessage) {
        emptyMessage.style.display = "none";
    }

    const startIndex =
        (huidigePagina - 1) * PATIENTS_PER_PAGE;

    const huidigePatienten = gefilterdePatienten.slice(
        startIndex,
        startIndex + PATIENTS_PER_PAGE
    );

    tableBody.innerHTML = huidigePatienten.map(patient => {

        const initialen = maakInitialen(patient.naam);

        const patientnummer =
            patient.rijksregisternummer || "—";

        const patientId = Number(patient.id);

        return `

            <tr>

                <td>

                    <div class="patient-info">

                        <div class="patient-avatar">
                            ${escapeHTML(initialen)}
                        </div>

                        <span class="patient-name">
                            ${escapeHTML(patient.naam)}
                        </span>

                    </div>

                </td>

                <td>
                    <span class="national-number">
                        ${escapeHTML(maskRijksregisternummer(patientnummer))}
                    </span>
                </td>

                <td>
                    <span class="text-muted">—</span>
                </td>

                <td>
                    ${toonPatientStatus(patient)}
                </td>

                <td>

                    <div class="patient-actions">

                        <button
                            type="button"
                            class="patient-action-button view-action"
                            data-view-patient="${patientId}"
                            title="Patiënt bekijken"
                            aria-label="Patiënt bekijken">

                            <i class="fa-solid fa-eye"></i>

                        </button>

                        <button
                            type="button"
                            class="patient-action-button delete-action"
                            data-delete-patient="${patientId}"
                            title="Patiënt verwijderen"
                            aria-label="Patiënt verwijderen">

                            <i class="fa-solid fa-trash"></i>

                        </button>

                    </div>

                </td>

            </tr>

        `;

    }).join("");

    updatePaginering();

}


/* ==========================================
   PATIËNTDETAILS OPENEN
========================================== */

function bekijkPatient(patientId) {

    window.location.href =
        `patient-details.html?id=${encodeURIComponent(patientId)}`;

}


/* ==========================================
   PATIËNT VERWIJDEREN
   DELETE /api/users/patients/{id}
========================================== */

async function verwijderPatient(patientId) {

    const patient = allePatienten.find(
        item => String(item.id) === String(patientId)
    );

    if (!patient) {

        toonMelding(
            "Deze patiënt werd niet teruggevonden.",
            "danger"
        );

        return;
    }

    const bevestiging = confirm(
        `Ben je zeker dat je patiënt "${patient.naam}" wilt verwijderen?\n\n` +
        "Deze actie kan niet ongedaan worden gemaakt."
    );

    if (!bevestiging) {
        return;
    }

    const deleteButton = document.querySelector(
        `[data-delete-patient="${CSS.escape(String(patientId))}"]`
    );

    if (deleteButton) {

        deleteButton.disabled = true;

        deleteButton.innerHTML =
            '<i class="fa-solid fa-spinner fa-spin"></i>';

    }

    try {

        await apiRequest(
            `/users/patients/${encodeURIComponent(patientId)}`,
            {
                method: "DELETE"
            }
        );

        // Lokaal verwijderen nadat de backend succesvol antwoordt.

        allePatienten = allePatienten.filter(
            item => String(item.id) !== String(patientId)
        );

        gefilterdePatienten = gefilterdePatienten.filter(
            item => String(item.id) !== String(patientId)
        );

        const totaalPaginas = Math.max(
            1,
            Math.ceil(gefilterdePatienten.length / PATIENTS_PER_PAGE)
        );

        if (huidigePagina > totaalPaginas) {
            huidigePagina = totaalPaginas;
        }

        pasFiltersToe();

        toonMelding(
            `Patiënt "${patient.naam}" werd succesvol verwijderd.`,
            "success"
        );

    } catch (error) {

        console.error(
            "Patiënt verwijderen mislukt:",
            error
        );

        toonMelding(
            error.message || "De patiënt kon niet verwijderd worden.",
            "danger"
        );

        if (deleteButton) {
            deleteButton.disabled = false;
            deleteButton.innerHTML = '<i class="fa-solid fa-trash"></i>';
        }

    }

}


/* ==========================================
   INITIALEN MAKEN
========================================== */

function maakInitialen(naam) {

    return (naam || "")
        .split(" ")
        .filter(Boolean)
        .map(deel => deel.charAt(0))
        .slice(0, 2)
        .join("")
        .toUpperCase();

}


/* ==========================================
   PATIËNTEN TELLEN
========================================== */

function updatePatientCount() {

    const patientCount = document.getElementById("patientCount");

    if (!patientCount) return;

    const aantal = gefilterdePatienten.length;

    patientCount.textContent =
        `${aantal} ${aantal === 1
            ? "patiënt gevonden"
            : "patiënten gevonden"}`;

}


/* ==========================================
   PAGINERING
========================================== */

function vorigePagina() {

    if (huidigePagina > 1) {

        huidigePagina--;

        toonPatienten();

    }

}


function volgendePagina() {

    const totaalPaginas = Math.ceil(
        gefilterdePatienten.length / PATIENTS_PER_PAGE
    );

    if (huidigePagina < totaalPaginas) {

        huidigePagina++;

        toonPatienten();

    }

}


function updatePaginering() {

    const previousButton = document.getElementById("previousPage");
    const nextButton = document.getElementById("nextPage");
    const paginationInfo = document.getElementById("paginationInfo");

    const totaalPaginas = Math.ceil(
        gefilterdePatienten.length / PATIENTS_PER_PAGE
    );

    const aantalPaginas = Math.max(1, totaalPaginas);

    if (previousButton) {
        previousButton.disabled = huidigePagina <= 1;
    }

    if (nextButton) {
        nextButton.disabled = huidigePagina >= aantalPaginas;
    }

    if (paginationInfo) {

        paginationInfo.textContent =
            `Pagina ${huidigePagina} van ${aantalPaginas}`;

    }

}


/* ==========================================
   MELDINGEN
========================================== */

function toonMelding(bericht, type = "info") {

    const message = document.getElementById("patientsMessage");

    if (!message) return;

    message.textContent = bericht;

    // CSS gebruikt .message.success en .message.error.
    const cssType = type === "danger" ? "error" : type;

    message.className = `message ${cssType}`;

    message.style.display = "block";

}


/* ==========================================
   HTML VEILIG MAKEN
========================================== */

function escapeHTML(waarde) {

    return String(waarde ?? "").replace(/[&<>"']/g, karakter => {

        const tekens = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return tekens[karakter];

    });

}
