
const API_BASE_URL = "http://localhost:8080/api";

// Paden naar dashboards
const PATIENT_DASHBOARD =
    "pages/patient/patient-dashboard.html";

const CAREGIVER_DASHBOARD =
    "pages/caregiver/caregiver-dashboard.html";

// ==========================================
// LOGIN INITIALISEREN
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    const loginForm = document.getElementById("loginForm");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const rememberMe = document.getElementById("rememberMe");
    const togglePassword = document.getElementById("togglePassword");

    if (!loginForm || !emailInput || !passwordInput) {
        console.error("Loginformulier of invoervelden niet gevonden.");
        return;
    }

    // ==========================================
    // REMEMBER ME
    // ==========================================

    function loadRememberedEmail() {

        const savedEmail = localStorage.getItem("rememberedEmail");

        if (savedEmail && rememberMe) {
            emailInput.value = savedEmail;
            rememberMe.checked = true;
        }
    }

    function saveRememberedEmail(email) {

        if (rememberMe && rememberMe.checked) {
            localStorage.setItem("rememberedEmail", email);
        } else {
            localStorage.removeItem("rememberedEmail");
        }
    }

    loadRememberedEmail();

    // ==========================================
    // MELDING WEERGEVEN
    // ==========================================

    function showMessage(message, type) {

        let loginMessage = document.getElementById("loginMessage");

        // Indien het element ontbreekt, automatisch aanmaken.
        if (!loginMessage) {

            loginMessage = document.createElement("div");

            loginMessage.id = "loginMessage";
            loginMessage.className = "message";
            loginMessage.setAttribute("role", "alert");

            loginForm.prepend(loginMessage);
        }

        loginMessage.textContent = message;
        loginMessage.className = "message";

        if (message) {
            loginMessage.classList.add("visible", type);
        }
    }

    // ==========================================
    // LOADING STATUS
    // ==========================================

    function setLoading(isLoading) {

        const loginButton =
            loginForm.querySelector(".login-button");

        if (!loginButton) {
            return;
        }

        loginButton.disabled = isLoading;

        loginButton.textContent = isLoading
            ? "Even geduld..."
            : "Inloggen";
    }

    // ==========================================
    // WACHTWOORD TONEN / VERBERGEN
    // ==========================================

    if (togglePassword) {

        togglePassword.addEventListener("click", () => {

            const showPassword =
                passwordInput.type === "password";

            passwordInput.type = showPassword
                ? "text"
                : "password";

            togglePassword.textContent = showPassword
                ? "Verbergen"
                : "Tonen";
        });
    }

    // ==========================================
    // LOGINFORMULIER VERZENDEN
    // ==========================================

    loginForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {

            showMessage(
                "Vul je e-mailadres en wachtwoord in.",
                "error"
            );

            return;
        }

        setLoading(true);
        showMessage("", "");

        try {

            // HTTP Basic Authentication
            const basicAuth = "Basic " + btoa(
                unescape(
                    encodeURIComponent(`${email}:${password}`)
                )
            );

            // Ingelogde gebruiker ophalen
            const response = await fetch(
                `${API_BASE_URL}/users/me`,
                {
                    method: "GET",
                    headers: {
                        "Authorization": basicAuth,
                        "Accept": "application/json"
                    }
                }
            );

            if (response.status === 401) {
                throw new Error(
                    "Ongeldig e-mailadres of wachtwoord."
                );
            }

            if (response.status === 403) {
                throw new Error(
                    "Je hebt geen toegang tot deze applicatie."
                );
            }

            if (!response.ok) {
                throw new Error(
                    `Inloggen mislukt. Foutcode: ${response.status}`
                );
            }

            const user = await response.json();

            // Gebruikersgegevens controleren
            if (!user.id || !user.email || !user.rol) {
                throw new Error(
                    "De gebruikersgegevens zijn onvolledig."
                );
            }

            // Gebruikersrol controleren
            if (
                user.rol !== "PATIENT" &&
                user.rol !== "CAREGIVER"
            ) {
                throw new Error("Onbekende gebruikersrol.");
            }

            // Remember Me
            saveRememberedEmail(email);

            // Vorige sessiegegevens verwijderen
            sessionStorage.clear();

            // Gebruikersgegevens bewaren
            sessionStorage.setItem("userId", user.id);
            sessionStorage.setItem("userName", user.naam || user.email);
            sessionStorage.setItem("userEmail", user.email);
            sessionStorage.setItem("userRole", user.rol);

            // Authenticatie bewaren
            sessionStorage.setItem("basicAuth", basicAuth);

            showMessage("Inloggen gelukt!", "success");

            // Doorsturen naar juiste dashboard
            if (user.rol === "PATIENT") {

                window.location.href = PATIENT_DASHBOARD;

            } else if (user.rol === "CAREGIVER") {

                window.location.href = CAREGIVER_DASHBOARD;
            }

        } catch (error) {

            console.error("Loginfout:", error);

            showMessage(
                error.message || "Er is een fout opgetreden.",
                "error"
            );

        } finally {

            setLoading(false);
        }
    });
});
