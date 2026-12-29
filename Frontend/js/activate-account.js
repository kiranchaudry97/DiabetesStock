
document.addEventListener("DOMContentLoaded", () => {

    // =====================================================
    // 1. CONFIGURATIE
    // =====================================================

    const API_URL = "http://localhost:8080/api/users";

    const token = new URLSearchParams(
        window.location.search
    ).get("token");


    // =====================================================
    // 2. HTML-ELEMENTEN
    // =====================================================

    const form = document.getElementById("activationForm");

    const passwordInput = document.getElementById("password");
    const confirmPasswordInput = document.getElementById("confirmPassword");

    const errorMessage = document.getElementById("errorMessage");
    const successMessage = document.getElementById("successMessage");

    const activateButton = document.getElementById("activateButton");

    if (
        !form ||
        !passwordInput ||
        !confirmPasswordInput ||
        !errorMessage ||
        !successMessage ||
        !activateButton
    ) {
        console.error(
            "Activatiepagina: niet alle vereiste HTML-elementen werden gevonden."
        );
        return;
    }


    // =====================================================
    // 3. PATIËNTINFORMATIEKAART AANMAKEN
    // =====================================================

    const patientInfo = document.createElement("section");

    patientInfo.id = "patientInfo";

    patientInfo.style.cssText = `
        background: #eff6ff;
        border: 1px solid #bfdbfe;
        border-radius: 9px;
        padding: 16px;
        margin-bottom: 20px;
        font-family: 'Poppins', sans-serif;
    `;

    patientInfo.hidden = true;

    patientInfo.innerHTML = `
        <div style="
            display: flex;
            align-items: center;
            gap: 9px;
            margin-bottom: 15px;
            color: #1d4ed8;
            font-size: 12px;
            font-weight: 600;
        ">
            <i class="fa-solid fa-user-check"></i>
            JOUW ACCOUNTGEGEVENS
        </div>

        <div style="margin-bottom: 12px;">
            <div style="
                color: #64748b;
                font-size: 10px;
                margin-bottom: 4px;
            ">
                Naam
            </div>

            <div id="patientName" style="
                color: #172033;
                font-size: 12px;
                font-weight: 600;
                overflow-wrap: anywhere;
            "></div>
        </div>

        <div style="margin-bottom: 12px;">
            <div style="
                color: #64748b;
                font-size: 10px;
                margin-bottom: 4px;
            ">
                E-mailadres
            </div>

            <div id="patientEmail" style="
                color: #172033;
                font-size: 12px;
                font-weight: 600;
                overflow-wrap: anywhere;
            "></div>
        </div>

        <div style="
            display: flex;
            align-items: center;
            gap: 7px;
            color: #15803d;
            font-size: 11px;
            font-weight: 600;
            margin-bottom: 8px;
        ">
            <i class="fa-solid fa-circle-check"></i>
            Uitnodiging geldig
        </div>

        <div id="invitationExpiry" style="
            color: #64748b;
            font-size: 10px;
            padding-top: 10px;
            border-top: 1px solid #bfdbfe;
        "></div>
    `;

    // Informatiekaart boven het formulier plaatsen.
    form.parentNode.insertBefore(patientInfo, form);


    // =====================================================
    // 4. FOUT- EN SUCCESMELDINGEN
    // =====================================================

    function toonFout(bericht) {

        errorMessage.textContent = bericht;
        errorMessage.hidden = false;
    }


    function verbergFout() {

        errorMessage.textContent = "";
        errorMessage.hidden = true;
    }


    function toonSucces() {

        form.hidden = true;
        patientInfo.hidden = true;
        successMessage.hidden = false;

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }


    // =====================================================
    // 5. FORMULIER IN- / UITSCHAKELEN
    // =====================================================

    function schakelFormulierIn(ingeschakeld) {

        passwordInput.disabled = !ingeschakeld;
        confirmPasswordInput.disabled = !ingeschakeld;

        document.querySelectorAll(
            ".toggle-password, [data-password-toggle]"
        ).forEach(button => {

            button.disabled = !ingeschakeld;

        });

        activateButton.disabled = !ingeschakeld;
    }

    // Eerst uitschakelen tot de uitnodiging gecontroleerd is.
    schakelFormulierIn(false);


    // =====================================================
    // 6. TOKEN CONTROLEREN
    // =====================================================

    if (!token || !token.trim()) {

        toonFout(
            "Ongeldige uitnodigingslink. Er ontbreekt een uitnodigingstoken."
        );

        return;
    }


    // =====================================================
    // 7. PATIËNTGEGEVENS OPHALEN
    // GET /api/users/invitation
    // =====================================================

    async function laadPatientGegevens() {

        try {

            const response = await fetch(
                `${API_URL}/invitation?token=${encodeURIComponent(token)}`,
                {
                    method: "GET",

                    headers: {
                        "Accept": "application/json"
                    },

                    cache: "no-store"
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {

                throw new Error(
                    data.detail ||
                    data.message ||
                    data.bericht ||
                    "De uitnodiging is ongeldig, verlopen of al gebruikt."
                );
            }

            if (!data.naam || !data.email) {

                throw new Error(
                    "De patiëntgegevens konden niet worden opgehaald."
                );
            }


            // ---------------------------------------------
            // NAAM EN E-MAILADRES TONEN
            // ---------------------------------------------

            document.getElementById("patientName").textContent =
                data.naam;

            document.getElementById("patientEmail").textContent =
                data.email;


            // ---------------------------------------------
            // VERVALDATUM TONEN
            // ---------------------------------------------

            const expiryElement =
                document.getElementById("invitationExpiry");

            if (data.verlooptOp) {

                const vervaldatum = new Date(data.verlooptOp);

                if (!Number.isNaN(vervaldatum.getTime())) {

                    expiryElement.textContent =
                        "Uitnodiging geldig tot: " +
                        vervaldatum.toLocaleString("nl-BE", {
                            dateStyle: "medium",
                            timeStyle: "short"
                        });

                } else {

                    expiryElement.hidden = true;
                }

            } else {

                expiryElement.hidden = true;
            }


            // ---------------------------------------------
            // KAART TONEN EN FORMULIER INSCHAKELEN
            // ---------------------------------------------

            patientInfo.hidden = false;

            schakelFormulierIn(true);

            verbergFout();

        } catch (error) {

            console.error(
                "Fout bij ophalen patiëntgegevens:",
                error
            );

            patientInfo.hidden = true;

            schakelFormulierIn(false);

            toonFout(
                error.message ||
                "De uitnodiging kon niet worden gecontroleerd."
            );
        }
    }


    // =====================================================
    // 8. WACHTWOORD TONEN / VERBERGEN
    // =====================================================

    function initialiseerOogIconen() {

        const toggleButtons = document.querySelectorAll(
            ".toggle-password, [data-password-toggle]"
        );

        toggleButtons.forEach(button => {

            // Voorkom dubbele eventlisteners.
            if (button.dataset.eyeInitialized === "true") {
                return;
            }

            button.dataset.eyeInitialized = "true";

            button.addEventListener("click", event => {

                event.preventDefault();

                const inputId =
                    button.dataset.target ||
                    button.dataset.passwordToggle;

                const input = document.getElementById(inputId);

                if (!input || input.disabled) {
                    return;
                }

                const icon = button.querySelector("i");

                const wachtwoordTonen =
                    input.type === "password";

                input.type = wachtwoordTonen
                    ? "text"
                    : "password";

                if (icon) {

                    icon.classList.toggle(
                        "fa-eye",
                        !wachtwoordTonen
                    );

                    icon.classList.toggle(
                        "fa-eye-slash",
                        wachtwoordTonen
                    );

                    icon.classList.toggle(
                        "fa-regular",
                        !wachtwoordTonen
                    );

                    icon.classList.toggle(
                        "fa-solid",
                        wachtwoordTonen
                    );
                }

                button.setAttribute(
                    "aria-label",
                    wachtwoordTonen
                        ? "Wachtwoord verbergen"
                        : "Wachtwoord tonen"
                );
            });
        });
    }

    initialiseerOogIconen();


    // =====================================================
    // 9. WACHTWOORDVEREISTEN LIVE CONTROLEREN
    // =====================================================

    function controleerWachtwoord() {

        const wachtwoord = passwordInput.value;

        const regels = {

            lengthCheck: wachtwoord.length >= 8,

            upperCheck: /[A-Z]/.test(wachtwoord),

            numberCheck: /[0-9]/.test(wachtwoord),

            specialCheck: /[^A-Za-z0-9]/.test(wachtwoord)

        };

        Object.entries(regels).forEach(([id, geldig]) => {

            const element = document.getElementById(id);

            if (!element) {
                return;
            }

            element.classList.toggle("valid", geldig);

            element.classList.toggle(
                "invalid",
                wachtwoord.length > 0 && !geldig
            );

        });

        return Object.values(regels).every(Boolean);
    }


    // =====================================================
    // 10. WACHTWOORDEN VERGELIJKEN
    // =====================================================

    function controleerBevestiging() {

        const wachtwoord = passwordInput.value;

        const bevestiging = confirmPasswordInput.value;

        if (!bevestiging) {

            confirmPasswordInput.style.borderColor = "";

            return false;
        }

        const komtOvereen = wachtwoord === bevestiging;

        confirmPasswordInput.style.borderColor =
            komtOvereen ? "#15803d" : "#dc2626";

        return komtOvereen;
    }


    // =====================================================
    // 11. LIVE INPUT-EVENTS
    // =====================================================

    passwordInput.addEventListener("input", () => {

        controleerWachtwoord();

        controleerBevestiging();

        verbergFout();
    });


    confirmPasswordInput.addEventListener("input", () => {

        controleerBevestiging();

        verbergFout();
    });


    // =====================================================
    // 12. ACCOUNT ACTIVEREN
    // POST /api/users/activate-account
    // =====================================================

    form.addEventListener("submit", async event => {

        event.preventDefault();

        verbergFout();

        const wachtwoord = passwordInput.value;

        const bevestiging = confirmPasswordInput.value;


        // ---------------------------------------------
        // WACHTWOORDVEREISTEN
        // ---------------------------------------------

        if (!controleerWachtwoord()) {

            toonFout(
                "Je wachtwoord voldoet nog niet aan alle vereisten."
            );

            passwordInput.focus();

            return;
        }


        // ---------------------------------------------
        // WACHTWOORDEN VERGELIJKEN
        // ---------------------------------------------

        if (wachtwoord !== bevestiging) {

            toonFout(
                "De wachtwoorden komen niet overeen."
            );

            confirmPasswordInput.focus();

            return;
        }


        // ---------------------------------------------
        // VERWERKING STARTEN
        // ---------------------------------------------

        activateButton.disabled = true;

        activateButton.innerHTML =
            '<i class="fa-solid fa-spinner fa-spin"></i> Account activeren...';


        try {

            const response = await fetch(
                `${API_URL}/activate-account`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },

                    body: JSON.stringify({

                        token: token,

                        wachtwoord: wachtwoord

                    })
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {

                throw new Error(
                    data.detail ||
                    data.message ||
                    data.bericht ||
                    "Het account kon niet worden geactiveerd."
                );
            }


            // ---------------------------------------------
            // ACTIVATIE SUCCESVOL
            // ---------------------------------------------

            toonSucces();

            console.log(
                "DiabetesStock-account succesvol geactiveerd."
            );

        } catch (error) {

            console.error(
                "Activatiefout:",
                error
            );

            toonFout(
                error.message ||
                "Er is een fout opgetreden. Probeer opnieuw."
            );

        } finally {

            if (!form.hidden) {

                activateButton.disabled = false;

                activateButton.innerHTML =
                    '<i class="fa-solid fa-lock"></i> Account activeren';
            }
        }
    });


    // =====================================================
    // 13. START: UITNODIGING OPHALEN
    // =====================================================

    laadPatientGegevens();

});
