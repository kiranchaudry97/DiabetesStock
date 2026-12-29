const API_BASE_URL = "http://localhost:8080/api";

let alleBewegingen = [];
let huidigeBewegingen = [];
let sorteerVeld = "datum";
let sorteerRichting = "desc";

document.addEventListener("DOMContentLoaded", async () => {
    if (!controleerAuthenticatie()) return;

    initialiseerZoekfunctie();
    initialiseerSorteerfunctie();

    await Promise.allSettled([
        laadGebruiker(),
        laadVoorraadgeschiedenis()
    ]);
});

// ==========================================
// AUTHENTICATIE
// ==========================================

function controleerAuthenticatie() {
    const basicAuth = sessionStorage.getItem("basicAuth");
    const userRole = sessionStorage.getItem("userRole");

    if (!basicAuth) {
        window.location.href = "../../login.html";
        return false;
    }

    if (userRole && userRole !== "CAREGIVER") {
        window.location.href = "../../login.html";
        return false;
    }

    return true;
}

// ==========================================
// API REQUEST
// ==========================================

async function apiRequest(endpoint) {
    const basicAuth = sessionStorage.getItem("basicAuth");

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "GET",
        headers: {
            "Authorization": basicAuth,
            "Accept": "application/json"
        }
    });

    if (response.status === 401 || response.status === 403) {
        throw new Error("Je hebt geen toegang tot deze gegevens.");
    }

    if (!response.ok) {
        throw new Error(`API-fout (${response.status}) bij ${endpoint}`);
    }

    return response.json();
}

// ==========================================
// INGelogde ZORGVERLENER
// ==========================================

async function laadGebruiker() {
    try {
        const gebruiker = await apiRequest("/users/me");

        if (gebruiker.rol !== "CAREGIVER") {
            window.location.href = "../../login.html";
            return;
        }

        const caregiverName = document.getElementById("caregiverName");
        if (caregiverName) {
            caregiverName.textContent = gebruiker.naam || "Zorgverlener";
        }
    } catch (error) {
        toonPaginaFout(error.message);
    }
}

// ==========================================
// VOORRAADGESCHIEDENIS
// ==========================================

async function laadVoorraadgeschiedenis() {
    const tableBody = document.getElementById("movementsTableBody");
    const resultCount = document.getElementById("resultCount");

    try {
        const patienten = await apiRequest("/users/patients");

        if (!Array.isArray(patienten) || patienten.length === 0) {
            alleBewegingen = [];
            toonBewegingen([]);
            return;
        }

        const resultaten = await Promise.allSettled(
            patienten.map(async patient => {
                const movements = await apiRequest(
                    `/stock-movements/user/${encodeURIComponent(patient.id)}`
                );

                return (Array.isArray(movements) ? movements : []).map(movement => ({
                    ...movement,
                    patientNaam: patient.naam || "Onbekende patiënt",
                    patientId: patient.id
                }));
            })
        );

        alleBewegingen = resultaten
            .filter(resultaat => resultaat.status === "fulfilled")
            .flatMap(resultaat => resultaat.value)
            .sort((a, b) => new Date(b.datum) - new Date(a.datum));

        const aantalMislukt = resultaten.filter(
            resultaat => resultaat.status === "rejected"
        ).length;

        toonBewegingen(alleBewegingen);

        if (aantalMislukt > 0) {
            toonPaginaFout(
                `De voorraadgeschiedenis kon niet voor ${aantalMislukt} patiënt(en) geladen worden.`
            );
        }
    } catch (error) {
        if (tableBody) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="8">
                        <div class="empty-state">
                            <i class="fa-solid fa-triangle-exclamation"></i>
                            <h3>Voorraadgeschiedenis niet beschikbaar</h3>
                            <p>${escapeHTML(error.message)}</p>
                        </div>
                    </td>
                </tr>
            `;
        }

        if (resultCount) resultCount.textContent = "Niet beschikbaar";
    }
}

// ==========================================
// BEWEGINGEN WEERGEVEN
// ==========================================

function toonBewegingen(bewegingen) {
    const tableBody = document.getElementById("movementsTableBody");
    const resultCount = document.getElementById("resultCount");

    if (!tableBody) return;

    huidigeBewegingen = Array.isArray(bewegingen) ? [...bewegingen] : [];
    const gesorteerdeBewegingen = sorteerBewegingen(huidigeBewegingen);

    if (gesorteerdeBewegingen.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="8">
                    <div class="empty-state">
                        <i class="fa-solid fa-clock-rotate-left"></i>
                        <h3>Geen voorraadbewegingen gevonden</h3>
                        <p>Er zijn momenteel geen voorraadbewegingen beschikbaar.</p>
                    </div>
                </td>
            </tr>
        `;

        if (resultCount) resultCount.textContent = "0 bewegingen";
        return;
    }

    tableBody.innerHTML = gesorteerdeBewegingen.map(movement => {
        const type = String(movement.type || "");
        const typeClass = type === "OVERDRACHT"
            ? "transfer"
            : type === "BEGINVOORRAAD"
                ? "initial"
                : "";

        const vanNaar = [
            movement.vanUserNaam ? `Van: ${movement.vanUserNaam}` : "",
            movement.naarUserNaam ? `Naar: ${movement.naarUserNaam}` : ""
        ].filter(Boolean).join(" · ") || "-";

        return `
            <tr>
                <td>${formatDatumTijd(movement.datum)}</td>
                <td>${escapeHTML(movement.patientNaam)}</td>
                <td>${escapeHTML(movement.materialNaam || "-")}</td>
                <td>
                    <span class="movement-type ${typeClass}">
                        ${escapeHTML(vertalType(type))}
                    </span>
                </td>
                <td class="quantity">${Number(movement.aantal ?? 0)} stuks</td>
                <td>${escapeHTML(movement.uitgevoerdDoorNaam || "-")}</td>
                <td>${escapeHTML(vanNaar)}</td>
                <td>${escapeHTML(movement.opmerking || "-")}</td>
            </tr>
        `;
    }).join("");

    if (resultCount) {
        resultCount.textContent =
            `${gesorteerdeBewegingen.length} ${gesorteerdeBewegingen.length === 1 ? "beweging" : "bewegingen"}`;
    }
}

// ==========================================
// SORTEREN
// ==========================================

function initialiseerSorteerfunctie() {
    document.querySelectorAll(".sort-button").forEach(button => {
        button.addEventListener("click", () => {
            const veld = button.dataset.sort;
            if (!veld) return;

            if (sorteerVeld === veld) {
                sorteerRichting = sorteerRichting === "asc" ? "desc" : "asc";
            } else {
                sorteerVeld = veld;
                sorteerRichting = veld === "datum" ? "desc" : "asc";
            }

            werkSorteerKnoppenBij();
            toonBewegingen(huidigeBewegingen);
        });
    });

    werkSorteerKnoppenBij();
}

function sorteerBewegingen(bewegingen) {
    return [...bewegingen].sort((a, b) => {
        const waardeA = a[sorteerVeld];
        const waardeB = b[sorteerVeld];

        let vergelijking = 0;

        if (sorteerVeld === "datum") {
            vergelijking = new Date(waardeA || 0) - new Date(waardeB || 0);
        } else if (sorteerVeld === "aantal") {
            vergelijking = Number(waardeA || 0) - Number(waardeB || 0);
        } else {
            vergelijking = String(waardeA || "").localeCompare(
                String(waardeB || ""),
                "nl",
                { sensitivity: "base" }
            );
        }

        return sorteerRichting === "asc" ? vergelijking : -vergelijking;
    });
}

function werkSorteerKnoppenBij() {
    document.querySelectorAll(".sort-button").forEach(button => {
        const actief = button.dataset.sort === sorteerVeld;
        const icon = button.querySelector("i");

        button.setAttribute(
            "aria-sort",
            actief
                ? (sorteerRichting === "asc" ? "ascending" : "descending")
                : "none"
        );

        if (icon) {
            icon.className = actief
                ? (sorteerRichting === "asc"
                    ? "fa-solid fa-sort-up"
                    : "fa-solid fa-sort-down")
                : "fa-solid fa-sort";
        }
    });
}

// ==========================================
// ZOEKFUNCTIE
// ==========================================

function initialiseerZoekfunctie() {
    const searchInput = document.getElementById("movementSearch");

    if (!searchInput) return;

    searchInput.addEventListener("input", () => {
        const zoekterm = searchInput.value.trim().toLowerCase();

        const gefilterdeBewegingen = alleBewegingen.filter(movement => {
            const zoekvelden = [
                movement.patientNaam,
                movement.materialNaam,
                movement.type,
                movement.uitgevoerdDoorNaam,
                movement.vanUserNaam,
                movement.naarUserNaam,
                movement.opmerking
            ];

            return zoekvelden.some(waarde =>
                String(waarde || "").toLowerCase().includes(zoekterm)
            );
        });

        toonBewegingen(gefilterdeBewegingen);
    });
}

// ==========================================
// DATUM EN TYPE
// ==========================================

function formatDatumTijd(datum) {
    if (!datum) return "-";

    const date = new Date(datum);

    if (Number.isNaN(date.getTime())) return "-";

    return date.toLocaleString("nl-BE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function vertalType(type) {
    const vertalingen = {
        BEGINVOORRAAD: "Beginvoorraad",
        OVERDRACHT: "Overdracht",
        VERBRUIK: "Verbruik",
        ONTVANGST: "Ontvangst",
        CORRECTIE: "Correctie"
    };

    return vertalingen[type] || type || "Onbekend";
}

// ==========================================
// FOUTMELDING
// ==========================================

function toonPaginaFout(bericht) {
    const message = document.getElementById("pageMessage");

    if (!message) return;

    message.textContent = bericht;
    message.style.display = "block";
}

// ==========================================
// HTML VEILIG MAKEN
// ==========================================

function escapeHTML(waarde) {
    return String(waarde ?? "").replace(/[&<>"']/g, karakter => {
        const tekens = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return tekens[karakter];
    });
}
