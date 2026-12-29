const API_BASE = "http://localhost:8080/api";

const MATERIALS = [
    { id: 1, name: "Sensoren", packageSize: 6 },
    { id: 2, name: "Infusiesets", packageSize: 10 },
    { id: 3, name: "Reservoirs", packageSize: 10 }
];

let patients = [];
let generalStock = [];
let appointments = [];
let materialNeeds = [];

let selectedMaterials = new Map();
let selectedAppointment = null;
let isSubmitting = false;


// ==========================================
// PAGINA INITIALISEREN
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    if (!controleerAuthenticatie()) return;

    if (sessionStorage.getItem("userRole") !== "CAREGIVER") {
        window.location.href = "../../login.html";
        return;
    }

    initialiseerIconen();
    koppelEventListeners();

    try {
        await laadZorgverlener();
        await laadPatienten();
        await laadAlgemeneVoorraad();

    } catch (error) {
        console.error(error);
        toonMelding(error.message, "error");
    }

});


// ==========================================
// AUTHENTICATIE
// ==========================================

function controleerAuthenticatie() {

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
// API REQUEST
// ==========================================

async function apiRequest(endpoint, options = {}) {

    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers: {
            ...getHeaders(),
            ...options.headers
        }
    });

    if (response.status === 401 || response.status === 403) {
        throw new Error("Je hebt geen toegang tot deze actie.");
    }

    if (!response.ok) {

        let message = `Er is een fout opgetreden (${response.status}).`;

        try {
            const error = await response.json();

            message =
                error.message ||
                error.error ||
                message;

        } catch {
            // Geen JSON-foutbericht.
        }

        throw new Error(message);
    }

    if (response.status === 204) {
        return null;
    }

    const contentType = response.headers.get("content-type");

    if (contentType && contentType.includes("application/json")) {
        return await response.json();
    }

    return null;

}


// ==========================================
// LUCIDE ICONEN
// ==========================================

function initialiseerIconen() {

    if (window.lucide) {
        window.lucide.createIcons();
    }

}


// ==========================================
// EVENT LISTENERS
// ==========================================

function koppelEventListeners() {

    const patientSelect =
        document.getElementById("patientSelect");

    patientSelect.addEventListener("change", handlePatientChange);


    document.querySelectorAll(".material-checkbox")
        .forEach(checkbox => {

            checkbox.addEventListener("change", handleMaterialSelection);

        });


    // De hoeveelheid is automatisch berekend en kan niet handmatig gewijzigd worden.
    document.querySelectorAll(".material-quantity")
        .forEach(input => input.readOnly = true);


    document.getElementById("submitTransferButton")
        .addEventListener("click", voerOverdrachtUit);


    document.getElementById("resetTransferButton")
        .addEventListener("click", resetTransfer);

}


// ==========================================
// ZORGVERLENER OPHALEN
// GET /api/users/me
// ==========================================

async function laadZorgverlener() {

    const caregiver = await apiRequest("/users/me");

    const nameElement =
        document.getElementById("caregiverName");

    if (!nameElement || !caregiver) return;

    const name = [
        caregiver.voornaam,
        caregiver.achternaam
    ].filter(Boolean).join(" ");

    nameElement.textContent =
        name ||
        caregiver.naam ||
        caregiver.email ||
        "Zorgverlener";

}


// ==========================================
// PATIËNTEN OPHALEN
// GET /api/users/patients
// ==========================================

async function laadPatienten() {

    patients = await apiRequest("/users/patients");

    const select =
        document.getElementById("patientSelect");

    select.innerHTML = `
        <option value="">Selecteer een patiënt</option>
    `;

    if (!Array.isArray(patients)) {
        throw new Error("Ongeldige patiëntenlijst ontvangen.");
    }

    patients.forEach(patient => {

        const option = document.createElement("option");

        option.value = patient.id;
        option.textContent = getPatientName(patient);

        select.appendChild(option);

    });

}


function getPatientName(patient) {

    const fullName = [
        patient.voornaam,
        patient.achternaam
    ].filter(Boolean).join(" ");

    return fullName ||
        patient.naam ||
        patient.email ||
        `Patiënt ${patient.id}`;

}


// ==========================================
// ALGEMENE VOORRAAD OPHALEN
// GET /api/stocks/general
// ==========================================

async function laadAlgemeneVoorraad() {

    generalStock = await apiRequest("/stocks/general");

    if (!Array.isArray(generalStock)) {
        throw new Error("De algemene voorraad kon niet worden ingelezen.");
    }

    MATERIALS.forEach(material => {

        const available = getAvailableStock(material.id);

        setText(`available-${material.id}`, available);

        updateRemainingStock(material.id);

    });

}


// ==========================================
// BESCHIKBARE VOORRAAD OPHALEN
// ==========================================

function getAvailableStock(materialId) {

    const stock = generalStock.find(item =>
        Number(item.materialId) === materialId
    );

    return stock ? Number(stock.aantal) || 0 : 0;

}


// ==========================================
// PATIËNT SELECTEREN
// ==========================================

async function handlePatientChange() {

    const patientId =
        document.getElementById("patientSelect").value;

    const patientInfo =
        document.getElementById("patientInfo");

    const patientName =
        document.getElementById("selectedPatientName");

    materialNeeds = [];
    appointments = [];
    selectedAppointment = null;

    resetMaterialSelection();

    renderMaterialNeeds([]);
    renderNextAppointment(null);

    if (!patientId) {

        patientInfo.hidden = true;

        updateTransferSummary();

        return;
    }

    const patient = patients.find(item =>
        String(item.id) === String(patientId)
    );

    if (!patient) return;

    patientName.textContent = getPatientName(patient);
    patientInfo.hidden = false;

    updateTransferSummary();

    try {

        await laadPatientAfspraken(patientId);

    } catch (error) {

        console.error("Fout bij ophalen patiëntgegevens:", error);

        renderNextAppointment(null);
        renderMaterialNeeds([]);

        toonMelding(
            "De afspraken of materiaalbehoefte konden niet worden geladen.",
            "error"
        );

    }

}


// ==========================================
// PATIËNTAFSPRAKEN OPHALEN
// GET /api/appointments/user/{userId}
// ==========================================

async function laadPatientAfspraken(patientId) {

    appointments = await apiRequest(
        `/appointments/user/${patientId}`
    );

    if (!Array.isArray(appointments)) {
        throw new Error("Ongeldige afspraken ontvangen.");
    }

    const today = getLocalDate();

    const nextAppointment = appointments
        .filter(appointment => {

            return (
                appointment.type === "MATERIAALOPHALING" &&
                ["GEPLAND", "GEDEELTELIJK_OVERGEDRAGEN"].includes(appointment.status) &&
                appointment.datum &&
                appointment.datum >= today
            );

        })
        .sort((a, b) =>
            a.datum.localeCompare(b.datum)
        )[0] || null;

    selectedAppointment = nextAppointment;

    renderNextAppointment(nextAppointment);

    if (nextAppointment) {

        await laadMateriaalbehoefte(
            patientId,
            nextAppointment.datum
        );

    } else {

        renderMaterialNeeds([]);

        toonMelding(
            "Er is geen openstaande materiaalafhaling voor deze patiënt. De materiaalbehoefte kan niet worden berekend.",
            "info"
        );

    }

}
// ==========================================
// VOLGENDE MATERIAALAFSPRAAK WEERGEVEN
// ==========================================

function renderNextAppointment(appointment) {

    const container =
        document.getElementById("nextMaterialAppointment");

    if (!container) return;

    if (!appointment) {

        container.innerHTML = `
            <strong>Geen geplande materiaalafspraak</strong>
            <span>Er is momenteel geen toekomstige materiaalafhaling gepland.</span>
        `;

        return;
    }

    const date = formatDate(appointment.datum);

    const time = appointment.tijd
        ? ` om ${appointment.tijd}`
        : "";

    const statusLabel =
        appointment.status === "GEDEELTELIJK_OVERGEDRAGEN"
            ? "Gedeeltelijke overdracht – resterend materiaal"
            : "Materiaal ophalen";

    container.innerHTML = `
        <strong>
            ${escapeHTML(date)}${escapeHTML(time)}
        </strong>

        <span>
            ${escapeHTML(statusLabel)}
        </span>
    `;

}


// ==========================================
// MATERIAALBEHOEFTE OPHALEN
// GET /api/stocks/needs/{userId}?afspraakDatum=...
// ==========================================

async function laadMateriaalbehoefte(patientId, afspraakDatum) {

    const endpoint =
        `/stocks/needs/${patientId}?afspraakDatum=${encodeURIComponent(afspraakDatum)}`;

    materialNeeds = await apiRequest(endpoint);

    if (!Array.isArray(materialNeeds)) {
        throw new Error("Ongeldige materiaalbehoefte ontvangen.");
    }

    renderMaterialNeeds(materialNeeds);

}


// ==========================================
// MATERIAALBEHOEFTE WEERGEVEN
// ==========================================

function renderMaterialNeeds(needs) {

    const container =
        document.getElementById("materialNeedInfo");

    if (!container) return;

    if (!Array.isArray(needs) || needs.length === 0) {

        container.innerHTML = `
            <div class="need-empty">
                <i data-lucide="info"></i>
                <span>Geen berekende materiaalbehoefte beschikbaar.</span>
            </div>
        `;

        initialiseerIconen();

        return;
    }

    const icons = {
        1: "radio-tower",
        2: "syringe",
        3: "flask-conical"
    };

    const materials = needs.filter(item =>
        MATERIALS.some(material =>
            material.id === Number(item.materialId)
        )
    );

    container.innerHTML = materials.map(item => {

        const id = Number(item.materialId);

        const material = MATERIALS.find(
            entry => entry.id === id
        );

        const name = material
            ? material.name
            : item.materialNaam;

        const benodigd = Number(item.benodigd) || 0;
        const voorraad = Number(item.voorraad) || 0;
        const tekort = Math.max(
            0,
            Number(item.tekort) || 0
        );

        return `
            <div class="need-item">

                <i data-lucide="${icons[id] || "package"}"></i>

                <div class="need-item-info">
                    <strong>${escapeHTML(name)}</strong>

                    <small>
                        Nodig: ${benodigd} stuks
                    </small>

                    <small>
                        Patiëntenvoorraad: ${voorraad} stuks
                    </small>

                    <small>
                        Tekort: ${tekort} stuks
                    </small>
                </div>

            </div>
        `;

    }).join("");

    initialiseerIconen();

}


// ==========================================
// AUTOMATISCH BEREKEND AANTAL OPHALEN
// ==========================================

function getRemainingNeed(materialId) {

    const need = materialNeeds.find(item =>
        Number(item.materialId) === Number(materialId)
    );

    // De zorgverlener geeft het automatisch berekende aantal benodigd mee.
    return need
        ? Math.max(0, Number(need.benodigd) || 0)
        : 0;

}


// ==========================================
// MATERIAAL SELECTEREN
// ==========================================

function handleMaterialSelection(event) {

    const materialId = Number(event.target.value);
    const input = document.getElementById(`quantity-${materialId}`);

    if (event.target.checked) {

        if (!selectedAppointment) {
            event.target.checked = false;

            toonMelding(
                "Selecteer eerst een patiënt met een geplande materiaalafspraak.",
                "error"
            );

            return;
        }

        const calculatedQuantity = getRemainingNeed(materialId);
        const available = getAvailableStock(materialId);

        if (calculatedQuantity < 1) {
            event.target.checked = false;

            toonMelding(
                "Voor dit materiaal is geen automatisch aantal berekend.",
                "info"
            );

            return;
        }

        if (available < calculatedQuantity) {
            event.target.checked = false;

            toonMelding(
                `Onvoldoende algemene voorraad. Nodig: ${calculatedQuantity}, beschikbaar: ${available}.`,
                "error"
            );

            return;
        }

        selectedMaterials.set(materialId, calculatedQuantity);

        input.value = calculatedQuantity;
        input.disabled = false;
        input.readOnly = true;

    } else {

        selectedMaterials.delete(materialId);

        input.value = 0;
        input.disabled = true;

    }

    updateRemainingStock(materialId);
    updateTransferSummary();

}


// ==========================================
// RESTERENDE VOORRAAD
// ==========================================

function updateRemainingStock(materialId) {

    const available = getAvailableStock(materialId);

    const selected =
        selectedMaterials.get(materialId) || 0;

    const remaining = Math.max(
        0,
        available - selected
    );

    setText(`remaining-${materialId}`, remaining);

}


// ==========================================
// OVERDRACHTSSAMENVATTING
// ==========================================

function updateTransferSummary() {

    const summary =
        document.getElementById("transferSummary");

    const submitButton =
        document.getElementById("submitTransferButton");

    const patientId =
        document.getElementById("patientSelect").value;

    if (selectedMaterials.size === 0) {

        summary.innerHTML = `
            <p>Nog geen materialen geselecteerd.</p>
        `;

        submitButton.disabled = true;

        return;
    }

    const rows = [];

    selectedMaterials.forEach((quantity, materialId) => {

        const material = MATERIALS.find(
            item => item.id === materialId
        );

        if (!material) return;

        rows.push(`
            <div class="summary-row">

                <span>${escapeHTML(material.name)}</span>

                <strong>${quantity} stuks</strong>

            </div>
        `);

    });

    summary.innerHTML = `
        <div class="summary-list">
            ${rows.join("")}
        </div>
    `;

    submitButton.disabled =
        !patientId ||
        !selectedAppointment ||
        selectedMaterials.size === 0 ||
        isSubmitting;

}
// ==========================================
// HOEVEELHEID VERHOGEN / VERLAGEN
// ==========================================

function wijzigHoeveelheid(materialId, action) {

    const checkbox = document.querySelector(
        `.material-checkbox[value="${materialId}"]`
    );

    if (!checkbox || !checkbox.checked) return;

    const current =
        selectedMaterials.get(materialId) || 0;

    const available = Math.min(
        getAvailableStock(materialId),
        getRemainingNeed(materialId)
    );

    let quantity = current;

    if (action === "increase") {
        quantity++;
    }

    if (action === "decrease") {
        quantity--;
    }

    quantity = Math.max(
        0,
        Math.min(quantity, available)
    );

    const input =
        document.getElementById(`quantity-${materialId}`);

    if (quantity === 0) {

        checkbox.checked = false;

        selectedMaterials.delete(materialId);

        input.disabled = true;

    } else {

        selectedMaterials.set(materialId, quantity);

    }

    input.value = quantity;

    updateRemainingStock(materialId);
    updateTransferSummary();

}


// ==========================================
// MANUELE HOEVEELHEID INVOEREN
// ==========================================

function handleQuantityInput(input) {

    const materialId = Number(input.dataset.materialId);

    const checkbox = document.querySelector(
        `.material-checkbox[value="${materialId}"]`
    );

    if (!checkbox || !checkbox.checked) return;

    if (input.value === "") return;

    let quantity = Number(input.value);

    if (!Number.isInteger(quantity) || quantity < 0) {
        quantity = 0;
    }

    const available = Math.min(
        getAvailableStock(materialId),
        getRemainingNeed(materialId)
    );

    quantity = Math.min(quantity, available);

    if (quantity > 0) {

        selectedMaterials.set(materialId, quantity);

    } else {

        selectedMaterials.delete(materialId);

    }

    updateRemainingStock(materialId);
    updateTransferSummary();

}


function handleQuantityChange(input) {

    const materialId = Number(input.dataset.materialId);

    const checkbox = document.querySelector(
        `.material-checkbox[value="${materialId}"]`
    );

    if (!checkbox || !checkbox.checked) {
        input.value = 0;
        return;
    }

    let quantity = Number(input.value);

    if (!Number.isInteger(quantity) || quantity <= 0) {

        checkbox.checked = false;

        selectedMaterials.delete(materialId);

        input.value = 0;
        input.disabled = true;

    } else {

        const available = Math.min(
            getAvailableStock(materialId),
            getRemainingNeed(materialId)
        );

        quantity = Math.min(quantity, available);

        if (quantity <= 0) {

            checkbox.checked = false;
            selectedMaterials.delete(materialId);
            input.disabled = true;

        } else {

            selectedMaterials.set(materialId, quantity);

        }

        input.value = quantity;

    }

    updateRemainingStock(materialId);
    updateTransferSummary();

}
// ==========================================
// OVERDRACHT UITVOEREN
// POST /api/stocks/transfer/batch
// ==========================================

async function voerOverdrachtUit() {

    if (isSubmitting) return;

    const patientId =
        document.getElementById("patientSelect").value;

    if (!patientId) {

        toonMelding(
            "Selecteer eerst een patiënt.",
            "error"
        );

        return;
    }

    if (!selectedAppointment || !selectedAppointment.id) {

        toonMelding(
            "Er is geen geplande materiaalafspraak geselecteerd.",
            "error"
        );

        return;
    }

    if (!["GEPLAND", "GEDEELTELIJK_OVERGEDRAGEN"].includes(
        selectedAppointment.status
    )) {

        toonMelding(
            "Deze materiaalafspraak is al verwerkt. Selecteer een andere afspraak.",
            "error"
        );

        return;
    }

    if (selectedMaterials.size === 0) {

        toonMelding(
            "Selecteer minstens één materiaal.",
            "error"
        );

        return;
    }

    const items = [];

    for (const [materialId, quantity] of selectedMaterials.entries()) {

        const available = getAvailableStock(materialId);
        const berekendAantal = getRemainingNeed(materialId);

        if (!Number.isInteger(quantity) || quantity <= 0) {

            toonMelding(
                "Controleer de ingevoerde hoeveelheden.",
                "error"
            );

            return;
        }

        if (quantity !== berekendAantal || quantity > available) {

            toonMelding(
                "Het automatisch berekende aantal is niet meer beschikbaar. Vernieuw de materiaalbehoefte.",
                "error"
            );

            return;
        }

        items.push({
            materialId: materialId,
            aantal: quantity
        });

    }

    const opmerking =
        document.getElementById("transferNote").value.trim();

    const requestBody = {
        patientId: Number(patientId),
        appointmentId: Number(selectedAppointment.id),
        items: items,
        opmerking: opmerking || null
    };

    const button =
        document.getElementById("submitTransferButton");

    isSubmitting = true;

    button.disabled = true;

    button.innerHTML = `
        <i data-lucide="loader-circle"></i>
        Bezig met toewijzen...
    `;

    initialiseerIconen();

    try {

        await apiRequest("/stocks/transfer/batch", {
            method: "POST",
            body: JSON.stringify(requestBody)
        });

        toonMelding(
            "De materiaaloverdracht is succesvol verwerkt. De resterende behoefte wordt bijgewerkt.",
            "success"
        );

        resetMaterialSelection();

        document.getElementById("transferNote").value = "";

        await laadAlgemeneVoorraad();

        // Bij een gedeeltelijke overdracht blijft dezelfde afspraak zichtbaar.
        // Bij een volledige overdracht wordt de volgende geplande afspraak geladen.
        await laadPatientAfspraken(patientId);

    } catch (error) {

        console.error("Overdracht mislukt:", error);

        toonMelding(
            error.message || "De materiaaloverdracht is mislukt.",
            "error"
        );

    } finally {

        isSubmitting = false;

        button.innerHTML = `
            <i data-lucide="package-check"></i>
            Toewijzen
        `;

        initialiseerIconen();

        updateTransferSummary();

    }

}
// ==========================================
// MATERIAALSELECTIE WISSEN
// ==========================================

function resetMaterialSelection() {

    selectedMaterials.clear();

    document.querySelectorAll(".material-checkbox")
        .forEach(checkbox => {
            checkbox.checked = false;
        });

    document.querySelectorAll(".material-quantity")
        .forEach(input => {

            input.value = 0;
            input.disabled = true;

        });

    MATERIALS.forEach(material => {
        updateRemainingStock(material.id);
    });

    updateTransferSummary();

}


// ==========================================
// VOLLEDIG FORMULIER WISSEN
// ==========================================

function resetTransfer() {

    document.getElementById("patientSelect").value = "";

    document.getElementById("patientInfo").hidden = true;

    document.getElementById("selectedPatientName").textContent = "";

    document.getElementById("transferNote").value = "";

    materialNeeds = [];
    appointments = [];
    selectedAppointment = null;

    renderMaterialNeeds([]);
    renderNextAppointment(null);

    resetMaterialSelection();

    toonMelding(
        "Het formulier is leeggemaakt.",
        "success"
    );

}


// ==========================================
// MELDINGEN
// ==========================================

function toonMelding(message, type) {

    const element =
        document.getElementById("transferMessage");

    if (!element) return;

    element.textContent = message;
    element.className = type;

}


// ==========================================
// HULPFUNCTIES
// ==========================================

function setText(elementId, value) {

    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }

}


function getLocalDate() {

    const date = new Date();

    const year = date.getFullYear();

    const month = String(date.getMonth() + 1).padStart(2, "0");

    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;

}


function formatDate(dateString) {

    if (!dateString) return "Onbekende datum";

    const parts = dateString.split("-");

    if (parts.length !== 3) return dateString;

    return `${parts[2]}/${parts[1]}/${parts[0]}`;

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