
const API_BASE_URL = "http://localhost:8080/api";

// Materiaal-ID voor Sensoren in de databank.
const SENSOR_MATERIAL_ID = 1;


// ==========================================
// PAGINA INITIALISEREN
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    if (!checkAuthentication()) {
        return;
    }

    initializeUser();
    initializeDates();
    initializeForm();

    // Bestaande defectmeldingen ophalen.
    await haalDefectmeldingenOp();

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

function initializeUser() {

    const userName =
        sessionStorage.getItem("userName") || "Patiënt";

    const firstName = userName.split(" ")[0];

    setText("userName", userName);

    setText(
        "userAvatar",
        firstName.charAt(0).toUpperCase()
    );

}


// ==========================================
// DATUMVELDEN INITIALISEREN
// ==========================================

function initializeDates() {

    const installationDate =
        document.getElementById("installationDate");

    const defectDate =
        document.getElementById("defectDate");

    const today = getTodayDate();

    if (!installationDate || !defectDate) {
        return;
    }

    installationDate.max = today;
    defectDate.max = today;

    installationDate.addEventListener("change", () => {

        if (installationDate.value) {

            defectDate.min = installationDate.value;

            if (
                defectDate.value &&
                defectDate.value < installationDate.value
            ) {
                defectDate.value = "";
            }

        } else {

            defectDate.removeAttribute("min");

        }

        clearMessage();

    });

    defectDate.addEventListener("change", () => {
        clearMessage();
    });

}


function getTodayDate() {

    const today = new Date();

    return new Date(
        today.getTime() -
        today.getTimezoneOffset() * 60000
    ).toISOString().split("T")[0];

}


// ==========================================
// FORMULIER INITIALISEREN
// ==========================================

function initializeForm() {

    const form =
        document.getElementById("defectReportForm");

    if (!form) {
        return;
    }

    form.addEventListener(
        "submit",
        registreerDefectmelding
    );

}


// ==========================================
// DATUMVALIDATIE
// ==========================================

function validateDates() {

    const installationDate =
        document.getElementById("installationDate").value;

    const defectDate =
        document.getElementById("defectDate").value;

    const today = getTodayDate();

    if (!installationDate || !defectDate) {

        showMessage(
            "Vul de installatie- en defectdatum in.",
            "error"
        );

        return false;
    }

    if (installationDate > today) {

        showMessage(
            "De installatiedatum mag niet in de toekomst liggen.",
            "error"
        );

        return false;
    }

    if (defectDate > today) {

        showMessage(
            "De defectdatum mag niet in de toekomst liggen.",
            "error"
        );

        return false;
    }

    if (defectDate < installationDate) {

        showMessage(
            "De defectdatum mag niet vóór de installatiedatum liggen.",
            "error"
        );

        return false;
    }

    return true;

}


// ==========================================
// DEFECTMELDING REGISTREREN
// POST /api/defect-reports
// ==========================================

async function registreerDefectmelding(event) {

    event.preventDefault();

    const form =
        document.getElementById("defectReportForm");

    const submitButton =
        document.getElementById("defectSubmitButton");

    const patientId =
        Number(sessionStorage.getItem("userId"));

    if (!patientId || patientId <= 0) {

        showMessage(
            "Je gebruikersgegevens konden niet worden opgehaald. Log opnieuw in.",
            "error"
        );

        return;
    }

    const serienummer =
        document.getElementById("serialNumber").value.trim();

    const reden =
        document.getElementById("reason").value;

    const installatiedatum =
        document.getElementById("installationDate").value;

    const defectdatum =
        document.getElementById("defectDate").value;

    const opmerking =
        document.getElementById("description").value.trim();


    // Verplichte velden controleren.
    if (
        !serienummer ||
        !reden ||
        !installatiedatum ||
        !defectdatum
    ) {

        showMessage(
            "Vul alle verplichte velden in.",
            "error"
        );

        return;
    }


    if (serienummer.length > 100) {

        showMessage(
            "Het serienummer mag maximaal 100 tekens bevatten.",
            "error"
        );

        return;
    }


    if (opmerking.length > 255) {

        showMessage(
            "De extra toelichting mag maximaal 255 tekens bevatten.",
            "error"
        );

        return;
    }


    if (!validateDates()) {
        return;
    }


    // Request body volgens DefectReportRequest.
    const requestBody = {

        patientId: patientId,
        materialId: SENSOR_MATERIAL_ID,
        serienummer: serienummer,
        installatiedatum: installatiedatum,
        defectdatum: defectdatum,
        reden: reden,
        opmerking: opmerking || null

    };


    try {

        if (submitButton) {

            submitButton.disabled = true;
            submitButton.textContent = "Bezig met indienen...";

        }

        clearMessage();


        const response = await fetch(
            `${API_BASE_URL}/defect-reports`,
            {
                method: "POST",
                headers: getHeaders(),
                body: JSON.stringify(requestBody)
            }
        );


        if (!response.ok) {

            const errorMessage =
                await getErrorMessage(response);

            throw new Error(errorMessage);

        }


        const savedReport = await response.json();

        console.log(
            "Defectmelding succesvol geregistreerd:",
            savedReport
        );


        showMessage(
            `✓ Defectmelding succesvol ingediend!\n\n` +
            `Je defectmelding werd geregistreerd en kan worden opgevolgd.\n` +
            `Meldingsnummer: #${savedReport.id}`,
            "success"
        );


        // Formulier leegmaken.
        form.reset();

        // Datuminstellingen opnieuw toepassen.
        const installationDate =
            document.getElementById("installationDate");

        const defectDate =
            document.getElementById("defectDate");

        installationDate.max = getTodayDate();
        defectDate.max = getTodayDate();

        defectDate.removeAttribute("min");


        // Lijst vernieuwen zodat de nieuwe melding zichtbaar wordt.
        await haalDefectmeldingenOp();


    } catch (error) {

        console.error(
            "Fout bij registreren defectmelding:",
            error
        );

        showMessage(
            error.message ||
            "Er is een fout opgetreden bij het indienen van je defectmelding.",
            "error"
        );


    } finally {

        if (submitButton) {

            submitButton.disabled = false;
            submitButton.textContent = "⚠ Defectmelding indienen";

        }

    }

}


// ==========================================
// DEFECTMELDINGEN OPHALEN
// GET /api/defect-reports/patient/{patientId}
// ==========================================

async function haalDefectmeldingenOp() {

    const patientId =
        Number(sessionStorage.getItem("userId"));

    const loadingElement =
        document.getElementById("defectReportsLoading");

    const errorElement =
        document.getElementById("defectReportsError");

    const emptyElement =
        document.getElementById("defectReportsEmpty");

    const listElement =
        document.getElementById("defectReportsList");


    if (!listElement) {
        console.warn("Element defectReportsList niet gevonden.");
        return;
    }


    // Vorige meldingen en berichten verbergen.
    listElement.replaceChildren();

    setVisible(loadingElement, true);
    setVisible(errorElement, false);
    setVisible(emptyElement, false);


    try {

        const response = await fetch(
            `${API_BASE_URL}/defect-reports/patient/${patientId}`,
            {
                method: "GET",
                headers: getHeaders()
            }
        );


        if (!response.ok) {

            const errorMessage =
                await getErrorMessage(response);

            throw new Error(errorMessage);

        }


        const defectmeldingen = await response.json();


        if (!Array.isArray(defectmeldingen)) {
            throw new Error(
                "De ontvangen defectmeldingen hebben een ongeldig formaat."
            );
        }


        // Geen meldingen gevonden.
        if (defectmeldingen.length === 0) {

            setVisible(emptyElement, true);
            return;

        }


        // Meldingen onder elkaar weergeven.
        defectmeldingen.forEach(melding => {

            const meldingElement =
                maakDefectmeldingKaart(melding);

            listElement.appendChild(meldingElement);

        });


    } catch (error) {

        console.error(
            "Fout bij ophalen defectmeldingen:",
            error
        );

        if (errorElement) {

            errorElement.textContent =
                error.message ||
                "Je defectmeldingen konden niet worden opgehaald.";

            setVisible(errorElement, true);

        }


    } finally {

        setVisible(loadingElement, false);

    }

}


// ==========================================
// DEFECTMELDING KAART AANMAKEN
// ==========================================

function maakDefectmeldingKaart(melding) {

    const card = document.createElement("article");
    card.className = "defect-report-item";


    // Bovenste gedeelte.
    const header = document.createElement("div");
    header.className = "defect-report-item-header";


    const title = document.createElement("h3");

    title.textContent =
        `Defectmelding #${melding.id}`;


    const status = document.createElement("span");
    status.className =
        `defect-status ${getStatusClass(melding.status)}`;

    status.textContent =
        getStatusLabel(melding.status);


    header.appendChild(title);
    header.appendChild(status);


    // Details.
    const details = document.createElement("div");
    details.className = "defect-report-details";


    voegDetailToe(
        details,
        "Serienummer",
        melding.serienummer
    );

    voegDetailToe(
        details,
        "Installatiedatum",
        formatDate(melding.installatiedatum)
    );

    voegDetailToe(
        details,
        "Defectdatum",
        formatDate(melding.defectdatum)
    );

    voegDetailToe(
        details,
        "Reden",
        getReasonLabel(melding.reden)
    );


    if (melding.opmerking) {

        voegDetailToe(
            details,
            "Extra toelichting",
            melding.opmerking
        );

    }


    card.appendChild(header);
    card.appendChild(details);

    return card;

}


// ==========================================
// DETAIL TOEVOEGEN AAN KAART
// ==========================================

function voegDetailToe(container, label, value) {

    const detail = document.createElement("div");
    detail.className = "defect-report-detail";


    const labelElement = document.createElement("span");
    labelElement.className = "defect-detail-label";
    labelElement.textContent = label;


    const valueElement = document.createElement("span");
    valueElement.className = "defect-detail-value";

    valueElement.textContent =
        value !== null && value !== undefined && value !== ""
            ? value
            : "-";


    detail.appendChild(labelElement);
    detail.appendChild(valueElement);

    container.appendChild(detail);

}


// ==========================================
// STATUS VERTALEN
// ==========================================

function getStatusLabel(status) {

    const statussen = {

        "NIEUW": "Nieuw",

        "IN_BEHANDELING": "In behandeling",

        "AFGEHANDELD": "Afgehandeld"

    };

    return statussen[status] || status || "Onbekend";

}


function getStatusClass(status) {

    const statussen = {

        "NIEUW": "status-new",

        "IN_BEHANDELING": "status-processing",

        "AFGEHANDELD": "status-completed"

    };

    return statussen[status] || "status-unknown";

}


// ==========================================
// REDEN VERTALEN
// ==========================================

function getReasonLabel(reden) {

    const redenen = {

        "FELL_OFF": "Sensor is losgekomen of afgevallen",

        "REPLACE_MESSAGE": "Sensor geeft melding om te vervangen",

        "NOT_RESPONDING": "Sensor reageert niet",

        "NEEDLE_MISSING": "Naald ontbreekt",

        "OTHER": "Andere"

    };

    return redenen[reden] || reden || "-";

}


// ==========================================
// DATUM OMZETTEN
// ==========================================

function formatDate(dateString) {

    if (!dateString) {
        return "-";
    }

    const parts = dateString.split("-");

    if (parts.length !== 3) {
        return dateString;
    }

    return `${parts[2]}/${parts[1]}/${parts[0]}`;

}


// ==========================================
// ELEMENT TONEN / VERBERGEN
// ==========================================

function setVisible(element, visible) {

    if (!element) {
        return;
    }

    element.style.display = visible ? "block" : "none";

}


// ==========================================
// FOUTMELDING VAN BACKEND OPHALEN
// ==========================================

async function getErrorMessage(response) {

    try {

        const data = await response.json();

        if (data.detail) {
            return data.detail;
        }

        if (data.message) {
            return data.message;
        }

        if (data.error) {
            return data.error;
        }

        if (data.title) {
            return data.title;
        }

        return `De aanvraag is mislukt. (${response.status})`;

    } catch {

        return (
            `De aanvraag is mislukt. ` +
            `HTTP-status: ${response.status}.`
        );

    }

}


// ==========================================
// FEEDBACK TONEN
// ==========================================

function showMessage(message, type) {

    const messageElement =
        document.getElementById("defectMessage");

    if (!messageElement) {
        return;
    }

    messageElement.textContent = message;
    messageElement.style.display = "block";

    messageElement.classList.remove(
        "message-success",
        "message-error",
        "message-info"
    );

    messageElement.classList.add(
        `message-${type}`
    );

    messageElement.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });

}


// ==========================================
// FEEDBACK WISSEN
// ==========================================

function clearMessage() {

    const messageElement =
        document.getElementById("defectMessage");

    if (!messageElement) {
        return;
    }

    messageElement.textContent = "";
    messageElement.style.display = "none";

    messageElement.classList.remove(
        "message-success",
        "message-error",
        "message-info"
    );

}


// ==========================================
// TEKST INSTELLEN
// ==========================================

function setText(elementId, value) {

    const element =
        document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }

}
