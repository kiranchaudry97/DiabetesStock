const API_BASE_URL = "http://localhost:8080/api";


// ==========================================
// DASHBOARD INITIALISEREN
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    if (!checkAuthentication()) return;

    initializeUser();
    initializeNotifications();

    const refreshButton =
        document.getElementById("refreshStock");

    if (refreshButton) {
        refreshButton.addEventListener(
            "click",
            initializeDashboard
        );
    }

    await initializeDashboard();

});



// ==========================================
// NOTIFICATIES INITIALISEREN
// ==========================================

function initializeNotifications() {

    const bell = document.getElementById("notificationBell");
    const panel = document.getElementById("notificationPanel");

    if (!bell || !panel) return;

    bell.addEventListener("click", async (event) => {
        event.stopPropagation();

        const isOpen = panel.classList.contains("open");

        if (isOpen) {
            closeNotificationPanel();
            return;
        }

        panel.classList.add("open");
        bell.setAttribute("aria-expanded", "true");

        // De backend haalt de notificaties op en markeert ze als gelezen.
        await loadNotifications();
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".notification-wrapper")) {
            closeNotificationPanel();
        }
    });

    loadUnreadNotificationCount();
}


// ==========================================
// ONGELEZEN NOTIFICATIES TELLEN
// GET /api/notifications/unread-count
// ==========================================

async function loadUnreadNotificationCount() {

    try {
        const response = await fetch(
            `${API_BASE_URL}/notifications/unread-count`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        if (!response.ok) {
            throw new Error("Ongelezen notificaties konden niet worden opgehaald.");
        }

        const result = await response.json();
        updateNotificationBadge(Number(result.count) || 0);

    } catch (error) {
        console.error("Fout bij ophalen notificatieteller:", error);
    }
}


// ==========================================
// NOTIFICATIES OPHALEN
// GET /api/notifications
// Backend markeert ze automatisch als gelezen.
// ==========================================

async function loadNotifications() {

    const list = document.getElementById("notificationList");
    if (!list) return;

    list.innerHTML = `
        <div class="notification-empty">
            Notificaties worden geladen...
        </div>
    `;

    try {
        const response = await fetch(
            `${API_BASE_URL}/notifications`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        if (!response.ok) {
            throw new Error("Notificaties konden niet worden opgehaald.");
        }

        const notifications = await response.json();

        displayNotifications(notifications);

        // Na openen zijn alle notificaties gelezen.
        updateNotificationBadge(0);

    } catch (error) {
        console.error("Fout bij ophalen notificaties:", error);

        list.innerHTML = `
            <div class="notification-error">
                Notificaties konden niet worden geladen.
            </div>
        `;
    }
}


// ==========================================
// NOTIFICATIES WEERGEVEN
// ==========================================

function displayNotifications(notifications) {

    const list = document.getElementById("notificationList");
    if (!list) return;

    if (!Array.isArray(notifications) || notifications.length === 0) {
        list.innerHTML = `
            <div class="notification-empty">
                Je hebt momenteel geen notificaties.
            </div>
        `;
        return;
    }

    list.innerHTML = "";

    notifications.forEach(notification => {

        const item = document.createElement("article");
        item.className = "notification-item";

        const title = document.createElement("strong");
        title.textContent = notification.titel || "Notificatie";

        const message = document.createElement("p");
        message.textContent = notification.bericht || "";

        const date = document.createElement("time");
        date.textContent = formatDateTime(notification.aangemaaktOp);

        item.appendChild(title);
        item.appendChild(message);
        item.appendChild(date);

        list.appendChild(item);
    });
}


// ==========================================
// BADGE BIJWERKEN
// ==========================================

function updateNotificationBadge(count) {

    const badge = document.getElementById("notificationBadge");
    if (!badge) return;

    const unreadCount = Math.max(0, Number(count) || 0);

    if (unreadCount > 0) {
        badge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
        badge.classList.add("visible");
    } else {
        badge.textContent = "0";
        badge.classList.remove("visible");
    }
}


// ==========================================
// NOTIFICATIEPANEEL SLUITEN
// ==========================================

function closeNotificationPanel() {

    const panel = document.getElementById("notificationPanel");
    const bell = document.getElementById("notificationBell");

    if (panel) {
        panel.classList.remove("open");
    }

    if (bell) {
        bell.setAttribute("aria-expanded", "false");
    }
}



// ==========================================
// AUTHENTICATIE CONTROLEREN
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


// ==========================================
// HEADERS VOOR API-REQUESTS
// ==========================================

function getHeaders() {

    return {
        "Authorization": sessionStorage.getItem("basicAuth"),
        "Accept": "application/json"
    };

}


// ==========================================
// GEBRUIKER INITIALISEREN
// ==========================================

function initializeUser() {

    const userName =
        sessionStorage.getItem("userName") || "Patiënt";

    const firstName = userName.split(" ")[0];

    setText("userName", userName);

    setText(
        "userAvatar",
        firstName.charAt(0).toUpperCase()
    );

    setText(
        "welcomeMessage",
        `Hallo, ${firstName}!`
    );

}


// ==========================================
// DASHBOARD GEGEVENS OPHALEN
// ==========================================

async function initializeDashboard() {

    if (!checkAuthentication()) return;

    const refreshButton =
        document.getElementById("refreshStock");

    if (refreshButton) {
        refreshButton.disabled = true;
        refreshButton.textContent = "Laden...";
    }

    try {

        // Eerst de volgende afspraak ophalen.
        const appointment = await loadNextAppointment();

        // Daarna de overige dashboardgegevens ophalen.
        await Promise.allSettled([

            loadPatientStock(),

            loadMaterialNeeds(appointment?.datum),

            loadDefectReports(),

            loadRecentActivities()

        ]);

    } finally {

        if (refreshButton) {
            refreshButton.disabled = false;
            refreshButton.textContent = "↻ Vernieuwen";
        }

    }

}


// ==========================================
// VOORRAAD OPHALEN
// GET /api/stocks/user/{userId}
// ==========================================

async function loadPatientStock() {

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
                "Voorraad kon niet worden opgehaald."
            );
        }

        const stockItems = await response.json();

        displayPatientStock(stockItems);

    } catch (error) {

        console.error(
            "Fout bij ophalen voorraad:",
            error
        );

        setText("totalStock", "--");
        setText("sensorQuantity", "--");
        setText("infusionQuantity", "--");
        setText("reservoirQuantity", "--");

        showStockMessage(
            "De voorraad kon niet worden geladen."
        );

    }

}


// ==========================================
// VOORRAAD WEERGEVEN
// ==========================================

function displayPatientStock(stockItems) {

    if (!Array.isArray(stockItems)) {
        throw new Error(
            "Ongeldige voorraadgegevens ontvangen."
        );
    }

    let totalStock = 0;

    updateStockItem(
        "sensorQuantity",
        "sensorProgress",
        "sensorStatus",
        0
    );

    updateStockItem(
        "infusionQuantity",
        "infusionProgress",
        "infusionStatus",
        0
    );

    updateStockItem(
        "reservoirQuantity",
        "reservoirProgress",
        "reservoirStatus",
        0
    );

    stockItems.forEach(item => {

        const materialName =
            (item.materialNaam || "").toLowerCase();

        const quantity = Number(item.aantal) || 0;

        totalStock += quantity;

        if (materialName.includes("sensor")) {

            updateStockItem(
                "sensorQuantity",
                "sensorProgress",
                "sensorStatus",
                quantity
            );

        } else if (materialName.includes("infusie")) {

            updateStockItem(
                "infusionQuantity",
                "infusionProgress",
                "infusionStatus",
                quantity
            );

        } else if (materialName.includes("reservoir")) {

            updateStockItem(
                "reservoirQuantity",
                "reservoirProgress",
                "reservoirStatus",
                quantity
            );

        }

    });

    setText("totalStock", totalStock);

    showStockMessage("");

}


// ==========================================
// VOORRAADITEM BIJWERKEN
// ==========================================

function updateStockItem(
    quantityId,
    progressId,
    statusId,
    quantity
) {

    setText(quantityId, quantity);

    const progressElement =
        document.getElementById(progressId);

    const statusElement =
        document.getElementById(statusId);

    // Visuele schaal: maximaal 30 stuks.
    if (progressElement) {

        const percentage =
            Math.min((quantity / 30) * 100, 100);

        progressElement.style.width =
            `${percentage}%`;

    }

    if (statusElement) {

        statusElement.classList.remove(
            "low",
            "empty"
        );

        if (quantity <= 0) {

            statusElement.textContent = "Geen voorraad";
            statusElement.classList.add("empty");

        } else if (quantity <= 3) {

            statusElement.textContent = "Lage voorraad";
            statusElement.classList.add("low");

        } else {

            statusElement.textContent = "Voldoende";

        }

    }

}


// ==========================================
// MATERIAALBEHOEFTE OPHALEN
// GET /api/stocks/needs/{userId}?afspraakDatum=YYYY-MM-DD
// ==========================================

async function loadMaterialNeeds(appointmentDate) {

    const userId = sessionStorage.getItem("userId");

    // Zonder volgende afspraak kan de behoefte
    // tot die afspraak niet berekend worden.
    if (!appointmentDate) {

        displayMaterialNeeds([]);

        return;

    }

    try {

        const url =
            `${API_BASE_URL}/stocks/needs/${userId}` +
            `?afspraakDatum=${encodeURIComponent(appointmentDate)}`;

        const response = await fetch(url, {
            method: "GET",
            headers: getHeaders()
        });

        if (!response.ok) {
            throw new Error(
                "Materiaalbehoefte kon niet worden opgehaald."
            );
        }

        const needs = await response.json();

        displayMaterialNeeds(needs);

    } catch (error) {

        console.error(
            "Fout bij ophalen materiaalbehoefte:",
            error
        );

        setText("totalNeeds", "--");
        setText("sensorNeed", "-- stuks");
        setText("infusionNeed", "-- stuks");
        setText("reservoirNeed", "-- stuks");

    }

}


// ==========================================
// MATERIAALBEHOEFTE WEERGEVEN
// ==========================================

function displayMaterialNeeds(needs) {

    if (!Array.isArray(needs)) {
        needs = [];
    }

    let totalNeeds = 0;

    setText("sensorNeed", "0 stuks");
    setText("infusionNeed", "0 stuks");
    setText("reservoirNeed", "0 stuks");

    needs.forEach(item => {

        const materialName =
            (item.materialNaam || "").toLowerCase();

        const required =
            Number(item.benodigd) || 0;

        totalNeeds += required;

        if (materialName.includes("sensor")) {

            setText(
                "sensorNeed",
                `${required} stuks`
            );

        } else if (materialName.includes("infusie")) {

            setText(
                "infusionNeed",
                `${required} stuks`
            );

        } else if (materialName.includes("reservoir")) {

            setText(
                "reservoirNeed",
                `${required} stuks`
            );

        }

        console.log(
            `${item.materialNaam}: benodigd ${required}, tekort ${Number(item.tekort) || 0}`
        );

    });

    setText("totalNeeds", totalNeeds);

}


// ==========================================
// DEFECTMELDINGEN OPHALEN
// GET /api/defect-reports/patient/{patientId}
// ==========================================

async function loadDefectReports() {

    const patientId = sessionStorage.getItem("userId");

    try {

        const response = await fetch(
            `${API_BASE_URL}/defect-reports/patient/${patientId}`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        if (!response.ok) {
            throw new Error(
                "Defectmeldingen konden niet worden opgehaald."
            );
        }

        const defectReports = await response.json();

        displayDefectReports(defectReports);

    } catch (error) {

        console.error(
            "Fout bij ophalen defectmeldingen:",
            error
        );

        setText("totalDefects", "--");

    }

}


// ==========================================
// DEFECTMELDINGEN WEERGEVEN
// ==========================================

function displayDefectReports(defectReports) {

    if (!Array.isArray(defectReports)) {
        defectReports = [];
    }

    const activeDefects = defectReports.filter(report =>

        report.status === "NIEUW" ||
        report.status === "IN_BEHANDELING"

    );

    setText(
        "totalDefects",
        activeDefects.length
    );

    console.log(
        "Totaal defectmeldingen:",
        defectReports.length
    );

    console.log(
        "Actieve defectmeldingen:",
        activeDefects.length
    );

}


// ==========================================
// VOLGENDE AFSPRAAK OPHALEN
// GET /api/appointments/next/{userId}
// ==========================================

async function loadNextAppointment() {

    const userId = sessionStorage.getItem("userId");

    try {

        const response = await fetch(
            `${API_BASE_URL}/appointments/next/${userId}`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        // Geen geplande afspraak gevonden.
        if (response.status === 404) {

            displayNextAppointment(null);

            return null;

        }

        if (!response.ok) {
            throw new Error(
                "De volgende afspraak kon niet worden opgehaald."
            );
        }

        const appointment = await response.json();

        displayNextAppointment(appointment);

        return appointment;

    } catch (error) {

        console.error(
            "Fout bij ophalen volgende afspraak:",
            error
        );

        const container =
            document.getElementById("appointmentContent");

        if (container) {

            container.innerHTML = `
                <div class="empty-state">
                    <p>De afspraak kon niet worden geladen.</p>
                </div>
            `;

        }

        return null;

    }

}


// ==========================================
// VOLGENDE AFSPRAAK WEERGEVEN
// ==========================================

function displayNextAppointment(appointment) {

    const container =
        document.getElementById("appointmentContent");

    if (!container) return;

    if (!appointment) {

        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-state-icon">▦</span>
                <p>Er is nog geen afspraak beschikbaar.</p>
            </div>
        `;

        return;

    }

    const appointmentType =
        translateAppointmentType(appointment.type);

    const appointmentDate =
        formatDate(appointment.datum);

    const appointmentStatus =
        translateStatus(appointment.status);

    container.innerHTML = `
        <div class="next-appointment-details">

            <div class="appointment-detail">
                <span class="detail-label">Afspraaktype</span>
                <strong>${escapeHTML(appointmentType)}</strong>
            </div>

            <div class="appointment-detail">
                <span class="detail-label">Datum</span>
                <strong>${escapeHTML(appointmentDate)}</strong>
            </div>

            <div class="appointment-detail">
                <span class="detail-label">Status</span>
                <span class="appointment-status">
                    ${escapeHTML(appointmentStatus)}
                </span>
            </div>

            ${
        appointment.opmerking
            ? `
                        <div class="appointment-detail appointment-remark">
                            <span class="detail-label">Opmerking</span>
                            <strong>${escapeHTML(appointment.opmerking)}</strong>
                        </div>
                    `
            : ""
    }

        </div>
    `;

}


// ==========================================
// RECENTE ACTIVITEITEN OPHALEN
// VOORRAADBEWEGINGEN + DEFECTMELDINGEN
// ==========================================

async function loadRecentActivities() {

    const userId = sessionStorage.getItem("userId");

    try {

        // Beide API-aanvragen gelijktijdig uitvoeren.
        const [
            movementResponse,
            defectResponse
        ] = await Promise.all([

            fetch(
                `${API_BASE_URL}/stock-movements/user/${userId}`,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            ),

            fetch(
                `${API_BASE_URL}/defect-reports/patient/${userId}`,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            )

        ]);


        // Voorraadbewegingen zijn noodzakelijk.
        if (!movementResponse.ok) {

            throw new Error(
                "Voorraadgeschiedenis kon niet worden opgehaald."
            );

        }


        const movements =
            await movementResponse.json();


        // Defectmeldingen zijn aanvullend.
        // Als deze aanvraag mislukt, blijven de
        // voorraadactiviteiten toch zichtbaar.
        let defectReports = [];

        if (defectResponse.ok) {

            const result = await defectResponse.json();

            if (Array.isArray(result)) {
                defectReports = result;
            }

        } else {

            console.warn(
                "Defectmeldingen konden niet worden opgehaald."
            );

        }


        // Voorraadbewegingen omzetten naar activiteiten.
        const movementActivities = Array.isArray(movements)

            ? movements.map(movement => ({

                datum: movement.datum,

                type: translateMovementType(
                    movement.type
                ),

                materiaal:
                    movement.materialNaam ||
                    "Onbekend materiaal",

                hoeveelheid:
                    `${movement.aantal ?? 0} stuks`,

                beschrijving:
                    movement.opmerking || "-"

            }))

            : [];


        // Defectmeldingen omzetten naar activiteiten.
        const defectActivities = defectReports.map(report => ({

            datum: report.defectdatum,

            type: "Defect materiaal gemeld",

            materiaal:
                report.materialNaam || "Sensoren",

            hoeveelheid: "—",

            beschrijving:
                `Serienummer: ${report.serienummer || "-"}` +
                ` | Reden: ${getReasonLabel(report.reden)}`

        }));


        // Beide soorten activiteiten samenvoegen.
        const allActivities = [

            ...movementActivities,

            ...defectActivities

        ];


        displayRecentActivities(allActivities);

    } catch (error) {

        console.error(
            "Fout bij ophalen recente activiteiten:",
            error
        );

        const tableBody =
            document.getElementById("activitiesTableBody");

        if (tableBody) {

            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="table-empty">
                        De activiteiten konden niet worden geladen.
                    </td>
                </tr>
            `;

        }

    }

}


// ==========================================
// RECENTE ACTIVITEITEN WEERGEVEN
// ==========================================

function displayRecentActivities(activities) {

    const tableBody =
        document.getElementById("activitiesTableBody");

    if (!tableBody) return;

    tableBody.innerHTML = "";

    if (!Array.isArray(activities) || activities.length === 0) {

        tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="table-empty">
                    Er zijn nog geen activiteiten beschikbaar.
                </td>
            </tr>
        `;

        return;

    }


    // Nieuwste activiteiten eerst.
    // Maximaal vijf activiteiten tonen.
    const recentActivities = [...activities]

        .sort((a, b) => {

            const dateA = new Date(a.datum).getTime() || 0;
            const dateB = new Date(b.datum).getTime() || 0;

            return dateB - dateA;

        })

        .slice(0, 5);


    recentActivities.forEach(activity => {

        const row = document.createElement("tr");

        const date =
            formatDateTime(activity.datum);

        const type =
            activity.type || "Activiteit";

        const material =
            activity.materiaal || "Onbekend materiaal";

        const quantity =
            activity.hoeveelheid ?? "-";

        const description =
            activity.beschrijving || "-";


        row.innerHTML = `
            <td>${escapeHTML(date)}</td>
            <td>${escapeHTML(type)}</td>
            <td>${escapeHTML(material)}</td>
            <td>${escapeHTML(quantity)}</td>
            <td>${escapeHTML(description)}</td>
        `;

        tableBody.appendChild(row);

    });

}


// ==========================================
// TYPE AFSPRAAK VERTALEN
// ==========================================

function translateAppointmentType(type) {

    const types = {

        "MATERIAALOPHALING": "Materiaalophaling",

        "DEFECT_SENSOR_OPHALING":
            "Ophaling vervangende sensor"

    };

    return types[type] || type || "Afspraak";

}


// ==========================================
// VOORRAADBEWEGING VERTALEN
// ==========================================

function translateMovementType(type) {

    const types = {

        "ONTVANGST": "Materiaal ontvangen",

        "BEGINVOORRAAD": "Beginvoorraad geregistreerd",

        "VERBRUIK": "Verbruik geregistreerd",

        "OVERDRACHT": "Materiaal overgedragen"

    };

    return types[type] || type || "Activiteit";

}


// ==========================================
// REDEN DEFECTMELDING VERTALEN
// ==========================================

function getReasonLabel(reason) {

    const reasons = {

        "FELL_OFF":
            "Sensor is losgekomen of afgevallen",

        "REPLACE_MESSAGE":
            "Sensor geeft melding om te vervangen",

        "NOT_RESPONDING":
            "Sensor reageert niet",

        "NEEDLE_MISSING":
            "Naald ontbreekt",

        "OTHER":
            "Andere"

    };

    return reasons[reason] || reason || "Onbekend";

}


// ==========================================
// STATUS VERTALEN
// ==========================================

function translateStatus(status) {

    const statuses = {

        "GEPLAND": "Gepland",

        "AFGEHANDELD": "Afgehandeld",

        "GEANNULEERD": "Geannuleerd",

        "NIEUW": "Nieuw",

        "IN_BEHANDELING": "In behandeling"

    };

    return statuses[status] || status || "";

}


// ==========================================
// DATUM WEERGEVEN
// ==========================================

function formatDate(dateValue) {

    if (!dateValue) {
        return "Geen datum beschikbaar";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return dateValue;
    }

    return date.toLocaleDateString("nl-BE", {

        day: "2-digit",

        month: "long",

        year: "numeric"

    });

}


// ==========================================
// DATUM EN TIJD WEERGEVEN
// ==========================================

function formatDateTime(dateValue) {

    if (!dateValue) return "-";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return dateValue;
    }

    return date.toLocaleString("nl-BE", {

        day: "2-digit",

        month: "2-digit",

        year: "numeric",

        hour: "2-digit",

        minute: "2-digit"

    });

}


// ==========================================
// HTML VEILIG WEERGEVEN
// ==========================================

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


// ==========================================
// VOORRAADSTATUSMELDING
// ==========================================

function showStockMessage(message) {

    const element =
        document.getElementById("stockMessage");

    if (element) {
        element.textContent = message;
    }

}


// ==========================================
// TEKST OP EEN ELEMENT INSTELLEN
// ==========================================

function setText(elementId, value) {

    const element =
        document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }


}


// ==========================================
// VOORRAAD OPHALEN
// GET /api/stocks/user/{userId}
// ==========================================

async function loadPatientStock() {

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
                "Voorraad kon niet worden opgehaald."
            );
        }

        const stockItems = await response.json();

        displayPatientStock(stockItems);

    } catch (error) {

        console.error(
            "Fout bij ophalen voorraad:",
            error
        );

        setText("totalStock", "--");
        setText("sensorQuantity", "--");
        setText("infusionQuantity", "--");
        setText("reservoirQuantity", "--");

        showStockMessage(
            "De voorraad kon niet worden geladen."
        );

    }

}


// ==========================================
// VOORRAAD WEERGEVEN
// ==========================================

function displayPatientStock(stockItems) {

    if (!Array.isArray(stockItems)) {
        throw new Error(
            "Ongeldige voorraadgegevens ontvangen."
        );
    }

    let totalStock = 0;
    let sensorQuantity = 0;
    let infusionQuantity = 0;
    let reservoirQuantity = 0;

    stockItems.forEach(item => {

        const materialName =
            (item.materialNaam || "").trim().toLowerCase();

        const quantity = Number(item.aantal) || 0;

        totalStock += quantity;

        if (materialName.includes("sensor")) {
            sensorQuantity += quantity;
        }
        else if (materialName.includes("infusie")) {
            infusionQuantity += quantity;
        }
        else if (materialName.includes("reservoir")) {
            reservoirQuantity += quantity;
        }
    });

    updateStockItem(
        "sensorQuantity",
        "sensorProgress",
        "sensorStatus",
        sensorQuantity
    );

    updateStockItem(
        "infusionQuantity",
        "infusionProgress",
        "infusionStatus",
        infusionQuantity
    );

    updateStockItem(
        "reservoirQuantity",
        "reservoirProgress",
        "reservoirStatus",
        reservoirQuantity
    );

    setText("totalStock", totalStock);

    showStockMessage("");
}


// ==========================================
// VOORRAADITEM BIJWERKEN
// ==========================================

function updateStockItem(
    quantityId,
    progressId,
    statusId,
    quantity
) {

    setText(quantityId, quantity);

    const progressElement =
        document.getElementById(progressId);

    const statusElement =
        document.getElementById(statusId);

    // Visuele schaal: maximaal 30 stuks.
    if (progressElement) {

        const percentage =
            Math.min((quantity / 30) * 100, 100);

        progressElement.style.width =
            `${percentage}%`;

    }

    if (statusElement) {

        statusElement.classList.remove(
            "low",
            "empty"
        );

        if (quantity <= 0) {

            statusElement.textContent = "Geen voorraad";
            statusElement.classList.add("empty");

        } else if (quantity <= 3) {

            statusElement.textContent = "Lage voorraad";
            statusElement.classList.add("low");

        } else {

            statusElement.textContent = "Voldoende";

        }

    }

}


// ==========================================
// MATERIAALBEHOEFTE OPHALEN
// GET /api/stocks/needs/{userId}?afspraakDatum=YYYY-MM-DD
// ==========================================

async function loadMaterialNeeds(appointmentDate) {

    const userId = sessionStorage.getItem("userId");

    // Zonder volgende afspraak kan de behoefte
    // tot die afspraak niet berekend worden.
    if (!appointmentDate) {

        displayMaterialNeeds([]);

        return;

    }

    try {

        const url =
            `${API_BASE_URL}/stocks/needs/${userId}` +
            `?afspraakDatum=${encodeURIComponent(appointmentDate)}`;

        const response = await fetch(url, {
            method: "GET",
            headers: getHeaders()
        });

        if (!response.ok) {
            throw new Error(
                "Materiaalbehoefte kon niet worden opgehaald."
            );
        }

        const needs = await response.json();

        displayMaterialNeeds(needs);

    } catch (error) {

        console.error(
            "Fout bij ophalen materiaalbehoefte:",
            error
        );

        setText("totalNeeds", "--");
        setText("sensorNeed", "-- stuks");
        setText("infusionNeed", "-- stuks");
        setText("reservoirNeed", "-- stuks");

    }

}


// ==========================================
// MATERIAALBEHOEFTE WEERGEVEN
// ==========================================

function displayMaterialNeeds(needs) {

    if (!Array.isArray(needs)) {
        needs = [];
    }

    let totalNeeds = 0;

    setText("sensorNeed", "0 stuks");
    setText("infusionNeed", "0 stuks");
    setText("reservoirNeed", "0 stuks");

    needs.forEach(item => {

        const materialName =
            (item.materialNaam || "").toLowerCase();

        const required =
            Number(item.benodigd) || 0;

        totalNeeds += required;

        if (materialName.includes("sensor")) {

            setText(
                "sensorNeed",
                `${required} stuks`
            );

        } else if (materialName.includes("infusie")) {

            setText(
                "infusionNeed",
                `${required} stuks`
            );

        } else if (materialName.includes("reservoir")) {

            setText(
                "reservoirNeed",
                `${required} stuks`
            );

        }

        console.log(
            `${item.materialNaam}: benodigd ${required}, tekort ${Number(item.tekort) || 0}`
        );

    });

    setText("totalNeeds", totalNeeds);

}


// ==========================================
// DEFECTMELDINGEN OPHALEN
// GET /api/defect-reports/patient/{patientId}
// ==========================================

async function loadDefectReports() {

    const patientId = sessionStorage.getItem("userId");

    try {

        const response = await fetch(
            `${API_BASE_URL}/defect-reports/patient/${patientId}`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        if (!response.ok) {
            throw new Error(
                "Defectmeldingen konden niet worden opgehaald."
            );
        }

        const defectReports = await response.json();

        displayDefectReports(defectReports);

    } catch (error) {

        console.error(
            "Fout bij ophalen defectmeldingen:",
            error
        );

        setText("totalDefects", "--");

    }



}


// ==========================================
// DEFECTMELDINGEN WEERGEVEN
// ==========================================

function displayDefectReports(defectReports) {

    if (!Array.isArray(defectReports)) {
        defectReports = [];
    }

    const activeDefects = defectReports.filter(report =>

        report.status === "NIEUW" ||
        report.status === "IN_BEHANDELING"

    );

    setText(
        "totalDefects",
        activeDefects.length
    );

    console.log(
        "Totaal defectmeldingen:",
        defectReports.length
    );

    console.log(
        "Actieve defectmeldingen:",
        activeDefects.length
    );

}


// ==========================================
// VOLGENDE AFSPRAAK OPHALEN
// GET /api/appointments/next/{userId}
// ==========================================

async function loadNextAppointment() {

    const userId = sessionStorage.getItem("userId");

    try {

        const response = await fetch(
            `${API_BASE_URL}/appointments/next/${userId}`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        // Geen geplande afspraak gevonden.
        if (response.status === 404) {

            displayNextAppointment(null);

            return null;

        }

        if (!response.ok) {
            throw new Error(
                "De volgende afspraak kon niet worden opgehaald."
            );
        }

        const appointment = await response.json();

        displayNextAppointment(appointment);

        return appointment;

    } catch (error) {

        console.error(
            "Fout bij ophalen volgende afspraak:",
            error
        );

        const container =
            document.getElementById("appointmentContent");

        if (container) {

            container.innerHTML = `
                <div class="empty-state">
                    <p>De afspraak kon niet worden geladen.</p>
                </div>
            `;

        }

        return null;

    }

}


// ==========================================
// VOLGENDE AFSPRAAK WEERGEVEN
// ==========================================

function displayNextAppointment(appointment) {

    const container =
        document.getElementById("appointmentContent");

    if (!container) return;

    if (!appointment) {

        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-state-icon">▦</span>
                <p>Er is nog geen afspraak beschikbaar.</p>
            </div>
        `;

        return;

    }

    const appointmentType =
        translateAppointmentType(appointment.type);

    const appointmentDate =
        formatDate(appointment.datum);

    const appointmentStatus =
        translateStatus(appointment.status);

    container.innerHTML = `
        <div class="next-appointment-details">

            <div class="appointment-detail">
                <span class="detail-label">Afspraaktype</span>
                <strong>${escapeHTML(appointmentType)}</strong>
            </div>

            <div class="appointment-detail">
                <span class="detail-label">Datum</span>
                <strong>${escapeHTML(appointmentDate)}</strong>
            </div>

            <div class="appointment-detail">
                <span class="detail-label">Status</span>
                <span class="appointment-status">
                    ${escapeHTML(appointmentStatus)}
                </span>
            </div>

            ${
        appointment.opmerking
            ? `
                        <div class="appointment-detail appointment-remark">
                            <span class="detail-label">Opmerking</span>
                            <strong>${escapeHTML(appointment.opmerking)}</strong>
                        </div>
                    `
            : ""
    }

        </div>
    `;

}


// ==========================================
// RECENTE ACTIVITEITEN OPHALEN
// VOORRAADBEWEGINGEN + DEFECTMELDINGEN
// ==========================================

async function loadRecentActivities() {

    const userId = sessionStorage.getItem("userId");

    try {

        // Beide API-aanvragen gelijktijdig uitvoeren.
        const [
            movementResponse,
            defectResponse
        ] = await Promise.all([

            fetch(
                `${API_BASE_URL}/stock-movements/user/${userId}`,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            ),

            fetch(
                `${API_BASE_URL}/defect-reports/patient/${userId}`,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            )

        ]);


        // Voorraadbewegingen zijn noodzakelijk.
        if (!movementResponse.ok) {

            throw new Error(
                "Voorraadgeschiedenis kon niet worden opgehaald."
            );

        }


        const movements =
            await movementResponse.json();


        // Defectmeldingen zijn aanvullend.
        // Als deze aanvraag mislukt, blijven de
        // voorraadactiviteiten toch zichtbaar.
        let defectReports = [];

        if (defectResponse.ok) {

            const result = await defectResponse.json();

            if (Array.isArray(result)) {
                defectReports = result;
            }

        } else {

            console.warn(
                "Defectmeldingen konden niet worden opgehaald."
            );

        }


        // Voorraadbewegingen omzetten naar activiteiten.
        const movementActivities = Array.isArray(movements)

            ? movements.map(movement => ({

                datum: movement.datum,

                type: translateMovementType(
                    movement.type
                ),

                materiaal:
                    movement.materialNaam ||
                    "Onbekend materiaal",

                hoeveelheid:
                    `${movement.aantal ?? 0} stuks`,

                beschrijving:
                    movement.opmerking || "-"

            }))

            : [];


        // Defectmeldingen omzetten naar activiteiten.
        const defectActivities = defectReports.map(report => ({

            datum: report.defectdatum,

            type: "Defect materiaal gemeld",

            materiaal:
                report.materialNaam || "Sensoren",

            hoeveelheid: "—",

            beschrijving:
                `Serienummer: ${report.serienummer || "-"}` +
                ` | Reden: ${getReasonLabel(report.reden)}`

        }));


        // Beide soorten activiteiten samenvoegen.
        const allActivities = [

            ...movementActivities,

            ...defectActivities

        ];


        displayRecentActivities(allActivities);

    } catch (error) {

        console.error(
            "Fout bij ophalen recente activiteiten:",
            error
        );

        const tableBody =
            document.getElementById("activitiesTableBody");

        if (tableBody) {

            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="table-empty">
                        De activiteiten konden niet worden geladen.
                    </td>
                </tr>
            `;

        }

    }

}


// ==========================================
// DEFECTMELDINGEN WEERGEVEN
// ==========================================

function displayDefectReports(defectReports) {

    if (!Array.isArray(defectReports)) {
        defectReports = [];
    }

    const activeDefects = defectReports.filter(report =>

        report.status === "NIEUW" ||
        report.status === "IN_BEHANDELING"

    );

    setText(
        "totalDefects",
        activeDefects.length
    );

    console.log(
        "Totaal defectmeldingen:",
        defectReports.length
    );

    console.log(
        "Actieve defectmeldingen:",
        activeDefects.length
    );

}


// ==========================================
// VOLGENDE AFSPRAAK OPHALEN
// GET /api/appointments/next/{userId}
// ==========================================

async function loadNextAppointment() {

    const userId = sessionStorage.getItem("userId");

    try {

        const response = await fetch(
            `${API_BASE_URL}/appointments/next/${userId}`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );

        // Geen geplande afspraak gevonden.
        if (response.status === 404) {

            displayNextAppointment(null);

            return null;

        }

        if (!response.ok) {
            throw new Error(
                "De volgende afspraak kon niet worden opgehaald."
            );
        }

        const appointment = await response.json();

        displayNextAppointment(appointment);

        return appointment;

    } catch (error) {

        console.error(
            "Fout bij ophalen volgende afspraak:",
            error
        );

        const container =
            document.getElementById("appointmentContent");

        if (container) {

            container.innerHTML = `
                <div class="empty-state">
                    <p>De afspraak kon niet worden geladen.</p>
                </div>
            `;

        }

        return null;

    }

}


// ==========================================
// VOLGENDE AFSPRAAK WEERGEVEN
// ==========================================

function displayNextAppointment(appointment) {

    const container =
        document.getElementById("appointmentContent");

    if (!container) return;

    if (!appointment) {

        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-state-icon">▦</span>
                <p>Er is nog geen afspraak beschikbaar.</p>
            </div>
        `;

        return;

    }

    const appointmentType =
        translateAppointmentType(appointment.type);

    const appointmentDate =
        formatDate(appointment.datum);

    const appointmentStatus =
        translateStatus(appointment.status);

    container.innerHTML = `
        <div class="next-appointment-details">

            <div class="appointment-detail">
                <span class="detail-label">Afspraaktype</span>
                <strong>${escapeHTML(appointmentType)}</strong>
            </div>

            <div class="appointment-detail">
                <span class="detail-label">Datum</span>
                <strong>${escapeHTML(appointmentDate)}</strong>
            </div>

            <div class="appointment-detail">
                <span class="detail-label">Status</span>
                <span class="appointment-status">
                    ${escapeHTML(appointmentStatus)}
                </span>
            </div>

            ${
        appointment.opmerking
            ? `
                        <div class="appointment-detail appointment-remark">
                            <span class="detail-label">Opmerking</span>
                            <strong>${escapeHTML(appointment.opmerking)}</strong>
                        </div>
                    `
            : ""
    }

        </div>
    `;

}


// ==========================================
// RECENTE ACTIVITEITEN OPHALEN
// VOORRAADBEWEGINGEN + DEFECTMELDINGEN
// ==========================================

async function loadRecentActivities() {

    const userId = sessionStorage.getItem("userId");

    try {

        // Beide API-aanvragen gelijktijdig uitvoeren.
        const [
            movementResponse,
            defectResponse
        ] = await Promise.all([

            fetch(
                `${API_BASE_URL}/stock-movements/user/${userId}`,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            ),

            fetch(
                `${API_BASE_URL}/defect-reports/patient/${userId}`,
                {
                    method: "GET",
                    headers: getHeaders()
                }
            )

        ]);


        // Voorraadbewegingen zijn noodzakelijk.
        if (!movementResponse.ok) {

            throw new Error(
                "Voorraadgeschiedenis kon niet worden opgehaald."
            );

        }


        const movements =
            await movementResponse.json();


        // Defectmeldingen zijn aanvullend.
        // Als deze aanvraag mislukt, blijven de
        // voorraadactiviteiten toch zichtbaar.
        let defectReports = [];

        if (defectResponse.ok) {

            const result = await defectResponse.json();

            if (Array.isArray(result)) {
                defectReports = result;
            }

        } else {

            console.warn(
                "Defectmeldingen konden niet worden opgehaald."
            );

        }


        // Voorraadbewegingen omzetten naar activiteiten.
        const movementActivities = Array.isArray(movements)

            ? movements.map(movement => ({

                datum: movement.datum,

                type: translateMovementType(
                    movement.type
                ),

                materiaal:
                    movement.materialNaam ||
                    "Onbekend materiaal",

                hoeveelheid:
                    `${movement.aantal ?? 0} stuks`,

                beschrijving:
                    movement.opmerking || "-"

            }))

            : [];


        // Defectmeldingen omzetten naar activiteiten.
        const defectActivities = defectReports.map(report => ({

            datum: report.defectdatum,

            type: "Defect materiaal gemeld",

            materiaal:
                report.materialNaam || "Sensoren",

            hoeveelheid: "—",

            beschrijving:
                `Serienummer: ${report.serienummer || "-"}` +
                ` | Reden: ${getReasonLabel(report.reden)}`

        }));


        // Beide soorten activiteiten samenvoegen.
        const allActivities = [

            ...movementActivities,

            ...defectActivities

        ];


        displayRecentActivities(allActivities);

    } catch (error) {

        console.error(
            "Fout bij ophalen recente activiteiten:",
            error
        );

        const tableBody =
            document.getElementById("activitiesTableBody");

        if (tableBody) {

            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="table-empty">
                        De activiteiten konden niet worden geladen.
                    </td>
                </tr>
            `;

        }

    }

// ==========================================
// RECENTE ACTIVITEITEN WEERGEVEN
// ==========================================

    function displayRecentActivities(activities) {

        const tableBody =
            document.getElementById("activitiesTableBody");

        if (!tableBody) return;

        tableBody.innerHTML = "";

        if (!Array.isArray(activities) || activities.length === 0) {

            tableBody.innerHTML = `
            <tr>
                <td colspan="5" class="table-empty">
                    Er zijn nog geen activiteiten beschikbaar.
                </td>
            </tr>
        `;

            return;

        }


        // Nieuwste activiteiten eerst.
        // Maximaal vijf activiteiten tonen.
        const recentActivities = [...activities]

            .sort((a, b) => {

                const dateA = new Date(a.datum).getTime() || 0;
                const dateB = new Date(b.datum).getTime() || 0;

                return dateB - dateA;

            })

            .slice(0, 5);


        recentActivities.forEach(activity => {

            const row = document.createElement("tr");

            const date =
                formatDateTime(activity.datum);

            const type =
                activity.type || "Activiteit";

            const material =
                activity.materiaal || "Onbekend materiaal";

            const quantity =
                activity.hoeveelheid ?? "-";

            const description =
                activity.beschrijving || "-";


            row.innerHTML = `
            <td>${escapeHTML(date)}</td>
            <td>${escapeHTML(type)}</td>
            <td>${escapeHTML(material)}</td>
            <td>${escapeHTML(quantity)}</td>
            <td>${escapeHTML(description)}</td>
        `;

            tableBody.appendChild(row);

        });

    }


// ==========================================
// TYPE AFSPRAAK VERTALEN
// ==========================================

    function translateAppointmentType(type) {

        const types = {

            "MATERIAALOPHALING": "Materiaalophaling",

            "DEFECT_SENSOR_OPHALING":
                "Ophaling vervangende sensor"

        };

        return types[type] || type || "Afspraak";

    }


// ==========================================
// VOORRAADBEWEGING VERTALEN
// ==========================================

    function translateMovementType(type) {

        const types = {

            "ONTVANGST": "Materiaal ontvangen",

            "BEGINVOORRAAD": "Beginvoorraad geregistreerd",

            "VERBRUIK": "Verbruik geregistreerd",

            "OVERDRACHT": "Materiaal overgedragen"

        };

        return types[type] || type || "Activiteit";

    }


// ==========================================
// REDEN DEFECTMELDING VERTALEN
// ==========================================

    function getReasonLabel(reason) {

        const reasons = {

            "FELL_OFF":
                "Sensor is losgekomen of afgevallen",

            "REPLACE_MESSAGE":
                "Sensor geeft melding om te vervangen",

            "NOT_RESPONDING":
                "Sensor reageert niet",

            "NEEDLE_MISSING":
                "Naald ontbreekt",

            "OTHER":
                "Andere"

        };

        return reasons[reason] || reason || "Onbekend";

    }


// ==========================================
// STATUS VERTALEN
// ==========================================

    function translateStatus(status) {

        const statuses = {

            "GEPLAND": "Gepland",

            "AFGEHANDELD": "Afgehandeld",

            "GEANNULEERD": "Geannuleerd",

            "NIEUW": "Nieuw",

            "IN_BEHANDELING": "In behandeling"

        };

        return statuses[status] || status || "";

    }


// ==========================================
// DATUM WEERGEVEN
// ==========================================

    function formatDate(dateValue) {

        if (!dateValue) {
            return "Geen datum beschikbaar";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return dateValue;
        }

        return date.toLocaleDateString("nl-BE", {

            day: "2-digit",

            month: "long",

            year: "numeric"

        });

    }


// ==========================================
// DATUM EN TIJD WEERGEVEN
// ==========================================

    function formatDateTime(dateValue) {

        if (!dateValue) return "-";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return dateValue;
        }

        return date.toLocaleString("nl-BE", {

            day: "2-digit",

            month: "2-digit",

            year: "numeric",

            hour: "2-digit",

            minute: "2-digit"

        });

    }


// ==========================================
// HTML VEILIG WEERGEVEN
// ==========================================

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


// ==========================================
// VOORRAADSTATUSMELDING
// ==========================================

    function showStockMessage(message) {

        const element =
            document.getElementById("stockMessage");

        if (element) {
            element.textContent = message;
        }

    }


// ==========================================
// TEKST OP EEN ELEMENT INSTELLEN
// ==========================================

    function setText(elementId, value) {

        const element =
            document.getElementById(elementId);

        if (element) {
            element.textContent = value;
        }

    }
}