const API_BASE_URL = "http://localhost:8080/api";

const MATERIAL_IDS = {
    SENSOR: 1,
    INFUSIESET: 2,
    RESERVOIR: 3
};

let plannedMaterialAppointments = [];
let currentPickupToProcess = null;
let currentPickupNeeds = [];


// ==========================================
// PAGINA INITIALISEREN
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    if (!checkAuthentication()) return;

    const userLoaded = await initializeUser();
    if (!userLoaded) return;

    initializePackagePreviews();
    initializeInitialPickupPreview();
    initializeReceiptForm();

    const nextAppointmentForm =
        document.getElementById("nextAppointmentForm");

    if (nextAppointmentForm) {
        nextAppointmentForm.addEventListener(
            "submit",
            maakVolgendeMateriaalafspraak
        );
    }

    const initialStockForm =
        document.getElementById("initialStockForm");

    if (initialStockForm) {
        initialStockForm.addEventListener(
            "submit",
            registreerEersteVoorraad
        );
    }

    initializePage();
});


// ==========================================
// AUTHENTICATIE
// ==========================================

function checkAuthentication() {

    const userId = sessionStorage.getItem("userId");
    const basicAuth = sessionStorage.getItem("basicAuth");

    if (!userId || !basicAuth) {
        window.location.href = "../../login.html";
        return false;
    }

    return true;
}


function getHeaders() {

    return {
        "Authorization": sessionStorage.getItem("basicAuth"),
        "Accept": "application/json",
        "Content-Type": "application/json"
    };
}


// ==========================================
// GEBRUIKER INITIALISEREN
// ==========================================

async function initializeUser() {

    try {

        const response = await fetch(`${API_BASE_URL}/users/me`, {
            method: "GET",
            headers: getHeaders()
        });

        if (!response.ok) {
            throw new Error(
                "Ingelogde gebruiker kon niet worden opgehaald."
            );
        }

        const user = await response.json();

        if (!user.id || !user.rol) {
            throw new Error(
                "Ongeldige gebruikersgegevens ontvangen."
            );
        }

        const userName = user.naam || user.email;

        if (!userName) {
            throw new Error("Gebruikersnaam ontbreekt.");
        }

        sessionStorage.setItem("userId", user.id);
        sessionStorage.setItem("userName", userName);
        sessionStorage.setItem("userEmail", user.email || "");
        sessionStorage.setItem("userRole", user.rol);

        const firstName = userName.split(" ")[0];

        setText("userName", userName);
        setText("userAvatar", firstName.charAt(0).toUpperCase());

        return true;

    } catch (error) {

        console.error(
            "Fout bij ophalen ingelogde gebruiker:",
            error
        );

        window.location.href = "../../login.html";
        return false;
    }
}


// ==========================================
// PAGINA INITIALISEREN
// ==========================================

async function initializePage() {

    const results = await Promise.allSettled([
        loadInitialStockStatus(),
        loadMaterialNeeds(),
        loadMaterialHistory()
    ]);

    results.forEach((result, index) => {

        if (result.status === "rejected") {

            const onderdelen = [
                "eerste voorraad",
                "materiaalbehoefte",
                "materiaalhistoriek"
            ];

            console.error(
                `Fout bij laden van ${onderdelen[index]}:`,
                result.reason
            );
        }
    });
}


// ==========================================
// AFSPRAAKTYPE CONTROLEREN
// ==========================================

function isMaterialPickup(appointment) {

    return [
        "MATERIAAL",
        "MATERIAALOPHALING"
    ].includes(
        String(appointment?.type || "").toUpperCase()
    );
}


// ==========================================
// AFSPRAAKSTATUS CONTROLEREN
// ==========================================

function isPlannedMaterialPickup(appointment) {

    return (
        isMaterialPickup(appointment) &&
        String(appointment?.status || "").toUpperCase() === "GEPLAND" &&
        appointment.datum
    );
}


// ==========================================
// VERPAKKINGSPREVIEWS BEGINVOORRAAD
// ==========================================

function initializePackagePreviews() {

    const fields = [
        ["sensorQuantity", "sensorPackagePreview", 6],
        ["infusionQuantity", "infusionPackagePreview", 10],
        ["reservoirQuantity", "reservoirPackagePreview", 10]
    ];

    fields.forEach(([inputId, previewId, packageSize]) => {

        const input = document.getElementById(inputId);

        if (!input) return;

        updatePackagePreview(
            inputId,
            previewId,
            packageSize
        );

        input.addEventListener("input", () => {

            updatePackagePreview(
                inputId,
                previewId,
                packageSize
            );
        });
    });
}


function updatePackagePreview(inputId, previewId, packageSize) {

    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);

    if (!input || !preview) return;

    const quantity = Math.max(0, Number(input.value) || 0);

    if (quantity === 0) {
        preview.textContent = "0 stuks";
        return;
    }

    const packages = Math.ceil(quantity / packageSize);

    preview.textContent =
        `${quantity} stuks (${packages} ${
            packages === 1 ? "verpakking" : "verpakkingen"
        })`;
}


// ==========================================
// AUTOMATISCHE EERSTE MATERIAALAFHALING
// ==========================================

function initializeInitialPickupPreview() {

    [
        "sensorQuantity",
        "infusionQuantity",
        "reservoirQuantity"
    ].forEach(id => {

        const input = document.getElementById(id);

        if (input) {
            input.addEventListener(
                "input",
                updateInitialPickupPreview
            );
        }
    });

    updateInitialPickupPreview();
}


function updateInitialPickupPreview() {

    const preview =
        document.getElementById("initialPickupPreview");

    if (!preview) return;

    const materials = [
        {
            id: "sensorQuantity",
            naam: "Sensoren",
            dagen: 7
        },
        {
            id: "infusionQuantity",
            naam: "Infusiesets",
            dagen: 3
        },
        {
            id: "reservoirQuantity",
            naam: "Reservoirs",
            dagen: 3
        }
    ];

    const ingevuld = materials.map(material => ({
        ...material,
        aantal: Math.max(
            0,
            Number(
                document.getElementById(material.id)?.value
            ) || 0
        )
    }));

    const kleinsteDekking = Math.min(
        ...ingevuld.map(m => m.aantal * m.dagen)
    );

    const eerstOp = ingevuld.filter(
        m => m.aantal * m.dagen === kleinsteDekking
    );

    const dagenTotOphaling = Math.max(1, kleinsteDekking);

    const datum = new Date();

    datum.setHours(0, 0, 0, 0);
    datum.setDate(datum.getDate() + dagenTotOphaling);

    const datumTekst = datum.toLocaleDateString("nl-BE", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });

    preview.innerHTML = `
        <strong>Automatisch berekende eerste materiaalafhaling</strong>

        <p>
            Geschatte datum:
            <strong>${escapeHTML(datumTekst)}</strong>
        </p>

        <p>
            Beperkende voorraad:
            ${escapeHTML(eerstOp.map(m => m.naam).join(", "))}
        </p>

        <small>
            Dit is een voorstel op basis van je ingevoerde aantallen.
            De afspraak wordt pas aangemaakt wanneer je de beginvoorraad opslaat.
        </small>
    `;
}// ==========================================
// EERSTE VOORRAADSTATUS CONTROLEREN
// GET /api/stocks/user/{userId}
// ==========================================

async function loadInitialStockStatus() {

    const userId = sessionStorage.getItem("userId");

    try {

        const response = await fetch(
            `${API_BASE_URL}/stocks/user/${userId}`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        if (!response.ok) {
            throw new Error(
                "De voorraad kon niet worden opgehaald."
            );
        }

        const stockResponse = await response.json();

        const stocks = Array.isArray(stockResponse)
            ? stockResponse
            : (
                Array.isArray(stockResponse?.content)
                    ? stockResponse.content
                    : []
            );

        const registeredMaterialIds = stocks.map(stock =>
            Number(stock.materialId)
        );

        const initialStockExists = [
            MATERIAL_IDS.SENSOR,
            MATERIAL_IDS.INFUSIESET,
            MATERIAL_IDS.RESERVOIR
        ].every(id => registeredMaterialIds.includes(id));

        const form =
            document.getElementById("initialStockForm");

        const info =
            document.getElementById("initialStockInfo");

        const receiptSection =
            document.getElementById("newReceiptSection");

        if (initialStockExists) {

            if (form) {
                form.style.display = "none";
            }

            if (info) {
                info.style.display = "block";
            }

            if (receiptSection) {
                receiptSection.hidden = false;
            }

        } else {

            if (form) {
                form.style.display = "block";
            }

            if (info) {
                info.style.display = "none";
            }

            if (receiptSection) {
                receiptSection.hidden = true;
            }
        }

    } catch (error) {

        console.error(
            "Fout bij controleren eerste voorraad:",
            error
        );

        showMessage(
            "initialStockMessage",
            "De voorraadstatus kon niet worden gecontroleerd. Probeer de pagina opnieuw te laden.",
            "error"
        );

        throw error;
    }
}


// ==========================================
// EERSTE VOORRAAD REGISTREREN
// POST /api/stocks/initial-registration
// ==========================================

async function registreerEersteVoorraad(event) {

    event.preventDefault();

    const form =
        document.getElementById("initialStockForm");

    const submitButton =
        document.getElementById("initialStockSubmitButton");

    if (!form) return;

    const sensorAantal = Number(
        document.getElementById("sensorQuantity")?.value
    );

    const infusiesetAantal = Number(
        document.getElementById("infusionQuantity")?.value
    );

    const reservoirAantal = Number(
        document.getElementById("reservoirQuantity")?.value
    );

    if (
        !Number.isInteger(sensorAantal) ||
        !Number.isInteger(infusiesetAantal) ||
        !Number.isInteger(reservoirAantal) ||
        sensorAantal < 0 ||
        infusiesetAantal < 0 ||
        reservoirAantal < 0
    ) {

        showMessage(
            "initialStockMessage",
            "Vul geldige aantallen in. Negatieve aantallen zijn niet toegestaan.",
            "error"
        );

        return;
    }

    const requestBody = {
        sensorAantal,
        infusiesetAantal,
        reservoirAantal
    };

    try {

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent =
                "Bezig met registreren...";
        }

        const response = await fetch(
            `${API_BASE_URL}/stocks/initial-registration`,
            {
                method: "POST",
                headers: getHeaders(),
                body: JSON.stringify(requestBody)
            }
        );

        if (!response.ok) {
            throw new Error(
                await getErrorMessage(response)
            );
        }

        showMessage(
            "initialStockMessage",
            "Je eerste voorraad werd succesvol geregistreerd. Je eerste materiaalafhaling werd automatisch ingepland.",
            "success"
        );

        form.reset();

        updatePackagePreview(
            "sensorQuantity",
            "sensorPackagePreview",
            6
        );

        updatePackagePreview(
            "infusionQuantity",
            "infusionPackagePreview",
            10
        );

        updatePackagePreview(
            "reservoirQuantity",
            "reservoirPackagePreview",
            10
        );

        updateInitialPickupPreview();

        await initializePage();

    } catch (error) {

        console.error(
            "Fout bij eerste voorraadregistratie:",
            error
        );

        showMessage(
            "initialStockMessage",
            error.message || "De voorraad kon niet worden geregistreerd.",
            "error"
        );

    } finally {

        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent =
                "Beginvoorraad opslaan";
        }
    }
}


// ==========================================
// EERSTE MATERIAALAFHALINGSDATUM TONEN
// ==========================================

function displayInitialPickupDate(appointments) {

    const dateElement =
        document.getElementById("initialPickupDate");

    if (!dateElement) return;

    const firstPickup = appointments
        .filter(appointment =>
            isMaterialPickup(appointment) &&
            appointment.datum
        )
        .sort((a, b) =>
            String(a.datum).localeCompare(String(b.datum))
        )[0];

    if (firstPickup) {

        dateElement.textContent =
            formatDate(firstPickup.datum);

    } else {

        dateElement.textContent =
            "Nog geen materiaalafhaling gepland";
    }
}


// ==========================================
// ONTVANGST WORDT AUTOMATISCH VERWERKT BIJ OPSLAAN VOLGENDE AFSPRAAK
// Geen aparte ontvangstknop of handmatige aantallen meer.
// ==========================================

function initializeReceiptForm() {
    // De aparte ontvangststap is verwijderd.
}


// ==========================================
// VOLGENDE MATERIAALAFSPRAAK AANMAKEN
// POST /api/appointments/user/{userId}
// ==========================================

async function maakVolgendeMateriaalafspraak(event) {

    event.preventDefault();

    const userId = sessionStorage.getItem("userId");
    const dateInput = document.getElementById("nextAppointmentDate");
    const submitButton = document.getElementById("nextAppointmentSubmitButton");
    const datum = dateInput?.value;

    if (!datum) {
        showMessage("nextAppointmentMessage", "Kies een datum voor je volgende materiaalafhaling.", "error");
        return;
    }

    if (datum <= getLocalDateString()) {
        showMessage("nextAppointmentMessage", "De volgende materiaalafhaling moet in de toekomst liggen.", "error");
        return;
    }

    if (currentPickupToProcess && datum <= currentPickupToProcess.datum) {
        showMessage("nextAppointmentMessage", "De nieuwe afhaaldatum moet na de vorige materiaalafhaling liggen.", "error");
        return;
    }

    // Controleer of de gekozen datum na alle bestaande geplande afhalingen ligt.
    const latestPlannedDate = plannedMaterialAppointments
        .map(appointment => appointment.datum)
        .sort((a, b) => String(b).localeCompare(String(a)))[0];

    if (latestPlannedDate && datum <= latestPlannedDate) {
        showMessage(
            "nextAppointmentMessage",
            `Kies een datum na de bestaande geplande materiaalafhaling van ${formatDate(latestPlannedDate)}.`,
            "error"
        );
        return;
    }

    try {
        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Bezig met opslaan...";
        }

        // Eerst de vorige geplande afhaling automatisch verwerken.
        // Bij nul tekort wordt een lege items-lijst verstuurd; de backend
        // moet dit toelaten en de afspraak alsnog op OPGEHAALD zetten.
        if (currentPickupToProcess) {
            const items = currentPickupNeeds
                .filter(item => Number(item.tekort) > 0)
                .map(item => ({
                    materialId: Number(item.materialId),
                    aantal: Number(item.tekort)
                }));

            const receiptResponse = await fetch(
                `${API_BASE_URL}/stocks/patient/confirm-receipt`,
                {
                    method: "POST",
                    headers: getHeaders(),
                    body: JSON.stringify({
                        appointmentId: Number(currentPickupToProcess.id),
                        items,
                        opmerking: "Automatisch verwerkt bij het plannen van de volgende materiaalafhaling."
                    })
                }
            );

            if (!receiptResponse.ok) {
                throw new Error(await getErrorMessage(receiptResponse));
            }

            // Zodra dit gelukt is, onthouden we dat de vorige afspraak verwerkt is.
            currentPickupToProcess = null;
            currentPickupNeeds = [];
        }

        const appointmentResponse = await fetch(
            `${API_BASE_URL}/appointments/user/${userId}`,
            {
                method: "POST",
                headers: getHeaders(),
                body: JSON.stringify({
                    type: "MATERIAALOPHALING",
                    datum,
                    opmerking: "Volgende materiaalafhaling."
                })
            }
        );

        if (!appointmentResponse.ok) {
            throw new Error(await getErrorMessage(appointmentResponse));
        }

        showMessage(
            "nextAppointmentMessage",
            "De vorige materiaalafhaling is automatisch verwerkt en je volgende afspraak is ingepland.",
            "success"
        );

        const nextSection = document.getElementById("nextAppointmentSection");
        if (nextSection) nextSection.hidden = false;

        await initializePage();

    } catch (error) {
        console.error("Fout bij automatisch verwerken/plannen:", error);
        showMessage(
            "nextAppointmentMessage",
            error.message || "De materiaalafhaling kon niet automatisch worden verwerkt.",
            "error"
        );
    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "Volgende afspraak opslaan";
        }
    }
}// ==========================================
// AFSPRAKEN OPHALEN
// GET /api/appointments/user/{userId}
// ==========================================

async function loadMaterialNeeds() {

    const userId = sessionStorage.getItem("userId");

    try {
        const response = await fetch(
            `${API_BASE_URL}/appointments/user/${userId}`,
            { method: "GET", headers: getHeaders() }
        );

        if (!response.ok) {
            throw new Error("Afspraken konden niet worden opgehaald.");
        }

        const appointments = await response.json();

        if (!Array.isArray(appointments)) {
            throw new Error("De afspraken hebben een onverwacht formaat.");
        }

        displayInitialPickupDate(appointments);

        const today = getLocalDateString();

        plannedMaterialAppointments = appointments
            .filter(isPlannedMaterialPickup)
            .sort((a, b) => String(a.datum).localeCompare(String(b.datum)));

        const planned = plannedMaterialAppointments;

        const duePickup = planned.find(
            appointment => appointment.datum <= today
        );

        const futurePickup = planned.find(
            appointment => appointment.datum > today
        );

        const latestCompleted = appointments
            .filter(appointment =>
                isMaterialPickup(appointment) &&
                String(appointment.status || "").toUpperCase() === "OPGEHAALD"
            )
            .sort((a, b) => String(b.datum).localeCompare(String(a.datum)))[0];

        const nextSection =
            document.getElementById("nextAppointmentSection");

        const nextDateInput =
            document.getElementById("nextAppointmentDate");

        // De sectie blijft zichtbaar.
        if (nextSection) nextSection.hidden = false;

        currentPickupToProcess = null;
        currentPickupNeeds = [];

        if (duePickup) {

            currentPickupToProcess = duePickup;

            if (nextDateInput) {

                const minDate = new Date(`${duePickup.datum}T00:00:00`);
                minDate.setDate(minDate.getDate() + 1);

                nextDateInput.min = [
                    minDate.getFullYear(),
                    String(minDate.getMonth() + 1).padStart(2, "0"),
                    String(minDate.getDate()).padStart(2, "0")
                ].join("-");
            }

            setText(
                "nextMaterialAppointment",
                `Materiaalafhaling: ${formatDate(duePickup.datum)}`
            );

            const needsResponse = await fetch(
                `${API_BASE_URL}/stocks/needs/${userId}?afspraakDatum=${encodeURIComponent(duePickup.datum)}`,
                { method: "GET", headers: getHeaders() }
            );

            if (!needsResponse.ok) {
                throw new Error(await getErrorMessage(needsResponse));
            }

            currentPickupNeeds = await needsResponse.json();

            renderMaterialNeeds(currentPickupNeeds, duePickup.datum);

            showMessage(
                "materialNeedsMessage",
                "Kies je volgende afhaaldatum. De vorige afhaling en voorraad worden automatisch verwerkt wanneer je opslaat.",
                "info"
            );

            return;
        }

        if (futurePickup) {

            // Bestaande afspraak tonen en de datumkiezer beschikbaar houden.
            setText(
                "nextAppointmentCurrentInfo",
                `Er staat al een materiaalafhaling gepland op ${formatDate(futurePickup.datum)}. Kies een latere datum om de daaropvolgende cyclus te plannen. De bestaande afspraak blijft behouden.`
            );

            setText(
                "nextMaterialAppointment",
                `Volgende materiaalafhaling: ${formatDate(futurePickup.datum)}`
            );

            if (nextDateInput) {

                const minDate = new Date(`${futurePickup.datum}T00:00:00`);
                minDate.setDate(minDate.getDate() + 1);

                nextDateInput.min = [
                    minDate.getFullYear(),
                    String(minDate.getMonth() + 1).padStart(2, "0"),
                    String(minDate.getDate()).padStart(2, "0")
                ].join("-");
            }

            clearMessage("materialNeedsMessage");

            await loadNeedsForAppointment(futurePickup.datum, false);

            return;
        }

        if (latestCompleted) {

            if (nextDateInput) {

                const minDate = new Date(`${latestCompleted.datum}T00:00:00`);
                minDate.setDate(minDate.getDate() + 1);

                nextDateInput.min = [
                    minDate.getFullYear(),
                    String(minDate.getMonth() + 1).padStart(2, "0"),
                    String(minDate.getDate()).padStart(2, "0")
                ].join("-");
            }

            setText(
                "nextMaterialAppointment",
                `Laatste materiaalafhaling: ${formatDate(latestCompleted.datum)}`
            );

            renderMaterialNeeds([], null);

            showMessage(
                "materialNeedsMessage",
                "Je vorige materiaalafhaling is afgerond. Kies een datum voor de volgende afspraak.",
                "info"
            );

            return;
        }

        setText(
            "nextMaterialAppointment",
            "Nog geen materiaalafhaling beschikbaar."
        );

        renderMaterialNeeds([], null);

    } catch (error) {

        console.error("Fout bij ophalen materiaalafspraken:", error);

        showMessage(
            "materialNeedsMessage",
            error.message || "De materiaalbehoefte kon niet worden geladen.",
            "error"
        );

        renderMaterialNeeds([], null);

        throw error;
    }
}


// ==========================================
// MATERIAALBEHOEFTE OPHALEN
// GET /api/stocks/needs/{userId}?afspraakDatum={datum}
// ==========================================

async function loadNeedsForAppointment(afspraakDatum) {

    const userId = sessionStorage.getItem("userId");

    try {

        const response = await fetch(
            `${API_BASE_URL}/stocks/needs/${userId}?afspraakDatum=${encodeURIComponent(afspraakDatum)}`,
            { method: "GET", headers: getHeaders() }
        );

        if (!response.ok) {
            throw new Error(await getErrorMessage(response));
        }

        const needs = await response.json();

        if (!Array.isArray(needs)) {
            throw new Error("De materiaalbehoefte heeft een onverwacht formaat.");
        }

        renderMaterialNeeds(needs, afspraakDatum);

    } catch (error) {

        console.error("Fout bij ophalen materiaalbehoefte:", error);

        showMessage(
            "materialNeedsMessage",
            error.message || "De materiaalbehoefte kon niet worden berekend.",
            "error"
        );

        renderMaterialNeeds([], afspraakDatum);

        throw error;
    }
}


// ==========================================
// MATERIAALBEHOEFTE WEERGEVEN
// ==========================================

function renderMaterialNeeds(needs, afspraakDatum) {

    const tableBody =
        document.getElementById("materialNeedsTableBody");

    if (!tableBody) return;

    tableBody.innerHTML = "";

    if (!Array.isArray(needs) || needs.length === 0) {

        tableBody.innerHTML = `
            <tr>
                <td colspan="4">
                    Geen materiaalbehoefte beschikbaar.
                </td>
            </tr>
        `;

        return;
    }

    // Periode ophalen uit de backend-response.
    const periodeStart = needs[0].periodeStart;
    const periodeEinde = needs[0].periodeEinde;

    if (periodeStart && periodeEinde) {

        const periodRow = document.createElement("tr");
        const periodCell = document.createElement("td");

        periodCell.colSpan = 4;
        periodCell.textContent =
            `Materiaalbehoefte van ${formatDate(periodeStart)} tot en met ${formatDate(periodeEinde)}`;

        periodCell.style.fontWeight = "600";

        periodRow.appendChild(periodCell);
        tableBody.appendChild(periodRow);
    }

    needs.forEach(item => {

        const materialName =
            item.materialNaam || "Materiaal";

        const benodigd =
            Number(item.benodigd) || 0;

        const voorraadValue =
            item.voorraadVoorPeriode ??
            item.huidigeVoorraad ??
            item.voorraad;

        const tekortValue = item.tekort;

        const voorraadText =
            voorraadValue === null || voorraadValue === undefined
                ? "--"
                : `${Number(voorraadValue)} stuks`;

        const tekortText =
            tekortValue === null || tekortValue === undefined
                ? "--"
                : `${Number(tekortValue)} stuks`;

        const row = document.createElement("tr");

        [
            materialName,
            `${benodigd} stuks`,
            voorraadText,
            tekortText
        ].forEach(value => {

            const cell = document.createElement("td");
            cell.textContent = value;

            row.appendChild(cell);
        });

        tableBody.appendChild(row);
    });
}


// ==========================================
// ACTIVITEITEN EN ONTVANGSTGESCHIEDENIS
// ==========================================

async function loadMaterialHistory() {

    const userId = sessionStorage.getItem("userId");

    const historyContainer =
        document.getElementById("materialHistoryList");

    if (!historyContainer) return;

    try {

        const [
            movementResponse,
            defectResponse,
            appointmentResponse
        ] = await Promise.all([

            fetch(`${API_BASE_URL}/stock-movements/user/${userId}`, {
                method: "GET",
                headers: getHeaders()
            }),

            fetch(`${API_BASE_URL}/defect-reports/patient/${userId}`, {
                method: "GET",
                headers: getHeaders()
            }),

            fetch(`${API_BASE_URL}/appointments/user/${userId}`, {
                method: "GET",
                headers: getHeaders()
            })
        ]);

        if (!movementResponse.ok) {
            throw new Error(
                "De voorraadgeschiedenis kon niet worden opgehaald."
            );
        }

        const movements = await movementResponse.json();

        let defectReports = [];

        if (defectResponse.ok) {
            const result = await defectResponse.json();
            defectReports = Array.isArray(result) ? result : [];
        }

        let appointments = [];

        if (appointmentResponse.ok) {
            const result = await appointmentResponse.json();
            appointments = Array.isArray(result) ? result : [];
        }

        const activities = [];
        const movementGroups = new Map();

        (Array.isArray(movements) ? movements : []).forEach(movement => {

            const type = String(movement.type || "").toUpperCase();
            const date = movement.datum || movement.createdAt;

            if (!date) return;

            const key = `${String(date).slice(0, 10)}_${type}`;

            if (!movementGroups.has(key)) {

                movementGroups.set(key, {
                    datum: date,
                    type,
                    materialen: [],
                    opmerkingen: []
                });
            }

            const group = movementGroups.get(key);

            const materialName =
                movement.materialNaam ||
                movement.material?.naam ||
                "Materiaal";

            group.materialen.push(
                `${materialName}: ${Number(movement.aantal) || 0} stuks`
            );

            if (
                movement.opmerking &&
                !group.opmerkingen.includes(movement.opmerking)
            ) {
                group.opmerkingen.push(movement.opmerking);
            }
        });

        // Meldingen van de zorgverlener weergeven.
        displayProviderNotifications(
            Array.from(movementGroups.values())
                .filter(group => group.type === "OVERDRACHT"),
            appointments
        );

        movementGroups.forEach(group => {

            const labels = {
                BEGINVOORRAAD: "Eerste voorraadregistratie",
                ONTVANGST: "Materiaal ontvangen",
                OVERDRACHT: "Materiaal overgedragen"
            };

            const statuses = {
                BEGINVOORRAAD: "Geregistreerd",
                ONTVANGST: "Ontvangen",
                OVERDRACHT: "Overgedragen"
            };

            activities.push({
                datum: group.datum,
                titel: labels[group.type] ||
                    group.type ||
                    "Materiaalactiviteit",
                status: statuses[group.type] || "Geregistreerd",
                statusClass: "completed",
                details: [
                    ...group.materialen,
                    ...group.opmerkingen
                ]
            });
        });

        defectReports.forEach(report => {

            const date = report.defectdatum || report.datum;

            if (!date) return;

            activities.push({
                datum: date,
                titel: "Defect materiaal gemeld",
                status: report.status
                    ? translateHistoryStatus(report.status)
                    : "Gemeld",
                statusClass: "warning",
                details: [
                    report.materialNaam || "Sensoren",
                    `Serienummer: ${report.serienummer || "-"}`,
                    `Reden: ${report.reden || "-"}`
                ]
            });
        });

        // Geplande en geannuleerde afspraken tonen.
        // Effectieve afhalingen verschijnen via de voorraadbewegingen.

        appointments
            .filter(appointment =>
                isMaterialPickup(appointment) &&
                ["GEPLAND", "GEANNULEERD"].includes(
                    String(appointment.status || "").toUpperCase()
                )
            )
            .forEach(appointment => {

                if (!appointment.datum) return;

                const planned =
                    String(appointment.status).toUpperCase() === "GEPLAND";

                activities.push({
                    datum: appointment.datum,
                    titel: planned
                        ? "Materiaalafhaling gepland"
                        : "Materiaalafhaling geannuleerd",
                    status: planned ? "Gepland" : "Geannuleerd",
                    statusClass: planned ? "" : "cancelled",
                    details: [
                        planned
                            ? "De verwachte materiaalbehoefte wordt berekend op basis van deze afspraak."
                            : "Deze materiaalafhaling gaat niet door."
                    ]
                });
            });

        activities.sort((a, b) =>
            new Date(b.datum).getTime() - new Date(a.datum).getTime()
        );

        displayMaterialHistory(activities);

    } catch (error) {

        console.error(
            "Fout bij ophalen materiaalhistoriek:",
            error
        );

        historyContainer.innerHTML = `
            <div class="empty-state">
                <p>De materiaalhistoriek kon niet worden geladen.</p>
            </div>
        `;

        showMessage(
            "materialHistoryMessage",
            error.message || "De materiaalhistoriek kon niet worden geladen.",
            "error"
        );
    }
}// ==========================================
// BERICHTEN VAN DE ZORGVERLENER WEERGEVEN
// ==========================================

function displayProviderNotifications(transfers, appointments) {

    const container =
        document.getElementById("providerNotificationsList");

    if (!container) return;

    container.innerHTML = "";

    if (!Array.isArray(transfers) || transfers.length === 0) {

        container.innerHTML = `
            <div class="empty-state">
                <p>Je hebt nog geen berichten over materiaaloverdracht ontvangen.</p>
            </div>
        `;

        return;
    }

    transfers
        .sort((a, b) =>
            new Date(b.datum).getTime() - new Date(a.datum).getTime()
        )
        .forEach(transfer => {

            const item = document.createElement("article");
            item.className = "provider-notification-item";

            const icon = document.createElement("span");
            icon.className = "provider-notification-icon";
            icon.textContent = "✓";
            icon.setAttribute("aria-hidden", "true");

            const content = document.createElement("div");
            content.className = "provider-notification-content";

            const heading = document.createElement("div");
            heading.className = "provider-notification-heading";

            const title = document.createElement("strong");
            title.textContent = "Materiaal aan jou meegegeven";

            const status = document.createElement("span");
            status.className = "provider-notification-status";
            status.textContent = "Meegegeven";

            heading.appendChild(title);
            heading.appendChild(status);

            const date = document.createElement("span");
            date.className = "provider-notification-date";
            date.textContent = formatHistoryDate(transfer.datum);

            const details = document.createElement("div");
            details.className = "provider-notification-details";

            transfer.materialen.forEach(material => {

                const line = document.createElement("span");
                line.textContent = material;

                details.appendChild(line);
            });

            // De eerstvolgende geplande materiaalafhaling bepaalt tot wanneer
            // deze overdracht volgens de planning bedoeld is te volstaan.
            const nextPickup = (Array.isArray(appointments) ? appointments : [])
                .filter(appointment =>
                    isMaterialPickup(appointment) &&
                    String(appointment.status || "").toUpperCase() === "GEPLAND" &&
                    appointment.datum &&
                    String(appointment.datum).slice(0, 10) > String(transfer.datum).slice(0, 10)
                )
                .sort((a, b) =>
                    String(a.datum).localeCompare(String(b.datum))
                )[0];

            const coverage = document.createElement("span");
            coverage.className = "provider-notification-coverage";
            coverage.textContent = nextPickup
                ? `Gedekt tot en met: ${formatDate(nextPickup.datum)}`
                : "Einddatum dekking nog niet bekend: er is nog geen volgende materiaalafhaling gepland.";

            content.appendChild(heading);
            content.appendChild(date);
            content.appendChild(details);
            content.appendChild(coverage);

            if (transfer.opmerkingen.length > 0) {

                const message = document.createElement("p");
                message.className = "provider-notification-message";
                message.textContent = transfer.opmerkingen.join(" ");

                content.appendChild(message);
            }

            item.appendChild(icon);
            item.appendChild(content);

            container.appendChild(item);
        });
}


// ==========================================
// ACTIVITEITEN WEERGEVEN
// ==========================================

function displayMaterialHistory(activities) {

    const container =
        document.getElementById("materialHistoryList");

    if (!container) return;

    container.innerHTML = "";

    if (!Array.isArray(activities) || activities.length === 0) {

        container.innerHTML = `
            <div class="empty-state">
                <p>Er zijn nog geen materiaalactiviteiten geregistreerd.</p>
            </div>
        `;

        return;
    }

    activities.forEach(activity => {

        const item = document.createElement("article");
        item.className = "material-history-item";

        const marker = document.createElement("span");
        marker.className = "material-history-marker";

        const content = document.createElement("div");

        const heading = document.createElement("div");
        heading.className = "material-history-heading";

        const title = document.createElement("strong");

        title.textContent =
            `${formatHistoryDate(activity.datum)} – ${activity.titel}`;

        const status = document.createElement("span");

        status.className =
            `material-history-status ${activity.statusClass || ""}`.trim();

        status.textContent =
            activity.status || "Geregistreerd";

        heading.appendChild(title);
        heading.appendChild(status);

        const details = document.createElement("div");
        details.className = "material-history-details";

        (activity.details || []).forEach(detail => {

            const line = document.createElement("span");
            line.textContent = detail;

            details.appendChild(line);
        });

        content.appendChild(heading);
        content.appendChild(details);

        item.appendChild(marker);
        item.appendChild(content);

        container.appendChild(item);
    });
}


// ==========================================
// DATUM ACTIVITEITEN
// ==========================================

function formatHistoryDate(value) {

    if (!value) return "--";

    return formatDate(String(value).slice(0, 10));
}


// ==========================================
// STATUS DEFECTMELDING VERTALEN
// ==========================================

function translateHistoryStatus(status) {

    const statuses = {
        NIEUW: "Gemeld",
        IN_BEHANDELING: "In behandeling",
        AFGEHANDELD: "Afgehandeld",
        OPGELOST: "Opgelost",
        GEANNULEERD: "Geannuleerd"
    };

    return statuses[String(status || "").toUpperCase()] ||
        String(status || "Gemeld");
}


// ==========================================
// DATUM HULPFUNCTIES
// ==========================================

function getLocalDateString() {

    const today = new Date();

    const localDate = new Date(
        today.getTime() -
        today.getTimezoneOffset() * 60000
    );

    return localDate.toISOString().split("T")[0];
}


function formatDate(dateString) {

    if (!dateString) return "--";

    const date = new Date(
        dateString + "T00:00:00"
    );

    return date.toLocaleDateString("nl-BE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });
}


// ==========================================
// ALGEMENE HULPFUNCTIES
// ==========================================

function setText(elementId, value) {

    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }
}


function clearMessage(elementId) {

    const element = document.getElementById(elementId);

    if (!element) return;

    element.textContent = "";
    element.style.display = "none";

    element.classList.remove(
        "message-success",
        "message-error",
        "message-info"
    );
}


function showMessage(elementId, message, type) {

    const element = document.getElementById(elementId);

    if (!element) return;

    element.textContent = message;
    element.style.display = "block";

    element.classList.remove(
        "message-success",
        "message-error",
        "message-info"
    );

    if (type) {
        element.classList.add(`message-${type}`);
    }
}


async function getErrorMessage(response) {

    try {

        const data = await response.json();

        return data.message ||
            data.error ||
            "Er is iets misgelopen. Probeer opnieuw.";

    } catch {

        return "Er is iets misgelopen. Probeer opnieuw.";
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