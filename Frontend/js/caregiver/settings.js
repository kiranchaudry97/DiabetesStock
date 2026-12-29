document.addEventListener("DOMContentLoaded", () => {

    // =====================================================
    // 1. CONFIGURATIE
    // =====================================================

    const API_BASE_URL = "http://localhost:8080/api";

    let patients = [];
    let settingsInvitationLink = "";
    let currentWizardStep = 1;

    const $ = id => document.getElementById(id);

    const accountForm = $("accountForm");
    const passwordForm = $("passwordForm");

    const accountFeedback = $("accountFeedback");
    const passwordFeedback = $("passwordFeedback");

    const patientsTableBody = $("patientsTableBody");
    const patientsEmpty = $("patientsEmpty");
    const patientCount = $("patientCount");

    const patientModal = $("patientModal");
    const patientViewModal = $("patientViewModal");

    const wizardStep1 = $("wizardStep1");
    const wizardStep2 = $("wizardStep2");
    const wizardSuccess = $("wizardSuccess");
    const wizardActions = $("wizardActions");

    const wizardNextButton = $("wizardNextButton");
    const wizardBackButton = $("wizardBackButton");
    const wizardCreateButton = $("wizardCreateButton");

    const patientStepOneForm = $("patientStepOneForm");


    // =====================================================
    // 2. AUTHENTICATIE
    // =====================================================

    function getBasicAuth() {
        return sessionStorage.getItem("basicAuth");
    }

    function encodeBasicAuth(email, password) {

        return "Basic " + btoa(
            unescape(
                encodeURIComponent(`${email}:${password}`)
            )
        );
    }

    function updateStoredBasicAuth(newEmail, newPassword = null) {

        const current = getBasicAuth();

        if (!current || !current.startsWith("Basic ")) {
            return;
        }

        try {

            const decoded = decodeURIComponent(
                escape(atob(current.slice(6)))
            );

            const separator = decoded.indexOf(":");

            if (separator < 0) return;

            const oldPassword = decoded.slice(separator + 1);

            sessionStorage.setItem(
                "basicAuth",
                encodeBasicAuth(
                    newEmail,
                    newPassword ?? oldPassword
                )
            );

        } catch (error) {
            console.error("Authenticatie bijwerken mislukt:", error);
        }
    }


    // =====================================================
    // 3. API REQUEST
    // =====================================================

    async function apiRequest(endpoint, options = {}) {

        const basicAuth = getBasicAuth();

        if (!basicAuth) {
            throw new Error("Je sessie is verlopen. Log opnieuw in.");
        }

        const response = await fetch(
            `${API_BASE_URL}${endpoint}`,
            {
                ...options,

                headers: {
                    Authorization: basicAuth,
                    Accept: "application/json",

                    ...(options.body
                        ? { "Content-Type": "application/json" }
                        : {}),

                    ...options.headers
                }
            }
        );

        const responseText = await response.text();

        let data = null;

        try {
            data = responseText ? JSON.parse(responseText) : null;
        } catch {
            data = responseText;
        }

        if (!response.ok) {

            if (response.status === 401) {
                throw new Error(
                    "Je aanmeldgegevens zijn niet meer geldig. Log opnieuw in."
                );
            }

            if (response.status === 403) {
                throw new Error("Je hebt geen toegang tot deze gegevens.");
            }

            const message =
                typeof data === "object" && data
                    ? data.message || data.detail || data.error || data.title
                    : data;

            throw new Error(
                message || `Er is een fout opgetreden (${response.status}).`
            );
        }

        return data;
    }


    // =====================================================
    // 4. HULPFUNCTIES
    // =====================================================

    function showFeedback(element, message, type = "success") {

        if (!element) return;

        element.textContent = message;
        element.className = `feedback ${type}`;
    }

    function clearFeedback(element) {

        if (!element) return;

        element.textContent = "";
        element.className = "feedback";
    }

    function escapeHTML(value) {

        return String(value ?? "").replace(
            /[&<>"']/g,
            character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            })[character]
        );
    }

    function splitName(fullName = "") {

        const parts = fullName.trim().split(/\s+/).filter(Boolean);

        return {
            firstName: parts.shift() || "",
            lastName: parts.join(" ")
        };
    }

    function getInitials(firstName, lastName) {

        return (
            (firstName?.trim()?.[0] || "") +
            (lastName?.trim()?.[0] || "")
        ).toUpperCase() || "Z";
    }

    function updateCaregiverHeader(firstName, lastName) {

        const fullName =
            `${firstName || ""} ${lastName || ""}`.trim()
            || "Zorgverlener";

        if ($("caregiverName")) {
            $("caregiverName").textContent = fullName;
        }

        if ($("caregiverAvatar")) {
            $("caregiverAvatar").textContent =
                getInitials(firstName, lastName);
        }

        if ($("accountDisplayName")) {
            $("accountDisplayName").textContent = fullName;
        }
    }


    // =====================================================
    // 5. TABS
    // =====================================================

    function switchTab(tabName) {

        const selectedTab =
            tabName === "patients" ? "patients" : "account";

        document.querySelectorAll(".settings-tab").forEach(tab => {

            const active = tab.dataset.tab === selectedTab;

            tab.classList.toggle("active", active);
            tab.setAttribute("aria-selected", String(active));

        });

        document.querySelectorAll(".settings-content").forEach(content => {
            content.classList.remove("active");
        });

        const target = $(
            selectedTab === "patients"
                ? "patientsTab"
                : "accountTab"
        );

        target?.classList.add("active");

        if (selectedTab === "patients") {
            loadPatients();
        }
    }

    window.switchSettingsTab = switchTab;

    document.querySelectorAll(".settings-tab").forEach(tab => {

        tab.addEventListener("click", event => {

            event.preventDefault();

            switchTab(tab.dataset.tab);

        });

    });


    // =====================================================
    // 6. ACCOUNTGEGEVENS OPHALEN
    // =====================================================

    async function loadAccount() {

        try {

            const user = await apiRequest("/users/me");

            const name = splitName(user.naam || "");

            if ($("accountFirstName")) {
                $("accountFirstName").value = name.firstName;
            }

            if ($("accountLastName")) {
                $("accountLastName").value = name.lastName;
            }

            if ($("accountEmail")) {
                $("accountEmail").value = user.email || "";
            }

            if ($("accountNationalNumber")) {
                $("accountNationalNumber").value =
                    user.rijksregisternummer || "";
            }

            updateCaregiverHeader(
                name.firstName,
                name.lastName
            );

        } catch (error) {

            showFeedback(
                accountFeedback,
                error.message,
                "error"
            );

        }
    }


    // =====================================================
    // 7. ACCOUNTGEGEVENS OPSLAAN
    // PUT /api/users/me
    // =====================================================

    accountForm?.addEventListener("submit", async event => {

        event.preventDefault();

        clearFeedback(accountFeedback);

        const voornaam = $("accountFirstName").value.trim();
        const achternaam = $("accountLastName").value.trim();
        const email = $("accountEmail").value.trim();

        const rijksregisternummer =
            $("accountNationalNumber").value.trim();

        if (!voornaam || !achternaam || !email) {

            showFeedback(
                accountFeedback,
                "Vul alle verplichte velden in.",
                "error"
            );

            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

            showFeedback(
                accountFeedback,
                "Vul een geldig e-mailadres in.",
                "error"
            );

            return;
        }

        const submitButton =
            accountForm.querySelector('[type="submit"]');

        if (submitButton) submitButton.disabled = true;

        try {

            const result = await apiRequest("/users/me", {

                method: "PUT",

                body: JSON.stringify({
                    voornaam,
                    achternaam,
                    email,
                    rijksregisternummer
                })

            });

            updateStoredBasicAuth(result?.email || email);

            updateCaregiverHeader(voornaam, achternaam);

            showFeedback(
                accountFeedback,
                "Je accountgegevens zijn succesvol opgeslagen."
            );

        } catch (error) {

            showFeedback(
                accountFeedback,
                error.message,
                "error"
            );

        } finally {

            if (submitButton) submitButton.disabled = false;

        }
    });


    // =====================================================
    // 8. WACHTWOORD TONEN / VERBERGEN
    // =====================================================

    document.querySelectorAll("[data-password-toggle]").forEach(button => {

        button.addEventListener("click", () => {

            const input = $(button.dataset.passwordToggle);

            if (!input) return;

            const icon = button.querySelector("i");

            input.type =
                input.type === "password" ? "text" : "password";

            if (icon) {

                icon.classList.toggle(
                    "fa-eye",
                    input.type === "password"
                );

                icon.classList.toggle(
                    "fa-eye-slash",
                    input.type === "text"
                );

            }

        });

    });


    // =====================================================
    // 9. WACHTWOORD WIJZIGEN
    // PUT /api/users/me/password
    // =====================================================

    passwordForm?.addEventListener("submit", async event => {

        event.preventDefault();

        clearFeedback(passwordFeedback);

        const huidigWachtwoord = $("currentPassword").value;
        const nieuwWachtwoord = $("newPassword").value;
        const bevestigWachtwoord = $("confirmPassword").value;

        if (!huidigWachtwoord || !nieuwWachtwoord || !bevestigWachtwoord) {

            showFeedback(
                passwordFeedback,
                "Vul alle wachtwoordvelden in.",
                "error"
            );

            return;
        }

        if (nieuwWachtwoord.length < 8) {

            showFeedback(
                passwordFeedback,
                "Je nieuwe wachtwoord moet minstens 8 tekens bevatten.",
                "error"
            );

            return;
        }

        if (nieuwWachtwoord !== bevestigWachtwoord) {

            showFeedback(
                passwordFeedback,
                "De nieuwe wachtwoorden komen niet overeen.",
                "error"
            );

            return;
        }

        if (huidigWachtwoord === nieuwWachtwoord) {

            showFeedback(
                passwordFeedback,
                "Je nieuwe wachtwoord moet verschillen van je huidige wachtwoord.",
                "error"
            );

            return;
        }

        const submitButton =
            passwordForm.querySelector('[type="submit"]');

        if (submitButton) submitButton.disabled = true;

        try {

            await apiRequest("/users/me/password", {

                method: "PUT",

                body: JSON.stringify({
                    huidigWachtwoord,
                    nieuwWachtwoord,
                    bevestigWachtwoord
                })

            });

            updateStoredBasicAuth(
                $("accountEmail").value.trim(),
                nieuwWachtwoord
            );

            passwordForm.reset();

            showFeedback(
                passwordFeedback,
                "Je wachtwoord is succesvol gewijzigd."
            );

        } catch (error) {

            showFeedback(
                passwordFeedback,
                error.message,
                "error"
            );

        } finally {

            if (submitButton) submitButton.disabled = false;

        }
    });


    // =====================================================
    // 10. ALLE PATIËNTEN OPHALEN
    // GET /api/users/patients
    // =====================================================

    async function loadPatients() {

        if (!patientsTableBody) return;

        patientsTableBody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align:center; padding:25px;">
                    <i class="fa-solid fa-spinner fa-spin"></i>
                    Patiënten laden...
                </td>
            </tr>
        `;

        if (patientsEmpty) {
            patientsEmpty.style.display = "none";
        }

        try {

            const result = await apiRequest("/users/patients");

            patients = Array.isArray(result) ? result : [];

            renderPatients();

        } catch (error) {

            console.error("Patiënten laden mislukt:", error);

            patientsTableBody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align:center; padding:25px; color:#cf4c43;">
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;

            if (patientCount) {
                patientCount.textContent = "–";
            }

        }
    }


    // =====================================================
    // 11. PATIËNTEN WEERGEVEN
    // =====================================================

    function renderPatients() {

        if (!patientsTableBody) return;

        patientsTableBody.innerHTML = "";

        if (patientCount) {
            patientCount.textContent = patients.length;
        }

        if (patients.length === 0) {

            if (patientsEmpty) {
                patientsEmpty.style.display = "block";
            }

            return;
        }

        if (patientsEmpty) {
            patientsEmpty.style.display = "none";
        }

        patients.forEach(patient => {

            const active = Boolean(patient.actief);

            const row = document.createElement("tr");

            row.innerHTML = `

                <td class="patient-name">
                    ${escapeHTML(patient.naam)}
                </td>

                <td>
                    ${escapeHTML(patient.email)}
                </td>

                <td>
                    <span class="status ${active ? "" : "inactive"}">
                        ${active ? "Actief" : "Inactief"}
                    </span>
                </td>

                <td>

                    <button
                        type="button"
                        class="table-action"
                        title="Gegevens bekijken"
                        data-patient-action="view"
                        data-patient-id="${escapeHTML(patient.id)}">

                        <i class="fa-regular fa-eye"></i>

                    </button>

                    <button
                        type="button"
                        class="table-action"
                        title="${active ? "Deactiveren" : "Activeren"}"
                        data-patient-action="${active ? "deactivate" : "activate"}"
                        data-patient-id="${escapeHTML(patient.id)}">

                        <i class="fa-solid ${active ? "fa-user-slash" : "fa-user-check"}"></i>

                    </button>

                    <button
                        type="button"
                        class="table-action danger"
                        title="Verwijderen"
                        data-patient-action="delete"
                        data-patient-id="${escapeHTML(patient.id)}">

                        <i class="fa-regular fa-trash-can"></i>

                    </button>

                </td>
            `;

            patientsTableBody.appendChild(row);

        });
    }


    // =====================================================
    // 12. PATIËNTGEGEVENS BEKIJKEN
    // =====================================================

    async function viewPatient(patient) {

        if (!patient) return;

        $("viewPatientName").textContent = patient.naam || "-";
        $("viewPatientEmail").textContent = patient.email || "-";

        $("viewPatientNationalNumber").textContent =
            patient.rijksregisternummer || "Niet beschikbaar";

        $("viewPatientStatus").textContent =
            patient.actief ? "Actief" : "Inactief";

        patientViewModal?.classList.add("show");

        try {

            const details = await apiRequest(
                `/users/${encodeURIComponent(patient.id)}`
            );

            $("viewPatientName").textContent =
                details.naam || patient.naam || "-";

            $("viewPatientEmail").textContent =
                details.email || patient.email || "-";

            $("viewPatientNationalNumber").textContent =
                details.rijksregisternummer || "Niet beschikbaar";

            $("viewPatientStatus").textContent =
                details.actief ? "Actief" : "Inactief";

        } catch (error) {

            console.warn(
                "Volledige patiëntgegevens ophalen mislukt:",
                error
            );

        }
    }

    function closePatientView() {
        patientViewModal?.classList.remove("show");
    }

    $("closePatientViewModal")?.addEventListener(
        "click",
        closePatientView
    );

    $("closePatientViewButton")?.addEventListener(
        "click",
        closePatientView
    );

    patientViewModal?.addEventListener("click", event => {

        if (event.target === patientViewModal) {
            closePatientView();
        }

    });


    // =====================================================
    // 13. PATIËNTENACTIES
    // =====================================================

    patientsTableBody?.addEventListener("click", async event => {

        const button = event.target.closest("[data-patient-action]");

        if (!button) return;

        const id = button.dataset.patientId;
        const action = button.dataset.patientAction;

        const patient = patients.find(
            item => String(item.id) === String(id)
        );

        if (!patient) return;

        if (action === "view") {
            await viewPatient(patient);
            return;
        }

        if (action === "delete") {

            if (!confirm(
                `Weet je zeker dat je het account van ${patient.naam} wilt verwijderen?`
            )) return;

        }

        if (action === "deactivate") {

            if (!confirm(
                `Wil je het account van ${patient.naam} deactiveren?`
            )) return;

        }

        if (action === "activate") {

            if (!confirm(
                `Wil je het account van ${patient.naam} opnieuw activeren?`
            )) return;

        }

        button.disabled = true;

        try {

            if (action === "delete") {

                await apiRequest(
                    `/users/patients/${encodeURIComponent(id)}`,
                    { method: "DELETE" }
                );

            } else if (action === "deactivate") {

                await apiRequest(
                    `/users/${encodeURIComponent(id)}/deactivate`,
                    { method: "PUT" }
                );

            } else if (action === "activate") {

                await apiRequest(
                    `/users/${encodeURIComponent(id)}/activate`,
                    { method: "PUT" }
                );

            }

            await loadPatients();

        } catch (error) {

            alert(error.message);
            button.disabled = false;

        }

    });


    // =====================================================
    // 14. RIJKSREGISTERNUMMER CONTROLEREN
    // =====================================================

    function controleerRijksregisternummer(waarde) {

        const nummer = waarde.replace(/[.\s-]/g, "");

        if (!/^\d{11}$/.test(nummer)) {
            return false;
        }

        const geboorte = nummer.substring(0, 6);
        const controle = Number(nummer.substring(9, 11));

        const geboorteJaar = Number(geboorte.substring(0, 2));

        const maand = Number(geboorte.substring(2, 4));
        const dag = Number(geboorte.substring(4, 6));

        let geldigeDatum = false;

        for (const jaar of [
            1900 + geboorteJaar,
            2000 + geboorteJaar
        ]) {

            const datum = new Date(jaar, maand - 1, dag);

            if (
                datum.getFullYear() === jaar &&
                datum.getMonth() === maand - 1 &&
                datum.getDate() === dag
            ) {
                geldigeDatum = true;
                break;
            }

        }

        if (!geldigeDatum) return false;

        const basis = Number(nummer.substring(0, 9));

        if (97 - (basis % 97) === controle) {
            return true;
        }

        const basis2000 = Number("2" + nummer.substring(0, 9));

        return 97 - (basis2000 % 97) === controle;
    }


    // =====================================================
    // 15. PATIËNT TOEVOEGEN - MODAL
    // =====================================================

    function resetWizard() {

        currentWizardStep = 1;

        patientStepOneForm?.reset();

        clearFeedback($("patientFormFeedback"));

        wizardStep1?.classList.add("active");
        wizardStep2?.classList.remove("active");
        wizardSuccess?.classList.remove("active");

        if (wizardActions) {
            wizardActions.style.display = "flex";
        }

        if (wizardBackButton) {
            wizardBackButton.style.display = "none";
        }

        if (wizardNextButton) {
            wizardNextButton.style.display = "inline-flex";
        }

        if (wizardCreateButton) {

            wizardCreateButton.style.display = "none";
            wizardCreateButton.disabled = false;

            wizardCreateButton.innerHTML =
                '<i class="fa-solid fa-check"></i> Patiënt aanmaken';

        }

        document.querySelectorAll(".wizard-step-indicator").forEach(step => {
            step.classList.remove("active", "completed");
        });

        document.querySelector('[data-wizard-step="1"]')
            ?.classList.add("active");

        if ($("settingsInvitationLink")) {
            $("settingsInvitationLink").value = "";
        }

        settingsInvitationLink = "";

    }

    function openPatientModal() {

        resetWizard();

        patientModal?.classList.add("show");

    }

    function closePatientModal() {

        patientModal?.classList.remove("show");

        resetWizard();

    }

    $("openPatientModal")?.addEventListener(
        "click",
        openPatientModal
    );

    $("closePatientModal")?.addEventListener(
        "click",
        closePatientModal
    );

    $("wizardCancelButton")?.addEventListener(
        "click",
        closePatientModal
    );

    $("wizardFinishButton")?.addEventListener(
        "click",
        closePatientModal
    );

    patientModal?.addEventListener("click", event => {

        if (event.target === patientModal) {
            closePatientModal();
        }

    });

    document.addEventListener("keydown", event => {

        if (event.key !== "Escape") return;

        if (patientModal?.classList.contains("show")) {
            closePatientModal();
        }

        if (patientViewModal?.classList.contains("show")) {
            closePatientView();
        }

    });


    // =====================================================
    // 16. WIZARD STAP 1 - VOLGENDE
    // =====================================================

    wizardNextButton?.addEventListener("click", () => {

        if (!patientStepOneForm?.reportValidity()) {
            return;
        }

        const firstName =
            $("patientFirstName").value.trim();

        const lastName =
            $("patientLastName").value.trim();

        const email =
            $("patientEmail").value.trim();

        const nationalNumber =
            $("patientNationalNumber").value.trim();

        $("previewPatientName").textContent =
            `${firstName} ${lastName}`;

        $("previewPatientEmail").textContent = email;

        if ($("previewPatientNationalNumber")) {
            $("previewPatientNationalNumber").textContent =
                nationalNumber || "-";
        }

        clearFeedback($("patientFormFeedback"));

        currentWizardStep = 2;

        wizardStep1.classList.remove("active");
        wizardStep2.classList.add("active");

        document.querySelector('[data-wizard-step="1"]')
            ?.classList.add("completed");

        document.querySelector('[data-wizard-step="2"]')
            ?.classList.add("active");

        wizardNextButton.style.display = "none";
        wizardBackButton.style.display = "inline-flex";
        wizardCreateButton.style.display = "inline-flex";

    });


    // =====================================================
    // 17. WIZARD STAP 2 - VORIGE
    // =====================================================

    wizardBackButton?.addEventListener("click", () => {

        currentWizardStep = 1;

        wizardStep2.classList.remove("active");
        wizardStep1.classList.add("active");

        document.querySelector('[data-wizard-step="1"]')
            ?.classList.remove("completed");

        document.querySelector('[data-wizard-step="2"]')
            ?.classList.remove("active");

        wizardBackButton.style.display = "none";
        wizardNextButton.style.display = "inline-flex";
        wizardCreateButton.style.display = "none";

    });


    // =====================================================
    // 18. PATIËNT AANMAKEN
    // POST /api/users/patients
    // =====================================================

    wizardCreateButton?.addEventListener("click", async () => {

        const feedback = $("patientFormFeedback");

        clearFeedback(feedback);

        const firstName =
            $("patientFirstName").value.trim();

        const lastName =
            $("patientLastName").value.trim();

        const email =
            $("patientEmail").value.trim();

        const nationalNumber =
            $("patientNationalNumber").value.trim();

        if (!firstName || !lastName || !email || !nationalNumber) {

            showFeedback(
                feedback,
                "Vul alle verplichte velden in.",
                "error"
            );

            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

            showFeedback(
                feedback,
                "Vul een geldig e-mailadres in.",
                "error"
            );

            return;
        }

        if (!controleerRijksregisternummer(nationalNumber)) {

            showFeedback(
                feedback,
                "Controleer het rijksregisternummer. Gebruik JJ.MM.DD-XXX.XX.",
                "error"
            );

            return;
        }

        const naam = `${firstName} ${lastName}`.trim();

        wizardCreateButton.disabled = true;

        wizardCreateButton.innerHTML =
            '<i class="fa-solid fa-spinner fa-spin"></i> Bezig...';

        try {

            const result = await apiRequest("/users/patients", {

                method: "POST",

                body: JSON.stringify({
                    naam,
                    email,
                    rijksregisternummer: nationalNumber
                })

            });

            if (!result?.patient) {
                throw new Error(
                    "De patiënt werd niet correct aangemaakt."
                );
            }

            if (!result?.uitnodigingslink) {
                throw new Error(
                    "De patiënt is aangemaakt, maar de backend heeft geen activatielink teruggestuurd."
                );
            }

            // Unieke activatielink uit de backend bewaren
            settingsInvitationLink = result.uitnodigingslink;

            // Naam en link weergeven
            $("successPatientName").textContent =
                result.patient.naam || naam;

            $("settingsInvitationLink").value =
                settingsInvitationLink;

            // Succesvenster tonen
            wizardActions.style.display = "none";

            wizardStep1.classList.remove("active");
            wizardStep2.classList.remove("active");

            wizardSuccess.classList.add("active");

            // Patiëntenlijst vernieuwen
            await loadPatients();

        } catch (error) {

            console.error("Patiënt aanmaken mislukt:", error);

            showFeedback(
                feedback,
                error.message || "De patiënt kon niet worden aangemaakt.",
                "error"
            );

        } finally {

            wizardCreateButton.disabled = false;

            wizardCreateButton.innerHTML =
                '<i class="fa-solid fa-check"></i> Patiënt aanmaken';

        }

    });


    // =====================================================
    // 19. ACTIVATIELINK KOPIËREN
    // =====================================================

    $("settingsCopyInvitationLink")?.addEventListener(
        "click",
        async () => {

            if (!settingsInvitationLink) {
                alert("Er is geen activatielink beschikbaar.");
                return;
            }

            const button = $("settingsCopyInvitationLink");

            try {

                await navigator.clipboard.writeText(
                    settingsInvitationLink
                );

                button.innerHTML =
                    '<i class="fa-solid fa-check"></i> Gekopieerd!';

            } catch (error) {

                const input = $("settingsInvitationLink");

                if (input) {

                    input.focus();
                    input.select();

                    const copied = document.execCommand("copy");

                    if (copied) {

                        button.innerHTML =
                            '<i class="fa-solid fa-check"></i> Gekopieerd!';

                    } else {

                        alert(
                            "Kopiëren is niet gelukt. Kopieer de link handmatig."
                        );

                    }

                }

            }

        }
    );


    // =====================================================
    // 20. UITLOGGEN
    // =====================================================

    $("logoutButton")?.addEventListener("click", () => {

        sessionStorage.removeItem("basicAuth");

    });


    // =====================================================
    // 21. INITIALISATIE
    // =====================================================

    loadAccount();
    loadPatients();

});