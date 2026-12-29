
const API_BASE_URL = "http://localhost:8080/api";

let currentUser = null;
let isEditing = false;

// ==========================================
// AUTHENTICATIE
// ==========================================

function getAuthHeaders() {
    const auth = sessionStorage.getItem("basicAuth");

    if (!auth) {
        throw new Error("Je sessie is verlopen. Log opnieuw in.");
    }

    return {
        "Authorization": auth,
        "Content-Type": "application/json",
        "Accept": "application/json"
    };
}

function createBasicAuth(email, password) {
    return "Basic " + btoa(
        unescape(encodeURIComponent(`${email}:${password}`))
    );
}

function redirectToLogin() {
    sessionStorage.clear();
    window.location.href = "../../login.html";
}

// ==========================================
// API REQUEST
// ==========================================

async function apiRequest(endpoint, method = "GET", data = null) {
    const options = {
        method,
        headers: getAuthHeaders()
    };

    if (data !== null) {
        options.body = JSON.stringify(data);
    }

    const response = await fetch(
        `${API_BASE_URL}${endpoint}`,
        options
    );

    const responseText = await response.text();

    let result = {};

    if (responseText) {
        try {
            result = JSON.parse(responseText);
        } catch {
            result = { message: responseText };
        }
    }

    if (response.status === 401) {
        redirectToLogin();
        throw new Error("Je sessie is verlopen. Log opnieuw in.");
    }

    if (!response.ok) {
        throw new Error(
            result.detail ||
            result.message ||
            `Er is een fout opgetreden (${response.status}).`
        );
    }

    return result;
}

// ==========================================
// FEEDBACKMELDING
// ==========================================

function showMessage(message, type = "success") {
    let container = document.getElementById("settingsMessage");

    if (!container) {
        container = document.createElement("div");
        container.id = "settingsMessage";
        container.className = "settings-message";

        document.querySelector(".settings-container")
            ?.prepend(container);
    }

    container.textContent = message;
    container.className = `settings-message ${type}`;
    container.style.display = "block";
}

// ==========================================
// NAAM OPSPLITSEN
// ==========================================

function splitName(fullName) {
    const parts = (fullName || "").trim().split(/\s+/);

    return {
        firstName: parts.shift() || "",
        lastName: parts.join(" ")
    };
}

// ==========================================
// GEBRUIKER OPHALEN
// GET /api/users/me
// ==========================================

async function loadCurrentUser() {
    try {
        currentUser = await apiRequest("/users/me");

        if (currentUser.rol !== "PATIENT") {
            redirectToLogin();
            return;
        }

        sessionStorage.setItem("userId", currentUser.id);
        sessionStorage.setItem("userName", currentUser.naam);
        sessionStorage.setItem("userEmail", currentUser.email);

        displayAccountData();

    } catch (error) {
        console.error("Fout bij ophalen account:", error);
        showMessage(error.message, "error");
    }
}

// ==========================================
// ACCOUNTGEGEVENS TONEN
// ==========================================

function displayAccountData() {
    if (!currentUser) return;

    const name = splitName(currentUser.naam);

    const accountRows = document.querySelectorAll(
        ".account-details .account-row"
    );

    const values = [
        name.firstName,
        name.lastName || "--",
        currentUser.email,
        currentUser.rijksregisternummer || "Niet opgegeven"
    ];

    accountRows.forEach((row, index) => {
        const inputWrapper = row.querySelector(
            ".account-edit-input-wrapper"
        );

        if (inputWrapper) {
            inputWrapper.remove();
        }

        let value = row.querySelector(".account-value");

        if (!value) {
            value = document.createElement("span");
            value.className = "account-value";
            row.appendChild(value);
        }

        value.textContent = values[index] ?? "--";
    });

    const userName = document.getElementById("userName");
    const userAvatar = document.getElementById("userAvatar");

    if (userName) {
        userName.textContent = currentUser.naam;
    }

    if (userAvatar) {
        userAvatar.textContent =
            currentUser.naam.charAt(0).toUpperCase();
    }
}

// ==========================================
// ACCOUNT BEWERKEN
// ==========================================

function toggleAccountEditing() {
    if (isEditing || !currentUser) return;

    const accountRows = document.querySelectorAll(
        ".account-details .account-row"
    );

    const name = splitName(currentUser.naam);

    const values = [
        name.firstName,
        name.lastName,
        currentUser.email,
        currentUser.rijksregisternummer || ""
    ];

    const labels = [
        "Voornaam",
        "Achternaam",
        "E-mailadres",
        "Rijksregisternummer"
    ];

    const fields = [
        "firstName",
        "lastName",
        "email",
        "rijksregisternummer"
    ];

    accountRows.forEach((row, index) => {
        const valueElement = row.querySelector(".account-value");

        if (!valueElement) return;

        const input = document.createElement("input");

        input.type = index === 2 ? "email" : "text";
        input.value = values[index];
        input.className = "settings-account-input";
        input.dataset.field = fields[index];
        input.placeholder = labels[index];

        if (index === 3) {
            input.maxLength = 15;
            input.inputMode = "text";
        }

        const inputWrapper = document.createElement("div");
        inputWrapper.className = "account-edit-input-wrapper";

        inputWrapper.appendChild(input);

        valueElement.replaceWith(inputWrapper);
    });

    const actions = document.createElement("div");
    actions.className = "settings-edit-actions";
    actions.id = "settingsEditActions";

    actions.innerHTML = `
        <button type="button" class="settings-cancel-btn">
            Annuleren
        </button>

        <button type="button" class="settings-save-btn">
            Wijzigingen opslaan
        </button>
    `;

    document.querySelector(".account-content").appendChild(actions);

    // Annuleren
    actions.querySelector(".settings-cancel-btn")
        .addEventListener("click", () => {
            isEditing = false;
            actions.remove();
            displayAccountData();
        });

    // Opslaan
    actions.querySelector(".settings-save-btn")
        .addEventListener("click", (event) => {
            event.preventDefault();

            if (event.currentTarget.disabled) return;

            saveAccountData();
        });

    isEditing = true;
}

// ==========================================
// ACCOUNTGEGEVENS OPSLAAN
// PUT /api/users/me
// ==========================================

async function saveAccountData() {
    if (!currentUser || !isEditing) {
        showMessage(
            "De accountgegevens kunnen momenteel niet worden opgeslagen. Herlaad de pagina en probeer opnieuw.",
            "error"
        );
        return;
    }

    const inputs = document.querySelectorAll(
        ".settings-account-input"
    );

    if (inputs.length !== 4) {
        showMessage(
            "De accountvelden zijn niet correct gevonden. Herlaad de pagina en probeer opnieuw.",
            "error"
        );

        console.error(
            "Verwacht 4 accountvelden, gevonden:",
            inputs.length
        );

        return;
    }

    const values = {};

    inputs.forEach(input => {
        values[input.dataset.field] = input.value.trim();
    });

    if (
        !values.firstName ||
        !values.lastName ||
        !values.email ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)
    ) {
        showMessage(
            "Vul een geldige voornaam, achternaam en e-mailadres in.",
            "error"
        );
        return;
    }

    // Rijksregisternummer:
    // 97052312345 OF 97.05.23-123.45
    if (
        values.rijksregisternummer &&
        !/^(?:\d{11}|\d{2}\.\d{2}\.\d{2}-\d{3}\.\d{2})$/.test(
            values.rijksregisternummer
        )
    ) {
        showMessage(
            "Vul een geldig rijksregisternummer in.",
            "error"
        );
        return;
    }

    const saveButton = document.querySelector(".settings-save-btn");

    if (!saveButton) {
        showMessage(
            "De knop om op te slaan werd niet gevonden.",
            "error"
        );
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Opslaan...";

    try {
        const oldEmail = currentUser.email;

        const updatedUser = await apiRequest(
            "/users/me",
            "PUT",
            {
                voornaam: values.firstName,
                achternaam: values.lastName,
                email: values.email,
                rijksregisternummer:
                    values.rijksregisternummer || null
            }
        );

        currentUser = updatedUser;

        sessionStorage.setItem("userEmail", updatedUser.email);
        sessionStorage.setItem("userName", updatedUser.naam);

        // Basic Auth aanpassen als het e-mailadres gewijzigd is.
        if (oldEmail !== updatedUser.email) {
            const oldAuth = sessionStorage.getItem("basicAuth");

            const encodedCredentials = oldAuth.substring(6);

            const decoded = decodeURIComponent(
                escape(atob(encodedCredentials))
            );

            const password = decoded.substring(
                decoded.indexOf(":") + 1
            );

            sessionStorage.setItem(
                "basicAuth",
                createBasicAuth(updatedUser.email, password)
            );
        }

        isEditing = false;

        document.getElementById("settingsEditActions")?.remove();

        displayAccountData();

        showMessage(
            "Je accountgegevens zijn succesvol bijgewerkt.",
            "success"
        );

    } catch (error) {
        console.error("Opslaan mislukt:", error);

        showMessage(error.message, "error");

        saveButton.disabled = false;
        saveButton.textContent = "Wijzigingen opslaan";
    }
}

// ==========================================
// WACHTWOORDVEREISTEN
// ==========================================

function validatePassword(password) {
    return {
        length: password.length >= 8,
        uppercase: /[A-Z]/.test(password),
        number: /\d/.test(password),
        special: /[^a-zA-Z0-9]/.test(password)
    };
}

function updatePasswordRequirements() {
    const password = document.getElementById("newPassword").value;
    const requirements = validatePassword(password);

    const items = document.querySelectorAll(
        ".password-requirements li"
    );

    Object.values(requirements).forEach((valid, index) => {
        const item = items[index];

        if (item) {
            item.classList.toggle("valid", valid);
        }
    });
}

// ==========================================
// WACHTWOORD WIJZIGEN
// PUT /api/users/me/password
// ==========================================

async function changePassword() {
    const currentPassword =
        document.getElementById("currentPassword").value;

    const newPassword =
        document.getElementById("newPassword").value;

    const confirmPassword =
        document.getElementById("confirmPassword").value;

    if (!currentPassword || !newPassword || !confirmPassword) {
        showMessage("Vul alle wachtwoordvelden in.", "error");
        return;
    }

    const requirements = validatePassword(newPassword);

    if (Object.values(requirements).some(valid => !valid)) {
        showMessage(
            "Je nieuwe wachtwoord voldoet niet aan alle vereisten.",
            "error"
        );
        return;
    }

    if (newPassword !== confirmPassword) {
        showMessage(
            "De nieuwe wachtwoorden komen niet overeen.",
            "error"
        );
        return;
    }

    if (currentPassword === newPassword) {
        showMessage(
            "Je nieuwe wachtwoord moet verschillen van je huidige wachtwoord.",
            "error"
        );
        return;
    }

    const button = document.querySelector(".password-save-button");

    button.disabled = true;
    button.textContent = "Opslaan...";

    try {
        await apiRequest(
            "/users/me/password",
            "PUT",
            {
                huidigWachtwoord: currentPassword,
                nieuwWachtwoord: newPassword,
                bevestigWachtwoord: confirmPassword
            }
        );

        // Basic Auth vernieuwen met het nieuwe wachtwoord.
        sessionStorage.setItem(
            "basicAuth",
            createBasicAuth(currentUser.email, newPassword)
        );

        document.getElementById("currentPassword").value = "";
        document.getElementById("newPassword").value = "";
        document.getElementById("confirmPassword").value = "";

        updatePasswordRequirements();

        showMessage(
            "Je wachtwoord is succesvol gewijzigd.",
            "success"
        );

    } catch (error) {
        console.error("Wachtwoord wijzigen mislukt:", error);

        showMessage(error.message, "error");

    } finally {
        button.disabled = false;
        button.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="1.8"
                 stroke-linecap="round" stroke-linejoin="round">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>
                <path d="M17 21v-8H7v8M7 3v5h8"/>
            </svg>
            Wachtwoord opslaan
        `;
    }
}

// ==========================================
// WACHTWOORD TONEN / VERBERGEN
// ==========================================

function setupPasswordToggles() {
    document.querySelectorAll(".password-toggle").forEach(button => {
        button.addEventListener("click", () => {
            const input = button.parentElement.querySelector("input");

            if (!input) return;

            input.type = input.type === "password"
                ? "text"
                : "password";

            button.setAttribute(
                "aria-label",
                input.type === "password"
                    ? "Wachtwoord tonen"
                    : "Wachtwoord verbergen"
            );
        });
    });
}

// ==========================================
// INITIALISATIE
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
    const basicAuth = sessionStorage.getItem("basicAuth");
    const userRole = sessionStorage.getItem("userRole");

    if (!basicAuth || userRole !== "PATIENT") {
        redirectToLogin();
        return;
    }

    document.querySelector(".settings-edit-button")
        ?.addEventListener("click", toggleAccountEditing);

    document.querySelector(".password-save-button")
        ?.addEventListener("click", changePassword);

    document.getElementById("newPassword")
        ?.addEventListener("input", updatePasswordRequirements);

    setupPasswordToggles();

    await loadCurrentUser();
});
