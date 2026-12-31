
// ==========================================
// CONFIGURATIE
// ==========================================

const API_BASE_URL = "http://localhost:8080/api";

const patientId = new URLSearchParams(
    window.location.search
).get("id");

let huidigePatient = null;
let statusWijzigingBezig = false;


// ==========================================
// AUTHENTICATIE
// ==========================================

function getHeaders() {

    const auth = sessionStorage.getItem("basicAuth");

    if (!auth) {
        throw new Error(
            "Authenticatiegegevens ontbreken. Log opnieuw in."
        );
    }

    return {
        "Authorization": auth.startsWith("Basic ")
            ? auth
            : `Basic ${auth}`,
        "Content-Type": "application/json",
        "Accept": "application/json"
    };
}


// ==========================================
// ALGEMENE API-FUNCTIE
// ==========================================

async function apiRequest(url) {

    console.log("API-aanvraag:", url);

    const response = await fetch(url, {
        method: "GET",
        headers: getHeaders()
    });

    console.log("API-status:", response.status, url);

    const responseText = await response.text();

    if (!response.ok) {
        console.error("API-fout:", responseText);

        throw new Error(
            `HTTP ${response.status}: ${responseText || response.statusText}`
        );
    }

    if (!responseText) {
        return null;
    }

    try {
        return JSON.parse(responseText);
    } catch (error) {
        throw new Error(
            "De server stuurde geen geldige JSON terug."
        );
    }
}


// ==========================================
// HULPFUNCTIES
// ==========================================

function setText(elementId, value) {

    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value ?? "--";
    }
}


function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}


function formatDate(dateValue) {

    if (!dateValue) return "--";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return dateValue;
    }

    return date.toLocaleDateString("nl-BE");
}


function showMessage(message, type = "info") {

    const container = document.getElementById(
        "patientDetailsMessage"
    );

    if (!container) return;

    container.textContent = message;
    container.className = `message ${type}`;
}


function translateStatus(status) {

    const statuses = {
        "NIEUW": "Nieuw",
        "IN_BEHANDELING": "In behandeling",
        "AFGEHANDELD": "Afgehandeld",
        "GEPLAND": "Gepland",
        "GEANNULEERD": "Geannuleerd",
        "ACTIEF": "Actief"
    };

    return statuses[status] || status || "--";
}


function translateMovementType(type) {

    const types = {
        "ONTVANGEN": "Materiaal ontvangen",
        "VERBRUIKT": "Materiaal verbruikt",
        "VERBRUIK": "Materiaal verbruikt",
        "OVERDRACHT": "Materiaal overgedragen",
        "TRANSFER": "Materiaal overgedragen"
    };

    return types[type] || type || "--";
}


// ==========================================
// PAGINA INITIALISEREN
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    const basicAuth = sessionStorage.getItem("basicAuth");
    const userRole = sessionStorage.getItem("userRole");

    console.log("Patiëntdetailpagina gestart.");
    console.log("Patient ID:", patientId);
    console.log("User role:", userRole);
    console.log("Authenticatie aanwezig:", !!basicAuth);

    if (!basicAuth || userRole !== "CAREGIVER") {
        window.location.href = "../../login.html";
        return;
    }

    if (!patientId) {
        showMessage("Geen patiënt geselecteerd.", "error");
        return;
    }

    configureTabs();
    configureAccountStatus();

    await laadZorgverlener();
    await laadPatient();
    await laadVoorraad();
    await laadDefectmeldingen();
    await laadAfspraken();
    await laadHistoriek();
});


// ==========================================
// ZORGVERLENER OPHALEN
// GET /api/users/me
// ==========================================

async function laadZorgverlener() {

    try {

        const caregiver = await apiRequest(
            `${API_BASE_URL}/users/me`
        );

        setText("caregiverName", caregiver.naam);

    } catch (error) {

        console.error(
            "Fout bij ophalen zorgverlener:",
            error
        );
    }
}


// ==========================================
// PATIËNTGEGEVENS OPHALEN
// GET /api/users/{id}
// ==========================================

async function laadPatient() {

    try {

        const patientData = await apiRequest(
            `${API_BASE_URL}/users/${patientId}`
        );

        console.log("Patiëntgegevens ontvangen:", patientData);

        // Patiëntgegevens bewaren
        huidigePatient = patientData;

        // Profielgegevens
        setText("patientName", patientData.naam);
        setText("patientEmail", patientData.email);

        // Accountstatus weergeven
        toonAccountStatus();

        // Avatar
        const avatar = document.getElementById("patientAvatar");

        if (avatar) {
            avatar.textContent = patientData.naam
                ? patientData.naam.charAt(0).toUpperCase()
                : "P";
        }

        // Persoonlijke gegevens
        setText("overviewName", patientData.naam);
        setText("overviewEmail", patientData.email);
        setText("overviewId", patientData.id);

        // Rijksregisternummer
        setText(
            "overviewNationalNumber",
            patientData.rijksregisternummer || "Niet opgegeven"
        );

    } catch (error) {

        console.error(
            "Fout bij ophalen patiënt:",
            error
        );

        showMessage(
            `Patiëntgegevens konden niet worden geladen: ${error.message}`,
            "error"
        );
    }
}


// ==========================================
// ACCOUNTSTATUS CONFIGUREREN
// ==========================================

function configureAccountStatus() {

    const button = document.getElementById(
        "accountStatusButton"
    );

    if (!button) return;

    button.addEventListener("click", wijzigAccountStatus);
}


// ==========================================
// ACCOUNTSTATUS WEERGEVEN
// ==========================================

function toonAccountStatus() {

    if (!huidigePatient) return;

    const statusElement = document.getElementById(
        "patientStatus"
    );

    const button = document.getElementById(
        "accountStatusButton"
    );

    const actief = huidigePatient.actief === true;

    // Statuslabel
    if (statusElement) {

        statusElement.textContent = actief
            ? "Actief"
            : "Inactief";

        statusElement.className = actief
            ? "status-badge active"
            : "status-badge inactive";
    }

    // Actieknop
    if (button) {

        button.textContent = actief
            ? "Account deactiveren"
            : "Account activeren";

        button.classList.toggle("activate", !actief);

        button.disabled = statusWijzigingBezig;
    }
}


// ==========================================
// ACCOUNT ACTIVEREN / DEACTIVEREN
// ==========================================

async function wijzigAccountStatus() {

    if (!huidigePatient || statusWijzigingBezig) return;

    const wordtActief = huidigePatient.actief !== true;

    const actie = wordtActief
        ? "activeren"
        : "deactiveren";

    const bevestiging = confirm(
        `Wil je het account van ${huidigePatient.naam} ${actie}?`
    );

    if (!bevestiging) return;

    const button = document.getElementById(
        "accountStatusButton"
    );

    statusWijzigingBezig = true;

    if (button) {
        button.disabled = true;
        button.textContent = "Bezig...";
    }

    const endpoint = wordtActief
        ? "activate"
        : "deactivate";

    try {

        const response = await fetch(
            `${API_BASE_URL}/users/${patientId}/${endpoint}`,
            {
                method: "PUT",
                headers: getHeaders()
            }
        );

        const responseText = await response.text();

        if (!response.ok) {

            throw new Error(
                `Accountstatus wijzigen mislukt (HTTP ${response.status}): ${responseText}`
            );
        }

        const updatedPatient = responseText
            ? JSON.parse(responseText)
            : null;

        if (
            !updatedPatient ||
            typeof updatedPatient.actief !== "boolean"
        ) {

            throw new Error(
                "De server gaf geen geldige accountstatus terug."
            );
        }

        huidigePatient = updatedPatient;

        toonAccountStatus();

        showMessage(
            `Het account van ${huidigePatient.naam} is succesvol ${
                huidigePatient.actief ? "geactiveerd" : "gedeactiveerd"
            }.`,
            "success"
        );

    } catch (error) {

        console.error(
            "Fout bij wijzigen accountstatus:",
            error
        );

        showMessage(
            error.message || "De accountstatus kon niet worden gewijzigd.",
            "error"
        );

    } finally {

        statusWijzigingBezig = false;
        toonAccountStatus();
    }
}


// ==========================================
// VOORRAAD OPHALEN
// GET /api/stocks/user/{userId}
// ==========================================

async function laadVoorraad() {

    try {

        const stock = await apiRequest(
            `${API_BASE_URL}/stocks/user/${patientId}`
        );

        toonVoorraad(stock);

    } catch (error) {

        console.error(
            "Fout bij ophalen voorraad:",
            error
        );

        const cardsContainer = document.getElementById(
            "patientStockCards"
        );

        const tableBody = document.getElementById(
            "stockTableBody"
        );

        const overviewBody = document.getElementById(
            "overviewStockBody"
        );

        if (cardsContainer) {
            cardsContainer.textContent =
                "Voorraad kon niet worden geladen.";
        }

        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="3">
                        Voorraad kon niet worden geladen.
                    </td>
                </tr>
            `;
        }

        if (overviewBody) {
            overviewBody.innerHTML = `
                <tr>
                    <td colspan="2">
                        Voorraad kon niet worden geladen.
                    </td>
                </tr>
            `;
        }
    }
}


// ==========================================
// VOORRAAD WEERGEVEN
// ==========================================

function toonVoorraad(stock) {

    const cardsContainer = document.getElementById(
        "patientStockCards"
    );

    const tableBody = document.getElementById(
        "stockTableBody"
    );

    const overviewBody = document.getElementById(
        "overviewStockBody"
    );

    if (!Array.isArray(stock)) {

        console.error("Ongeldige voorraadresponse:", stock);
        return;
    }

    if (cardsContainer) {
        cardsContainer.innerHTML = "";
    }

    if (tableBody) {
        tableBody.innerHTML = "";
    }

    if (overviewBody) {
        overviewBody.innerHTML = "";
    }

    if (stock.length === 0) {

        if (cardsContainer) {
            cardsContainer.innerHTML =
                "<p>Geen voorraad beschikbaar.</p>";
        }

        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="3">
                        Geen voorraad beschikbaar.
                    </td>
                </tr>
            `;
        }

        if (overviewBody) {
            overviewBody.innerHTML = `
                <tr>
                    <td colspan="2">
                        Geen voorraad beschikbaar.
                    </td>
                </tr>
            `;
        }

        return;
    }

    stock.forEach(item => {

        const aantal = Number(item.aantal) || 0;

        const materiaalNaam = escapeHTML(
            item.materialNaam
        );

        const status = aantal <= 3
            ? "Lage voorraad"
            : "Voldoende voorraad";


        // Icoon per materiaal

        let materiaalIcon = "📦";

        if (item.materialNaam === "Sensoren") {
            materiaalIcon = "🔵";
        } else if (item.materialNaam === "Infusiesets") {
            materiaalIcon = "💉";
        } else if (item.materialNaam === "Reservoirs") {
            materiaalIcon = "🧴";
        }


        // Voorraadkaarten

        if (cardsContainer) {

            cardsContainer.innerHTML += `
                <div class="patient-stock-card">

                    <div class="patient-stock-icon">
                        ${materiaalIcon}
                    </div>

                    <div class="patient-stock-info">

                        <h4>${materiaalNaam}</h4>

                        <p>${aantal} stuks</p>

                        <small>${status}</small>

                    </div>

                </div>
            `;
        }


        // Voorraad overzichtstabel

        if (tableBody) {

            tableBody.innerHTML += `
                <tr>
                    <td>${materiaalNaam}</td>
                    <td>${aantal}</td>
                    <td>${status}</td>
                </tr>
            `;
        }


        // Voorraadoverzicht op hoofdpagina

        if (overviewBody) {

            overviewBody.innerHTML += `
                <tr>
                    <td>${materiaalNaam}</td>
                    <td>${aantal}</td>
                </tr>
            `;
        }

    });
}


// ==========================================
// DEFECTMELDINGEN OPHALEN
// GET /api/defect-reports/patient/{patientId}
// ==========================================

async function laadDefectmeldingen() {

    try {

        const reports = await apiRequest(
            `${API_BASE_URL}/defect-reports/patient/${patientId}`
        );

        toonDefectmeldingen(reports);

    } catch (error) {

        console.error(
            "Fout bij ophalen defectmeldingen:",
            error
        );

        const body = document.getElementById(
            "defectReportsBody"
        );

        if (body) {

            body.innerHTML = `
                <tr>
                    <td colspan="6">
                        Defectmeldingen konden niet worden geladen.
                    </td>
                </tr>
            `;
        }
    }
}


// ==========================================
// DEFECTMELDINGEN WEERGEVEN
// ==========================================

function toonDefectmeldingen(reports) {

    const body = document.getElementById(
        "defectReportsBody"
    );

    if (!body) return;

    body.innerHTML = "";

    if (!Array.isArray(reports) || reports.length === 0) {

        body.innerHTML = `
            <tr>
                <td colspan="6">
                    Geen defectmeldingen gevonden.
                </td>
            </tr>
        `;

        return;
    }

    reports.forEach(report => {

        body.innerHTML += `
            <tr>

                <td>
                    ${escapeHTML(report.materialNaam)}
                </td>

                <td>
                    ${escapeHTML(report.serienummer)}
                </td>

                <td>
                    ${formatDate(report.installatiedatum)}
                </td>

                <td>
                    ${formatDate(report.defectdatum)}
                </td>

                <td>
                    ${escapeHTML(report.reden)}
                </td>

                <td>
                    ${escapeHTML(translateStatus(report.status))}
                </td>

            </tr>
        `;
    });
}


// ==========================================
// AFSPRAKEN OPHALEN
// GET /api/appointments/user/{userId}
// ==========================================

async function laadAfspraken() {

    try {

        const appointments = await apiRequest(
            `${API_BASE_URL}/appointments/user/${patientId}`
        );

        toonAfspraken(appointments);

    } catch (error) {

        console.error(
            "Fout bij ophalen afspraken:",
            error
        );

        const body = document.getElementById(
            "appointmentsBody"
        );

        if (body) {

            body.innerHTML = `
                <tr>
                    <td colspan="4">
                        Afspraken konden niet worden geladen.
                    </td>
                </tr>
            `;
        }

        setText(
            "lastAppointmentContent",
            "Afspraken konden niet worden geladen."
        );
    }
}


// ==========================================
// AFSPRAKEN WEERGEVEN
// ==========================================

function toonAfspraken(appointments) {

    const body = document.getElementById(
        "appointmentsBody"
    );

    if (!body) return;

    body.innerHTML = "";

    if (!Array.isArray(appointments) || appointments.length === 0) {

        body.innerHTML = `
            <tr>
                <td colspan="4">
                    Geen afspraken gevonden.
                </td>
            </tr>
        `;

        setText(
            "lastAppointmentContent",
            "Geen afspraken beschikbaar."
        );

        return;
    }

    appointments.forEach(appointment => {

        body.innerHTML += `
            <tr>

                <td>
                    ${formatDate(appointment.datum)}
                </td>

                <td>
                    ${escapeHTML(appointment.type)}
                </td>

                <td>
                    ${escapeHTML(translateStatus(appointment.status))}
                </td>

                <td>
                    ${escapeHTML(appointment.opmerking || "--")}
                </td>

            </tr>
        `;
    });


    // Laatste niet-geannuleerde afspraak

    const sortedAppointments = [...appointments]

        .filter(appointment =>
            appointment.status !== "GEANNULEERD"
        )

        .sort((a, b) =>
            new Date(b.datum) - new Date(a.datum)
        );


    if (sortedAppointments.length > 0) {

        const lastAppointment = sortedAppointments[0];

        setText(
            "lastAppointmentContent",
            `${formatDate(lastAppointment.datum)} - ${lastAppointment.type}`
        );

    } else {

        setText(
            "lastAppointmentContent",
            "Geen afspraken beschikbaar."
        );
    }
}


// ==========================================
// VOORRAADHISTORIE OPHALEN
// GET /api/stock-movements/user/{userId}
// ==========================================

async function laadHistoriek() {

    try {

        const movements = await apiRequest(
            `${API_BASE_URL}/stock-movements/user/${patientId}`
        );

        toonHistoriek(movements);

    } catch (error) {

        console.error(
            "Fout bij ophalen historiek:",
            error
        );

        const body = document.getElementById(
            "historyTableBody"
        );

        if (body) {

            body.innerHTML = `
                <tr>
                    <td colspan="5">
                        Historiek kon niet worden geladen.
                    </td>
                </tr>
            `;
        }
    }
}


// ==========================================
// VOORRAADHISTORIE WEERGEVEN
// ==========================================

function toonHistoriek(movements) {

    const body = document.getElementById(
        "historyTableBody"
    );

    if (!body) return;

    body.innerHTML = "";

    if (!Array.isArray(movements) || movements.length === 0) {

        body.innerHTML = `
            <tr>
                <td colspan="5">
                    Geen voorraadbewegingen gevonden.
                </td>
            </tr>
        `;

        return;
    }

    movements.forEach(movement => {

        body.innerHTML += `
            <tr>

                <td>
                    ${formatDate(movement.datum)}
                </td>

                <td>
                    ${escapeHTML(movement.materialNaam)}
                </td>

                <td>
                    ${escapeHTML(translateMovementType(movement.type))}
                </td>

                <td>
                    ${Number(movement.aantal) || 0}
                </td>

                <td>
                    ${escapeHTML(movement.opmerking || "--")}
                </td>

            </tr>
        `;
    });
}


// ==========================================
// TABS WISSELEN
// ==========================================

function configureTabs() {

    const tabs = document.querySelectorAll(
        ".patient-tab"
    );

    const contents = document.querySelectorAll(
        ".patient-tab-content"
    );

    tabs.forEach(tab => {

        tab.addEventListener("click", () => {

            const selectedTab = tab.dataset.tab;

            tabs.forEach(item => {
                item.classList.remove("active");
            });

            contents.forEach(content => {
                content.classList.remove("active");
            });

            tab.classList.add("active");

            const selectedContent = document.getElementById(
                `${selectedTab}Tab`
            );

            if (selectedContent) {
                selectedContent.classList.add("active");
            }
        });
    });
}
