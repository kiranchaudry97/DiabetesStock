const API_BASE_URL = "http://localhost:8080/api";


// ==========================================
// PAGINA INITIALISEREN
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
    if (!checkAuthentication()) return;

    initializeUser();
    loadPatientStock();
    setupRefresh();
    setupLogout();
});


// ==========================================
// AUTHENTICATIE CONTROLEREN
// ==========================================

function checkAuthentication() {
    const userId = sessionStorage.getItem("userId");
    const basicAuth = sessionStorage.getItem("basicAuth");
    const userRole = sessionStorage.getItem("userRole");

    if (!userId || !basicAuth || userRole !== "PATIENT") {
        redirectToLogin();
        return false;
    }

    return true;
}


// ==========================================
// API HEADERS
// ==========================================

function getHeaders() {
    return {
        "Authorization": sessionStorage.getItem("basicAuth"),
        "Accept": "application/json"
    };
}


// ==========================================
// GEBRUIKER WEERGEVEN
// ==========================================

function initializeUser() {
    const fullName = sessionStorage.getItem("userName") || "Patiënt";
    const firstName = fullName.trim().split(" ")[0];

    const userName = document.getElementById("userName");
    const userAvatar = document.getElementById("userAvatar");

    if (userName) {
        userName.textContent = fullName;
    }

    if (userAvatar) {
        userAvatar.textContent = firstName.charAt(0).toUpperCase();
    }
}


// ==========================================
// VOORRAAD OPHALEN
// GET /api/stocks/user/{userId}
// ==========================================

async function loadPatientStock() {
    const userId = sessionStorage.getItem("userId");
    const refreshButton = document.getElementById("refreshStock");

    try {
        setStockMessage("Voorraad wordt geladen...");

        if (refreshButton) {
            refreshButton.disabled = true;
        }

        const response = await fetch(
            `${API_BASE_URL}/stocks/user/${userId}`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        if (response.status === 401 || response.status === 403) {
            redirectToLogin();
            return;
        }

        if (!response.ok) {
            throw new Error(
                `Voorraad ophalen mislukt (HTTP ${response.status}).`
            );
        }

        const stockItems = await response.json();

        if (!Array.isArray(stockItems)) {
            throw new Error("Ongeldig formaat van de voorraadgegevens.");
        }

        displayPatientStock(stockItems);
        setStockMessage("");

    } catch (error) {
        console.error("Fout bij ophalen voorraad:", error);

        setStockMessage(
            "De voorraad kon niet worden geladen. Probeer opnieuw."
        );

        setText("sensorQuantity", "--");
        setText("infusionQuantity", "--");
        setText("reservoirQuantity", "--");

    } finally {
        if (refreshButton) {
            refreshButton.disabled = false;
        }
    }
}


// ==========================================
// VOORRAAD WEERGEVEN
// ==========================================

function displayPatientStock(stockItems) {

    // Beginwaarden
    let sensorQuantity = 0;
    let infusionQuantity = 0;
    let reservoirQuantity = 0;

    stockItems.forEach(item => {

        const materialName =
            (item.materialNaam || "").trim().toLowerCase();

        const quantity = Number(item.aantal) || 0;

        if (materialName.includes("sensor")) {
            // Gewone en losse sensoren samen optellen.
            sensorQuantity += quantity;
        }
        else if (materialName.includes("infusie")) {
            infusionQuantity += quantity;
        }
        else if (materialName.includes("reservoir")) {
            reservoirQuantity += quantity;
        }
    });

    setText("sensorQuantity", sensorQuantity);
    setText("infusionQuantity", infusionQuantity);
    setText("reservoirQuantity", reservoirQuantity);
}


// ==========================================
// VOORRAAD VERNIEUWEN
// ==========================================

function setupRefresh() {
    const refreshButton = document.getElementById("refreshStock");

    if (refreshButton) {
        refreshButton.addEventListener("click", loadPatientStock);
    }
}


// ==========================================
// STATUSMELDING
// ==========================================

function setStockMessage(message) {
    const element = document.getElementById("stockMessage");

    if (element) {
        element.textContent = message;
    }
}


// ==========================================
// TEKST INSTELLEN
// ==========================================

function setText(elementId, value) {
    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }
}


// ==========================================
// UITLOGGEN
// ==========================================

function setupLogout() {
    const logoutButton = document.getElementById("logoutButton");

    if (!logoutButton) return;

    logoutButton.addEventListener("click", event => {
        event.preventDefault();
        redirectToLogin();
    });
}


// ==========================================
// TERUG NAAR LOGIN
// ==========================================

function redirectToLogin() {
    sessionStorage.clear();
    window.location.href = "../../login.html";
}
