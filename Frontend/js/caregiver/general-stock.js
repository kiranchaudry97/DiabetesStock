
const API_BASE_URL = "http://localhost:8080/api";

const MIN_PACKAGES = 5;
const MIN_LOOSE_SENSORS = 5;
const LOOSE_SENSOR_MATERIAL_ID = 4;

let generalStock = [];
let caregiverId = null;
let isUpdating = false;


// ==========================================
// PAGINA INITIALISEREN
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
    if (!checkAuthentication()) return;

    setupLogout();
    setupRefresh();

    const userInitialized = await initializeUser();

    if (!userInitialized) return;

    await loadGeneralStock();
});


// ==========================================
// AUTHENTICATIE CONTROLEREN
// ==========================================

function checkAuthentication() {
    const basicAuth = sessionStorage.getItem("basicAuth");
    const userRole = sessionStorage.getItem("userRole");

    if (!basicAuth || userRole !== "CAREGIVER") {
        redirectToLogin();
        return false;
    }

    return true;
}


// ==========================================
// HTTP HEADERS
// ==========================================

function getHeaders() {
    return {
        "Authorization": sessionStorage.getItem("basicAuth"),
        "Accept": "application/json",
        "Content-Type": "application/json"
    };
}


// ==========================================
// INGLOGDE ZORGVERLENER OPHALEN
// ==========================================

async function initializeUser() {
    try {
        const response = await fetch(`${API_BASE_URL}/users/me`, {
            method: "GET",
            headers: getHeaders()
        });

        if (response.status === 401 || response.status === 403) {
            redirectToLogin();
            return false;
        }

        if (!response.ok) {
            throw new Error(
                `Gebruiker ophalen mislukt (HTTP ${response.status}).`
            );
        }

        const user = await response.json();

        if (user.rol !== "CAREGIVER") {
            redirectToLogin();
            return false;
        }

        caregiverId = user.id;

        sessionStorage.setItem("userId", user.id);
        sessionStorage.setItem("userName", user.naam);

        const fullName = String(user.naam || "Zorgverlener").trim();
        const firstName = fullName.split(" ")[0];

        setText("userName", fullName);
        setText("userAvatar", firstName.charAt(0).toUpperCase());

        return true;

    } catch (error) {
        console.error("Fout bij ophalen zorgverlener:", error);

        setMessage(
            "De gegevens van de zorgverlener konden niet worden geladen.",
            "error"
        );

        return false;
    }
}


// ==========================================
// ALGEMENE VOORRAAD OPHALEN
// ==========================================

async function loadGeneralStock() {
    const refreshButton = document.getElementById("refreshStock");

    try {
        if (refreshButton) {
            refreshButton.disabled = true;
        }

        setMessage("Voorraad wordt geladen...", "info");

        const response = await fetch(`${API_BASE_URL}/stocks/general`, {
            method: "GET",
            headers: getHeaders()
        });

        if (response.status === 401 || response.status === 403) {
            redirectToLogin();
            return;
        }

        if (!response.ok) {
            throw new Error(
                `Voorraad ophalen mislukt (HTTP ${response.status}).`
            );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error(
                "Ongeldig formaat van de voorraadgegevens."
            );
        }

        generalStock = data;

        displayGeneralStock();

        setMessage("");

    } catch (error) {
        console.error("Fout bij ophalen algemene voorraad:", error);

        setMessage(
            error.message || "De algemene voorraad kon niet worden geladen.",
            "error"
        );

    } finally {
        if (refreshButton) {
            refreshButton.disabled = isUpdating;
        }
    }
}


// ==========================================
// VOORRAAD WEERGEVEN
// ==========================================

function displayGeneralStock() {
    const generalTable = document.getElementById("generalStockTable");
    const looseTable = document.getElementById("looseStockTable");

    if (!generalTable || !looseTable) return;

    generalTable.innerHTML = "";
    looseTable.innerHTML = "";

    let totalPackages = 0;
    let lowStockCount = 0;

    // Alleen de verpakte materialen
    const packagedMaterials = generalStock.filter(item =>
        Number(item.materialId) !== LOOSE_SENSOR_MATERIAL_ID
    );

    // Losse sensoren
    const looseSensors = generalStock.find(item =>
        Number(item.materialId) === LOOSE_SENSOR_MATERIAL_ID
    );


    // ======================================
    // VERPAKTE MATERIALEN
    // ======================================

    packagedMaterials.forEach(item => {
        const quantity = Number(item.aantal);
        const packageSize = Number(item.aantalPerVerpakking);

        if (
            !Number.isFinite(quantity) ||
            !Number.isFinite(packageSize) ||
            quantity < 0 ||
            packageSize <= 0
        ) {
            return;
        }

        // Aantal volledige verpakkingen
        const packages = Math.floor(quantity / packageSize);

        // Lage voorraad op basis van minimumaantal verpakkingen
        const isLow = quantity < MIN_PACKAGES * packageSize;

        totalPackages += packages;

        if (isLow) {
            lowStockCount++;
        }

        const row = document.createElement("tr");


        // MATERIAAL

        const materialCell = document.createElement("td");

        materialCell.appendChild(
            createMaterialElement(item.materialNaam)
        );


        // INHOUD PER VERPAKKING

        const sizeCell = document.createElement("td");
        sizeCell.textContent = `${packageSize} stuks`;


        // MINIMUM

        const minimumCell = document.createElement("td");
        minimumCell.textContent = `${MIN_PACKAGES} verpakkingen`;


        // AANTAL VERPAKKINGEN

        const packagesCell = document.createElement("td");

        packagesCell.appendChild(
            createStockCounter(
                packages,
                () => updatePackageStock(item, "decrease"),
                () => updatePackageStock(item, "increase")
            )
        );


        // TOTALE STUKS

        const totalCell = document.createElement("td");
        totalCell.textContent = `${quantity} stuks`;


        // STATUS

        const statusCell = document.createElement("td");

        statusCell.appendChild(
            createStatusBadge(isLow)
        );


        row.append(
            materialCell,
            sizeCell,
            minimumCell,
            packagesCell,
            totalCell,
            statusCell
        );

        generalTable.appendChild(row);
    });


    if (packagedMaterials.length === 0) {
        showEmptyRow(
            generalTable,
            6,
            "Geen verpakte materialen gevonden."
        );
    }


    // ======================================
    // LOSSE SENSOREN
    // ======================================

    if (looseSensors) {
        const quantity = Number(looseSensors.aantal);

        const validQuantity =
            Number.isFinite(quantity) && quantity >= 0
                ? quantity
                : 0;

        const isLow = validQuantity < MIN_LOOSE_SENSORS;

        if (isLow) {
            lowStockCount++;
        }

        const row = document.createElement("tr");


        // MATERIAAL

        const materialCell = document.createElement("td");

        materialCell.appendChild(
            createMaterialElement("Sensoren (los)")
        );


        // MINIMUM

        const minimumCell = document.createElement("td");
        minimumCell.textContent = `${MIN_LOOSE_SENSORS} stuks`;


        // VOORRAAD EN KNOPPEN

        const quantityCell = document.createElement("td");

        quantityCell.appendChild(
            createStockCounter(
                validQuantity,
                () => updateLooseSensorStock("decrease"),
                () => updateLooseSensorStock("increase")
            )
        );


        // STATUS

        const statusCell = document.createElement("td");

        statusCell.appendChild(
            createStatusBadge(isLow)
        );


        row.append(
            materialCell,
            minimumCell,
            quantityCell,
            statusCell
        );

        looseTable.appendChild(row);

        setText("looseSensors", validQuantity);

    } else {
        showEmptyRow(
            looseTable,
            4,
            "Losse sensoren niet gevonden in de database."
        );

        setText("looseSensors", "—");
        lowStockCount++;
    }


    // ======================================
    // STATISTIEKEN
    // ======================================

    setText("totalPackages", totalPackages);
    setText("lowStockCount", lowStockCount);

    updateActionButtons();
}


// ==========================================
// MATERIAAL ELEMENT
// ==========================================

function createMaterialElement(materialName) {
    const container = document.createElement("div");
    container.className = "stock-material-cell";

    const icon = document.createElement("span");
    icon.className = "stock-material-icon";

    const name = String(materialName || "").toLowerCase();


    // SENSOR

    if (name.includes("sensor")) {
        icon.classList.add("sensor");

        // Eigen sensoricoon in SVG
        icon.innerHTML = `
            <svg viewBox="0 0 48 48"
                 xmlns="http://www.w3.org/2000/svg"
                 aria-hidden="true">

                <rect x="14" y="9"
                      width="20" height="30"
                      rx="9"
                      fill="white"
                      stroke="currentColor"
                      stroke-width="2.5"/>

                <circle cx="24" cy="23"
                        r="5"
                        fill="currentColor"/>

                <circle cx="24" cy="23"
                        r="2"
                        fill="white"/>

                <path d="M24 9 V6"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"/>

                <path d="M19 39 L17 42
                         M29 39 L31 42"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"/>

            </svg>
        `;
    }


    // INFUSIESET

    else if (name.includes("infusie")) {
        icon.classList.add("infusion");

        icon.innerHTML = `
            <i class="fa-solid fa-syringe"
               aria-hidden="true"></i>
        `;
    }


    // RESERVOIR

    else if (name.includes("reservoir")) {
        icon.classList.add("reservoir");

        icon.innerHTML = `
            <i class="fa-solid fa-vial"
               aria-hidden="true"></i>
        `;
    }


    // ANDERE MATERIALEN

    else {
        icon.innerHTML = `
            <i class="fa-solid fa-box"
               aria-hidden="true"></i>
        `;
    }


    const label = document.createElement("span");
    label.className = "stock-material-name";
    label.textContent = materialName;

    container.append(icon, label);

    return container;
}


// ==========================================
// VOORRAAD COUNTER
// ==========================================

function createStockCounter(quantity, decrease, increase) {
    const container = document.createElement("div");
    container.className = "stock-design-counter";


    // MIN-KNOP

    const decreaseButton = document.createElement("button");

    decreaseButton.type = "button";
    decreaseButton.className = "stock-counter-decrease";
    decreaseButton.innerHTML = `
        <i class="fa-solid fa-minus"></i>
    `;

    decreaseButton.setAttribute(
        "aria-label",
        "Voorraad verlagen"
    );

    decreaseButton.title = "Voorraad verlagen";

    decreaseButton.addEventListener("click", decrease);


    // AANTAL

    const value = document.createElement("strong");
    value.textContent = quantity;


    // PLUS-KNOP

    const increaseButton = document.createElement("button");

    increaseButton.type = "button";
    increaseButton.className = "stock-counter-increase";
    increaseButton.innerHTML = `
        <i class="fa-solid fa-plus"></i>
    `;

    increaseButton.setAttribute(
        "aria-label",
        "Voorraad verhogen"
    );

    increaseButton.title = "Voorraad verhogen";

    increaseButton.addEventListener("click", increase);


    container.append(
        decreaseButton,
        value,
        increaseButton
    );

    return container;
}


// ==========================================
// STATUS BADGE
// ==========================================

function createStatusBadge(isLow) {
    const badge = document.createElement("span");

    badge.className = isLow
        ? "stock-design-status low"
        : "stock-design-status good";


    const symbol = document.createElement("span");
    symbol.className = "status-symbol";

    symbol.innerHTML = isLow
        ? '<i class="fa-solid fa-triangle-exclamation"></i>'
        : '<i class="fa-solid fa-circle-check"></i>';


    const label = document.createElement("span");

    label.textContent = isLow
        ? "Lage voorraad"
        : "Voldoende";


    badge.append(symbol, label);

    return badge;
}


// ==========================================
// LEGE TABELRIJ
// ==========================================

function showEmptyRow(table, colspan, message) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = colspan;
    cell.className = "stock-loading";
    cell.textContent = message;

    row.appendChild(cell);
    table.appendChild(row);
}


// ==========================================
// VERPAKKING TOEVOEGEN / VERWIJDEREN
// ==========================================

async function updatePackageStock(item, action) {
    const packageSize = Number(item.aantalPerVerpakking);

    if (!Number.isFinite(packageSize) || packageSize <= 0) {
        setMessage("Ongeldige verpakkingsgrootte.", "error");
        return;
    }

    await updateStock(
        item.materialId,
        packageSize,
        action,
        item.materialNaam
    );
}


// ==========================================
// LOSSE SENSOR TOEVOEGEN / VERWIJDEREN
// ==========================================

async function updateLooseSensorStock(action) {
    const looseSensors = generalStock.find(item =>
        Number(item.materialId) === LOOSE_SENSOR_MATERIAL_ID
    );

    if (!looseSensors) {
        setMessage("Losse sensoren zijn niet gevonden.", "error");
        return;
    }

    await updateStock(
        looseSensors.materialId,
        1,
        action,
        "Sensoren (los)"
    );
}


// ==========================================
// VOORRAAD OPSLAAN IN MYSQL
// ==========================================

async function updateStock(materialId, quantity, action, materialName) {
    if (isUpdating) return;

    if (caregiverId === null) {
        setMessage(
            "De gegevens van de zorgverlener ontbreken.",
            "error"
        );
        return;
    }

    isUpdating = true;
    updateActionButtons();

    const isIncrease = action === "increase";

    const endpoint = isIncrease
        ? "/stocks/receive"
        : "/stocks/consume";


    let body;

    if (isIncrease) {
        // VOORRAAD ONTVANGEN

        body = {
            materialId: materialId,
            aantal: quantity,
            opmerking: `Voorraadbeheer: ${materialName}`
        };

    } else {
        // ALGEMENE VOORRAAD VERBRUIKEN

        body = {
            userId: null,
            materialId: materialId,
            aantal: quantity,
            uitgevoerdDoorUserId: caregiverId,
            opmerking: `Voorraadbeheer: ${materialName}`
        };
    }


    try {
        setMessage(
            isIncrease
                ? `${materialName}: voorraad wordt verhoogd...`
                : `${materialName}: voorraad wordt verlaagd...`,
            "info"
        );


        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            method: "POST",
            headers: getHeaders(),
            body: JSON.stringify(body)
        });


        if (response.status === 401 || response.status === 403) {
            redirectToLogin();
            return;
        }


        if (!response.ok) {
            let errorMessage =
                "De voorraad kon niet worden aangepast.";

            try {
                const errorData = await response.json();

                errorMessage =
                    errorData.message ||
                    errorData.detail ||
                    errorMessage;

            } catch {
                // Standaard foutmelding behouden.
            }

            throw new Error(errorMessage);
        }


        setMessage(
            `${materialName}: voorraad succesvol ${
                isIncrease ? "verhoogd" : "verlaagd"
            }.`,
            "success"
        );


        // Opnieuw de echte gegevens uit MySQL ophalen

        await loadGeneralStock();

    } catch (error) {
        console.error("Fout bij aanpassen voorraad:", error);

        setMessage(
            error.message || "De voorraad kon niet worden aangepast.",
            "error"
        );

    } finally {
        isUpdating = false;
        updateActionButtons();
    }
}


// ==========================================
// KNOPPEN TIJDELIJK UITSCHAKELEN
// ==========================================

function updateActionButtons() {
    document.querySelectorAll(".stock-design-counter button")
        .forEach(button => {
            button.disabled = isUpdating;
        });

    const refreshButton = document.getElementById("refreshStock");

    if (refreshButton) {
        refreshButton.disabled = isUpdating;
    }
}


// ==========================================
// VOORRAAD VERNIEUWEN
// ==========================================

function setupRefresh() {
    const refreshButton = document.getElementById("refreshStock");

    if (refreshButton) {
        refreshButton.addEventListener("click", async () => {
            await loadGeneralStock();
        });
    }
}


// ==========================================
// UITLOGGEN
// ==========================================

function setupLogout() {
    const logoutButton = document.getElementById("logoutButton");

    if (logoutButton) {
        logoutButton.addEventListener("click", event => {
            event.preventDefault();
            redirectToLogin();
        });
    }
}


// ==========================================
// MELDINGEN
// ==========================================

function setMessage(message, type = "") {
    const element = document.getElementById("stockMessage");

    if (!element) return;

    element.textContent = message || "";

    element.className = "stock-page-message";

    if (message && type) {
        element.classList.add(type);
    }
}


// ==========================================
// TEKST INSTELLEN
// ==========================================

function setText(id, value) {
    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }
}


// ==========================================
// TERUG NAAR LOGIN
// ==========================================

function redirectToLogin() {
    sessionStorage.clear();
    window.location.href = "../../login.html";
}
