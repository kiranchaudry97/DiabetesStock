
const API_BASE_URL = "http://localhost:8080/api";

let allePatienten = [];

// ==========================================
// INITIALISATIE
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
    if (!controleerAuthenticatie()) return;

    initialiseerZoekfunctie();

    await Promise.allSettled([
        laadGebruiker(),
        laadPatienten(),
        laadAlgemeneVoorraad()
    ]);
});

// ==========================================
// AUTHENTICATIE
// ==========================================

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

// ==========================================
// API REQUEST
// ==========================================

async function apiRequest(endpoint) {
    const basicAuth = sessionStorage.getItem("basicAuth");

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "GET",
        headers: {
            "Authorization": basicAuth,
            "Accept": "application/json"
        }
    });

    if (response.status === 401 || response.status === 403) {
        throw new Error("Je hebt geen toegang tot deze gegevens.");
    }

    if (!response.ok) {
        throw new Error(`API-fout (${response.status}) bij ${endpoint}`);
    }

    return response.json();
}

// ==========================================
// INGelogde ZORGVERLENER
// ==========================================

async function laadGebruiker() {
    try {
        const gebruiker = await apiRequest("/users/me");

        if (gebruiker.rol !== "CAREGIVER") {
            window.location.href = "../../login.html";
            return;
        }

        document.getElementById("welcomeMessage").textContent =
            `Hallo, ${gebruiker.naam}`;

        document.getElementById("caregiverName").textContent =
            gebruiker.naam;

    } catch (error) {
        toonDashboardFout(error.message);
    }
}

// ==========================================
// PATIËNTEN OPHALEN
// ==========================================

async function laadPatienten() {
    const tableBody = document.getElementById("patientsTableBody");

    try {
        const patienten = await apiRequest("/users/patients");

        allePatienten = patienten;

        document.getElementById("totalPatients").textContent =
            patienten.length;

        toonPatienten(patienten);

        await laadOverigeDashboardGegevens(patienten);

    } catch (error) {
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="4">
                        <div class="empty-state">
                            <h3>Patiënten konden niet geladen worden</h3>
                            <p>${escapeHTML(error.message)}</p>
                        </div>
                    </td>
                </tr>
            `;
        }
    }
}

// ==========================================
// PATIËNTEN WEERGEVEN
// ==========================================

function toonPatienten(patienten) {
    const tableBody = document.getElementById("patientsTableBody");

    if (!tableBody) return;

    if (!patienten || patienten.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="4">
                    <div class="empty-state">
                        <i class="fa-solid fa-users"></i>
                        <h3>Geen patiënten gevonden</h3>
                        <p>Er zijn momenteel geen patiënten beschikbaar.</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    tableBody.innerHTML = patienten.map(patient => {
        const initialen = (patient.naam || "?")
            .split(" ")
            .filter(Boolean)
            .map(deel => deel.charAt(0))
            .slice(0, 2)
            .join("")
            .toUpperCase();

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

                <td>${escapeHTML(patient.email)}</td>

                <td>
                    <span class="status-badge status-success">
                        Patiënt
                    </span>
                </td>

                <td>
                    <button class="btn btn-outline"
                            type="button"
                            onclick="bekijkPatient(${Number(patient.id)})">
                        Bekijken
                    </button>
                </td>
            </tr>
        `;
    }).join("");
}

// ==========================================
// PATIËNT BEKIJKEN
// ==========================================

function bekijkPatient(patientId) {
    window.location.href =
        `patient-details.html?id=${encodeURIComponent(patientId)}`;
}

// ==========================================
// ALGEMENE VOORRAAD OPHALEN
// ==========================================

async function laadAlgemeneVoorraad() {
    const stockList = document.getElementById("dashboardStockList");

    try {
        const materialen = await apiRequest("/stocks/general");

        const totaal = materialen.reduce(
            (som, materiaal) => som + Number(materiaal.aantal || 0),
            0
        );

        document.getElementById("totalStock").textContent = totaal;

        toonAlgemeneVoorraad(materialen);

    } catch (error) {
        if (stockList) {
            stockList.innerHTML = `
                <div class="empty-state">
                    <h3>Voorraad niet beschikbaar</h3>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;
        }
    }
}

// ==========================================
// MATERIAALICONEN
// ==========================================

function bepaalMateriaalType(naam) {
    const materiaal = String(naam || "").toLowerCase();

    if (materiaal.includes("sensor")) {
        return "sensor";
    }

    if (
        materiaal.includes("infusie") ||
        materiaal.includes("infuus")
    ) {
        return "infusieset";
    }

    if (materiaal.includes("reservoir")) {
        return "reservoir";
    }

    return "overig";
}

function maakMateriaalIcoon(naam) {
    const type = bepaalMateriaalType(naam);

    if (type === "sensor") {
        return `
            <svg class="sensor-icon"
                 viewBox="0 0 64 64"
                 xmlns="http://www.w3.org/2000/svg"
                 aria-label="Sensor"
                 role="img">

                <circle cx="32" cy="32" r="25"
                        fill="#DBEAFE"
                        stroke="#2563EB"
                        stroke-width="2.5"/>

                <circle cx="32" cy="32" r="15"
                        fill="#FFFFFF"
                        stroke="#2563EB"
                        stroke-width="2"/>

                <circle cx="32" cy="32" r="6"
                        fill="#2563EB"/>

                <path d="M32 3 V9
                         M32 55 V61
                         M3 32 H9
                         M55 32 H61"
                      stroke="#2563EB"
                      stroke-width="2.5"
                      stroke-linecap="round"/>
            </svg>
        `;
    }

    if (type === "infusieset") {
        return `
            <svg viewBox="0 0 64 64"
                 xmlns="http://www.w3.org/2000/svg"
                 aria-label="Infusieset"
                 role="img">

                <path d="M32 5
                         C32 5 17 24 17 37
                         C17 47 23 54 32 54
                         C41 54 47 47 47 37
                         C47 24 32 5 32 5Z"
                      fill="#DBEAFE"
                      stroke="#2563EB"
                      stroke-width="2.5"/>

                <path d="M25 38
                         C25 43 28 46 32 46"
                      fill="none"
                      stroke="#2563EB"
                      stroke-width="2.5"
                      stroke-linecap="round"/>
            </svg>
        `;
    }

    if (type === "reservoir") {
        return `
            <svg viewBox="0 0 64 64"
                 xmlns="http://www.w3.org/2000/svg"
                 aria-label="Reservoir"
                 role="img">

                <rect x="21" y="12"
                      width="22" height="39"
                      rx="6"
                      fill="#DBEAFE"
                      stroke="#2563EB"
                      stroke-width="2.5"/>

                <path d="M26 7 H38
                         M26 17 H38
                         M26 42 H38"
                      stroke="#2563EB"
                      stroke-width="2.5"
                      stroke-linecap="round"/>

                <path d="M32 25
                         C32 25 26 33 26 36
                         A6 6 0 0 0 38 36
                         C38 33 32 25 32 25Z"
                      fill="#60A5FA"/>
            </svg>
        `;
    }

    return `
        <i class="fa-solid fa-box"
           aria-label="Materiaal"></i>
    `;
}

// ==========================================
// VOORRAAD WEERGEVEN
// ==========================================

function toonAlgemeneVoorraad(materialen) {
    const stockList = document.getElementById("dashboardStockList");

    if (!stockList) return;

    if (!materialen || materialen.length === 0) {
        stockList.innerHTML = `
            <div class="empty-state">
                <h3>Geen voorraad beschikbaar</h3>
                <p>Er zijn momenteel geen materialen geregistreerd.</p>
            </div>
        `;
        return;
    }

    stockList.innerHTML = materialen.slice(0, 3).map(materiaal => {
        const aantal = Number(materiaal.aantal || 0);
        const naam = materiaal.materialNaam || "Materiaal";
        const verpakking = materiaal.aantalPerVerpakking ?? "-";

        let status = "Voldoende";
        let statusClass = "status-success";

        if (aantal <= 0) {
            status = "Uit voorraad";
            statusClass = "status-danger";
        } else if (aantal <= 3) {
            status = "Lage voorraad";
            statusClass = "status-warning";
        }

        return `
            <div class="material-item">

                <div class="material-icon material-icon-${bepaalMateriaalType(naam)}">
                    ${maakMateriaalIcoon(naam)}
                </div>

                <div class="material-details">
                    <h3>${escapeHTML(naam)}</h3>

                    <p>
                        ${escapeHTML(String(verpakking))}
                        stuks per verpakking
                    </p>

                    <span class="status-badge ${statusClass}">
                        ${status}
                    </span>
                </div>

                <div class="material-quantity">
                    ${aantal} stuks
                </div>

            </div>
        `;
    }).join("");
}

// ==========================================
// OVERIGE DASHBOARDGEGEVENS OPHALEN
// ==========================================

async function laadOverigeDashboardGegevens(patienten) {
    const resultaten = await Promise.allSettled(
        patienten.map(async patient => {
            const id = patient.id;

            const [movements, defects, appointments] =
                await Promise.all([
                    apiRequest(`/stock-movements/user/${id}`),
                    apiRequest(`/defect-reports/patient/${id}`),
                    apiRequest(`/appointments/user/${id}`)
                ]);

            return {
                patient,
                movements,
                defects,
                appointments
            };
        })
    );

    const gegevens = resultaten
        .filter(resultaat => resultaat.status === "fulfilled")
        .map(resultaat => resultaat.value);

    const aantalMislukt = resultaten.filter(
        resultaat => resultaat.status === "rejected"
    ).length;

    const movements = gegevens.flatMap(item =>
        item.movements.map(movement => ({
            ...movement,
            patientNaam: item.patient.naam
        }))
    );

    const defects = gegevens.flatMap(item => item.defects);

    const appointments = gegevens.flatMap(item =>
        item.appointments.map(appointment => ({
            ...appointment,
            patientNaam: item.patient.naam
        }))
    );

    toonDefectmeldingen(defects);
    toonVoorraadbewegingen(movements);
    toonAfspraken(appointments);

    if (aantalMislukt > 0) {
        toonDashboardFout(
            `Voor ${aantalMislukt} patiënt(en) konden niet alle gegevens geladen worden.`
        );
    }
}

// ==========================================
// DEFECTMELDINGEN
// ==========================================

function toonDefectmeldingen(defects) {
    const nieuweMeldingen = defects.filter(
        defect => defect.status === "NIEUW"
    );

    document.getElementById("totalDefects").textContent =
        nieuweMeldingen.length;

    document.getElementById("notificationCount").textContent =
        nieuweMeldingen.length;
}

// ==========================================
// VOORRAADBEWEGINGEN
// ==========================================

function toonVoorraadbewegingen(movements) {
    const container = document.getElementById("recentMovements");

    if (!container) return;

    const gesorteerd = [...movements].sort(
        (a, b) => new Date(b.datum) - new Date(a.datum)
    );

    const recent = gesorteerd.slice(0, 5);

    if (recent.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-clock-rotate-left"></i>
                <h3>Geen voorraadbewegingen</h3>
                <p>Er zijn nog geen voorraadbewegingen geregistreerd.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="table-container">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Datum</th>
                        <th>Patiënt</th>
                        <th>Materiaal</th>
                        <th>Type</th>
                        <th>Aantal</th>
                    </tr>
                </thead>

                <tbody>
                    ${recent.map(movement => `
                        <tr>
                            <td>${formatDatum(movement.datum)}</td>
                            <td>${escapeHTML(movement.patientNaam)}</td>
                            <td>${escapeHTML(movement.materialNaam)}</td>
                            <td>${escapeHTML(movement.type)}</td>
                            <td>${Number(movement.aantal)} stuks</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

// ==========================================
// AFSPRAKEN
// ==========================================

function toonAfspraken(appointments) {
    const container = document.getElementById("upcomingAppointments");

    if (!container) return;

    const vandaag = new Date();
    vandaag.setHours(0, 0, 0, 0);

    const komendeAfspraken = appointments
        .filter(appointment => {
            if (appointment.status !== "GEPLAND") return false;

            const datum = new Date(appointment.datum);

            return !Number.isNaN(datum.getTime()) && datum >= vandaag;
        })
        .sort((a, b) =>
            new Date(a.datum) - new Date(b.datum)
        )
        .slice(0, 5);

    if (komendeAfspraken.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-calendar-days"></i>
                <h3>Geen komende afspraken</h3>
                <p>Er zijn momenteel geen geplande afspraken.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="appointment-list">
            ${komendeAfspraken.map(appointment => `
                <div class="appointment-item">

                    <div class="appointment-date">
                        <strong>${formatDag(appointment.datum)}</strong>
                        <span>${formatMaand(appointment.datum)}</span>
                    </div>

                    <div class="appointment-details">
                        <h4>${escapeHTML(appointment.patientNaam)}</h4>
                        <p>${escapeHTML(appointment.type)}</p>
                    </div>

                    <span class="status-badge status-info">
                        Gepland
                    </span>

                </div>
            `).join("")}
        </div>
    `;
}

// ==========================================
// DATUMFORMATEN
// ==========================================

function formatDatum(datum) {
    if (!datum) return "-";

    const date = new Date(datum);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("nl-BE");
}

function formatDag(datum) {
    const date = new Date(datum);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("nl-BE", {
        day: "2-digit"
    });
}

function formatMaand(datum) {
    const date = new Date(datum);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleDateString("nl-BE", {
        month: "short"
    });
}

// ==========================================
// ZOEKFUNCTIE
// ==========================================

function initialiseerZoekfunctie() {
    const searchInput = document.getElementById("patientSearch");

    if (!searchInput) return;

    searchInput.addEventListener("input", () => {
        const zoekterm = searchInput.value
            .trim()
            .toLowerCase();

        const gefilterdePatienten = allePatienten.filter(patient =>
            (patient.naam || "").toLowerCase().includes(zoekterm) ||
            (patient.email || "").toLowerCase().includes(zoekterm)
        );

        toonPatienten(gefilterdePatienten);
    });
}

// ==========================================
// FOUTMELDING
// ==========================================

function toonDashboardFout(bericht) {
    const message = document.getElementById("dashboardMessage");

    if (!message) return;

    message.textContent = bericht;
    message.className = "alert alert-danger";
    message.style.display = "block";
}

// ==========================================
// HTML VEILIG MAKEN
// ==========================================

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
