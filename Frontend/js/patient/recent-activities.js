
const API_BASE_URL = "http://localhost:8080/api";

let currentActivities = [];

// ==========================================
// PAGINA INITIALISEREN
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    if (!checkAuthentication()) return;

    const refreshButton = document.getElementById("refreshActivities");

    if (refreshButton) {
        refreshButton.addEventListener("click", loadAllActivities);
    }

    loadAllActivities();
});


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
// API HEADERS
// ==========================================

function getHeaders() {

    return {
        "Authorization": sessionStorage.getItem("basicAuth"),
        "Accept": "application/json",
        "Content-Type": "application/json"
    };
}


// ==========================================
// DATUM CORRECT PARSEN
// ==========================================

function parseActivityDate(dateValue) {

    if (!dateValue) return null;

    // Datum zonder tijdstip als lokale datum interpreteren.
    if (
        typeof dateValue === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(dateValue)
    ) {
        const [year, month, day] = dateValue.split("-").map(Number);

        const date = new Date(year, month - 1, day);

        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) {
            return null;
        }

        return date;
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date;
}


// ==========================================
// ALLE ACTIVITEITEN OPHALEN
// ==========================================

async function loadAllActivities() {

    const userId = sessionStorage.getItem("userId");
    const refreshButton = document.getElementById("refreshActivities");

    setState("activitiesLoading", true);
    setState("activitiesError", false);
    setState("activitiesEmpty", false);

    const list = document.getElementById("activitiesList");

    if (list) {
        list.innerHTML = "";
    }

    if (refreshButton) {
        refreshButton.disabled = true;
        refreshButton.textContent = "Laden...";
    }

    try {

        const [movementResult, defectResult] = await Promise.allSettled([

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

        if (
            movementResult.status !== "fulfilled" ||
            !movementResult.value.ok
        ) {
            throw new Error(
                "De voorraadactiviteiten konden niet worden opgehaald."
            );
        }

        const movements = await movementResult.value.json();

        let defectReports = [];

        if (
            defectResult.status === "fulfilled" &&
            defectResult.value.ok
        ) {
            const result = await defectResult.value.json();

            defectReports = Array.isArray(result) ? result : [];

        } else {

            console.warn(
                "Defectmeldingen konden niet worden opgehaald."
            );
        }

        const movementActivities = (
            Array.isArray(movements) ? movements : []
        ).map(mapMovementToActivity);

        const defectActivities = defectReports.map(mapDefectToActivity);

        currentActivities = [
            ...movementActivities,
            ...defectActivities
        ]
            .filter(activity => activity.datum)
            .sort((a, b) => {

                const dateA = parseActivityDate(a.datum);
                const dateB = parseActivityDate(b.datum);

                return (dateB?.getTime() || 0) -
                    (dateA?.getTime() || 0);
            });

        renderActivities(currentActivities);

    } catch (error) {

        console.error("Fout bij ophalen activiteiten:", error);

        const errorElement = document.getElementById("activitiesError");

        if (errorElement) {
            errorElement.textContent =
                error.message ||
                "Er is iets misgelopen bij het laden.";
        }

        setState("activitiesError", true);
        setText("activityCount", "Laden mislukt");

    } finally {

        setState("activitiesLoading", false);

        if (refreshButton) {
            refreshButton.disabled = false;
            refreshButton.textContent = "↻ Vernieuwen";
        }
    }
}


// ==========================================
// VOORRAADBEWEGING OMZETTEN
// ==========================================

function mapMovementToActivity(movement) {

    const rawType = (movement.type || "").toUpperCase();

    const isReceived = rawType === "ONTVANGST";
    const isConsumed = rawType === "VERBRUIK";

    return {

        id: movement.id,

        type: rawType,

        datum: movement.datum,

        title: translateMovementType(rawType),

        description:
            movement.opmerking ||
            `${movement.aantal ?? 0} stuks ${movement.materialNaam || "materiaal"}.`,

        material:
            movement.materialNaam ||
            "Onbekend materiaal",

        quantity:
            movement.aantal == null
                ? ""
                : `${movement.aantal} stuks`,

        aantal: Number(movement.aantal) || 0,

        opmerking: movement.opmerking || "",

        time: formatTime(movement.datum),

        category:
            isReceived
                ? "received"
                : isConsumed
                    ? "consumed"
                    : "other",

        icon:
            isReceived
                ? "▣"
                : isConsumed
                    ? "⇄"
                    : "•",

        // Alleen gewone materiaalontvangsten zijn bewerkbaar.
        // BEGINVOORRAAD blijft onbewerkbaar.
        editable: isReceived
    };
}


// ==========================================
// DEFECTMELDING OMZETTEN
// ==========================================

function mapDefectToActivity(report) {

    return {

        datum: report.defectdatum,

        title: "Defect gemeld",

        description:
            `Serienummer: ${report.serienummer || "-"}` +
            ` · ${getReasonLabel(report.reden)}`,

        material: report.materialNaam || "Sensoren",

        quantity: "",

        time: formatTime(report.defectdatum),

        category: "defect",

        icon: "⚠",

        editable: false
    };
}


// ==========================================
// ACTIVITEITEN WEERGEVEN
// ==========================================

function renderActivities(activities) {

    const list = document.getElementById("activitiesList");

    if (!list) return;

    list.innerHTML = "";

    setText(
        "activityCount",
        `${activities.length} ${
            activities.length === 1
                ? "activiteit"
                : "activiteiten"
        }`
    );

    setState("activitiesEmpty", activities.length === 0);

    // Beide groepen altijd tonen.
    const groups = {
        "Vandaag": [],
        "Eerder": []
    };

    activities.forEach(activity => {

        const groupName = getDateGroup(activity.datum);

        groups[groupName].push(activity);
    });

    // Vandaag eerst, daarna Eerder.
    Object.entries(groups).forEach(([groupName, items]) => {

        const section = document.createElement("section");
        section.className = "day-group";

        const heading = document.createElement("h3");
        heading.textContent = groupName;

        section.appendChild(heading);

        // Geen activiteiten in deze groep.
        if (items.length === 0) {

            const emptyMessage = document.createElement("p");

            emptyMessage.className = "activity-group-empty";

            emptyMessage.textContent =
                groupName === "Vandaag"
                    ? "Geen activiteiten vandaag."
                    : "Geen eerdere activiteiten.";

            section.appendChild(emptyMessage);

        } else {

            items.forEach(activity => {

                const item = document.createElement("article");
                item.className = "activity-item";

                const icon = document.createElement("div");

                icon.className =
                    `activity-icon ${activity.category}`;

                icon.textContent = activity.icon;
                icon.setAttribute("aria-hidden", "true");

                const main = document.createElement("div");
                main.className = "activity-main";

                const title = document.createElement("h4");
                title.textContent = activity.title;

                const description = document.createElement("p");
                description.textContent = activity.description;

                const material = document.createElement("p");

                material.textContent = activity.quantity
                    ? `${activity.material} · ${activity.quantity}`
                    : activity.material;

                main.append(title, description, material);

                const meta = document.createElement("div");
                meta.className = "activity-meta";

                const time = document.createElement("span");

                time.textContent = groupName === "Vandaag"
                    ? (activity.time || formatTime(activity.datum))
                    : formatDateTime(activity.datum);

                meta.appendChild(time);

                // Bewerkknop alleen bij ONTVANGST.
                if (activity.editable) {

                    const editButton = document.createElement("button");

                    editButton.type = "button";
                    editButton.className = "edit-button";
                    editButton.textContent = "✎ Bewerken";

                    editButton.addEventListener("click", () => {
                        editActivity(activity);
                    });

                    meta.appendChild(editButton);
                }

                item.append(icon, main, meta);

                section.appendChild(item);
            });
        }

        list.appendChild(section);
    });
}


// ==========================================
// ACTIVITEIT BEWERKEN
// ==========================================

function editActivity(activity) {

    if (!activity.editable || activity.type !== "ONTVANGST") {

        alert("Deze activiteit kan niet worden bewerkt.");

        return;
    }

    const existingModal = document.getElementById("editActivityModal");

    if (existingModal) {
        existingModal.remove();
    }

    const modal = document.createElement("div");

    modal.id = "editActivityModal";
    modal.className = "activity-edit-modal";

    const dialog = document.createElement("div");

    dialog.className = "activity-edit-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "editActivityTitle");

    const heading = document.createElement("h2");

    heading.id = "editActivityTitle";
    heading.textContent = "Materiaalontvangst bewerken";

    const materialLabel = document.createElement("label");

    materialLabel.textContent = "Materiaal";

    const materialInput = document.createElement("input");

    materialInput.type = "text";
    materialInput.value = activity.material;
    materialInput.readOnly = true;

    const quantityLabel = document.createElement("label");

    quantityLabel.textContent = "Aantal stuks";

    const quantityInput = document.createElement("input");

    quantityInput.type = "number";
    quantityInput.min = "1";
    quantityInput.step = "1";
    quantityInput.value = activity.aantal;
    quantityInput.required = true;

    const dateLabel = document.createElement("label");

    dateLabel.textContent = "Ontvangstdatum";

    const dateInput = document.createElement("input");

    dateInput.type = "datetime-local";
    dateInput.value = toDateTimeLocal(activity.datum);
    dateInput.required = true;

    const noteLabel = document.createElement("label");

    noteLabel.textContent = "Opmerking";

    const noteInput = document.createElement("textarea");

    noteInput.value = activity.opmerking;
    noteInput.rows = 3;

    const message = document.createElement("p");

    message.id = "editActivityMessage";
    message.className = "edit-activity-message";
    message.hidden = true;

    const actions = document.createElement("div");

    actions.className = "activity-edit-actions";

    const cancelButton = document.createElement("button");

    cancelButton.type = "button";
    cancelButton.textContent = "Annuleren";

    cancelButton.addEventListener("click", () => {
        modal.remove();
    });

    const saveButton = document.createElement("button");

    saveButton.type = "button";
    saveButton.textContent = "Wijzigingen opslaan";

    saveButton.addEventListener("click", async () => {

        const aantal = Number(quantityInput.value);
        const datum = dateInput.value;
        const opmerking = noteInput.value.trim();

        if (!Number.isInteger(aantal) || aantal <= 0) {

            showModalMessage(
                message,
                "Vul een geldig aantal groter dan nul in.",
                "error"
            );

            return;
        }

        if (!datum) {

            showModalMessage(
                message,
                "Selecteer de ontvangstdatum.",
                "error"
            );

            return;
        }

        if (new Date(datum) > new Date()) {

            showModalMessage(
                message,
                "De ontvangstdatum mag niet in de toekomst liggen.",
                "error"
            );

            return;
        }

        await saveActivityChanges(
            activity,
            {
                aantal,
                datum,
                opmerking
            },
            saveButton,
            message,
            modal
        );
    });

    actions.append(cancelButton, saveButton);

    dialog.append(
        heading,
        materialLabel,
        materialInput,
        quantityLabel,
        quantityInput,
        dateLabel,
        dateInput,
        noteLabel,
        noteInput,
        message,
        actions
    );

    modal.appendChild(dialog);

    // Buiten het venster klikken sluit het venster.
    modal.addEventListener("click", event => {

        if (event.target === modal) {
            modal.remove();
        }
    });

    document.body.appendChild(modal);

    quantityInput.focus();
}


// ==========================================
// WIJZIGINGEN OPSLAAN
// PUT /api/stock-movements/{movementId}
// ==========================================

async function saveActivityChanges(
    activity,
    changes,
    saveButton,
    message,
    modal
) {

    try {

        saveButton.disabled = true;
        saveButton.textContent = "Opslaan...";

        const response = await fetch(
            `${API_BASE_URL}/stock-movements/${activity.id}`,
            {
                method: "PUT",
                headers: getHeaders(),
                body: JSON.stringify({
                    aantal: changes.aantal,
                    datum: changes.datum,
                    opmerking: changes.opmerking
                })
            }
        );

        if (!response.ok) {

            const errorMessage = await getErrorMessage(response);

            throw new Error(errorMessage);
        }

        modal.remove();

        // Activiteiten opnieuw ophalen.
        await loadAllActivities();

    } catch (error) {

        console.error("Fout bij bewerken activiteit:", error);

        showModalMessage(
            message,
            error.message || "De wijziging kon niet worden opgeslagen.",
            "error"
        );

    } finally {

        if (document.body.contains(saveButton)) {

            saveButton.disabled = false;
            saveButton.textContent = "Wijzigingen opslaan";
        }
    }
}


// ==========================================
// DATUM OMZETTEN NAAR DATETIME-LOCAL
// ==========================================

function toDateTimeLocal(dateValue) {

    const date = parseActivityDate(dateValue);

    if (!date) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${year}-${month}-${day}T${hours}:${minutes}`;
}


// ==========================================
// MELDING IN BEWERKVENSTER
// ==========================================

function showModalMessage(element, message, type) {

    if (!element) return;

    element.textContent = message;
    element.hidden = false;

    element.className = `edit-activity-message ${type}`;
}


// ==========================================
// ACTIVITEIT GROEPEREN
// ==========================================

function getDateGroup(dateValue) {

    const date = parseActivityDate(dateValue);
    const today = new Date();

    if (!date) {
        return "Eerder";
    }

    const isToday =
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate();

    return isToday ? "Vandaag" : "Eerder";
}


// ==========================================
// TYPE VOORRAADBEWEGING VERTALEN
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

        "FELL_OFF": "Sensor is losgekomen of afgevallen",

        "REPLACE_MESSAGE": "Sensor geeft melding om te vervangen",

        "NOT_RESPONDING": "Sensor reageert niet",

        "NEEDLE_MISSING": "Naald ontbreekt",

        "OTHER": "Andere"
    };

    return reasons[reason] || reason || "Reden niet opgegeven";
}


// ==========================================
// TIJD WEERGEVEN
// ==========================================

function formatTime(dateValue) {

    const date = parseActivityDate(dateValue);

    if (!date) return "";

    return date.toLocaleTimeString("nl-BE", {
        hour: "2-digit",
        minute: "2-digit"
    });
}


// ==========================================
// DATUM EN TIJD WEERGEVEN
// ==========================================

function formatDateTime(dateValue) {

    const date = parseActivityDate(dateValue);

    if (!date) {
        return dateValue ? String(dateValue) : "-";
    }

    return date.toLocaleString("nl-BE", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}


// ==========================================
// ELEMENT ZICHTBAAR / ONZICHTBAAR
// ==========================================

function setState(id, visible) {

    const element = document.getElementById(id);

    if (element) {
        element.hidden = !visible;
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
// FOUTMELDING UIT API OPHALEN
// ==========================================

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
