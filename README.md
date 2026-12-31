# DiabetesStock

**Beheer je diabetesmateriaal eenvoudig op één plek.**

## Over het project

DiabetesStock is een webapplicatie voor het beheren en opvolgen van diabetesmateriaal. De applicatie is ontwikkeld om patiënten en zorgverleners te ondersteunen bij het registreren, beheren en opvolgen van diabetesmateriaal.

De applicatie bestaat uit twee afzonderlijke omgevingen:

- **Patiëntenomgeving:** patiënten kunnen hun materiaalvoorraad, materiaalontvangsten, materiaalbehoefte, afspraken en defectmeldingen opvolgen.
- **Zorgverlenersomgeving:** zorgverleners kunnen alle patiënten beheren en hun materiaalvoorraad, materiaaltoewijzingen, afspraken en meldingen opvolgen.

## Doel van het project

Het doel van DiabetesStock is het vereenvoudigen en digitaliseren van het beheer van diabetesmateriaal.

De applicatie wil:

- Patiënten inzicht geven in hun beschikbare diabetesmateriaal.
- Het ontvangen en verbruiken van materiaal registreren.
- De benodigde hoeveelheid materiaal tot de volgende afspraak berekenen.
- Defecte sensoren en vervangingen opvolgbaar maken.
- Materiaaltoewijzingen en ophalingen beheren.
- Zorgverleners een centraal overzicht geven van patiënten en hun materiaalbeheer.

## Gebruikte technologieën

| Onderdeel | Technologie |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Java, Spring Boot |
| Database | MySQL |
| API | REST API |
| Beveiliging | Spring Security, BCrypt |
| ORM | Spring Data JPA / Hibernate |
| Buildtool | Maven |
| Ontwikkelomgeving | IntelliJ IDEA |
| Databasebeheer | MySQL Workbench |
| Versiebeheer | Git, GitHub |

## Functionaliteiten

### 1. Patiëntenomgeving

#### Dashboard
- Overzicht van de beschikbare materiaalvoorraad.
- Overzicht van de materiaalbehoefte tot de volgende afspraak.
- Weergave van de volgende geplande afspraak.
- Overzicht van recente activiteiten.
- Notificaties voor nieuwe meldingen.

#### Voorraadbeheer
- Beschikbare sensoren, infusiesets en reservoirs bekijken.
- Voorraad automatisch bijwerken bij materiaalontvangst en geregistreerd verbruik.
- Voorraadgeschiedenis raadplegen.
- Geen negatieve voorraad toestaan.

#### Materialen ontvangen
- Een bestaande materiaalafhaling selecteren.
- De werkelijk ontvangen hoeveelheden registreren.
- De ontvangst bevestigen zodat de voorraad wordt bijgewerkt.
- Een volgende ophaaldatum kiezen.
- Een nieuwe geplande materiaalafspraak laten aanmaken.
- De materiaalbehoefte voor de volgende periode berekenen.

Bij de eerste materiaalregistratie wordt de registratie automatisch opgebouwd op basis van de beschikbare materiaalgegevens.

#### Defecte sensoren en meldingen
- Een defecte sensor melden.
- Het serienummer, de installatiedatum, defectdatum en reden registreren.
- Beschikbare ophaaldata bekijken.
- Zelf een ophaaldatum kiezen.
- De status van defectmeldingen opvolgen.

#### Afspraken en instellingen
- Geplande afspraken bekijken.
- Defectmeldingen en ophalingen opvolgen.
- Persoonlijke accountgegevens aanpassen.
- Wachtwoord wijzigen.

### 2. Zorgverlenersomgeving

#### Patiëntenbeheer
- Alle patiënten bekijken en beheren.
- Patiëntaccounts aanmaken.
- Een activatielink genereren voor nieuwe patiënten.
- Patiëntgegevens bekijken.
- Accounts activeren, deactiveren en verwijderen.

#### Voorraad en materiaalbeheer
- Voorraad van patiënten opvolgen.
- Diabetesmateriaal toewijzen.
- Materiaaloverdrachten registreren.
- Voorraadbewegingen bekijken.
- Voorraadgeschiedenis raadplegen.

#### Afspraken en meldingen
- Afspraken en defectmeldingen op één centrale pagina beheren.
- Defectmeldingen bekijken.
- Ophaaldata voorstellen aan patiënten.
- De gekozen ophaaldatum opvolgen.
- De status van een ophaling aanpassen.
- De afhandeling van defecte sensoren registreren.

#### Sensoren en vervangingen
- Losse sensoren aan patiënten toewijzen.
- Per toewijzing één sensor registreren.
- De ophaling opvolgen.
- De status aanpassen wanneer de sensor is overhandigd.
- Maandelijkse vervangingslijsten raadplegen en exporteren.

#### Accountbeheer
- Persoonlijke accountgegevens aanpassen.
- Wachtwoord wijzigen.
- Patiëntaccounts beheren.

## Materiaalsoorten

DiabetesStock ondersteunt drie materiaalsoorten:

| Materiaal | Gebruik |
|---|---|
| Sensoren | Voor het meten van glucosewaarden |
| Infusiesets | Voor de insulinetoediening via de insulinepomp |
| Reservoirs | Voor het bewaren van insuline in de insulinepomp |

De materiaalbehoefte wordt berekend op basis van het materiaalverbruik en de periode tot de volgende afspraak.

## Mappenstructuur

Onderstaande structuur geeft de hoofdindeling van het project weer. Controleer de exacte map- en bestandsnamen met de actuele repository voordat je deze als definitieve structuur publiceert.

```text
DiabetesStock/
│
├── Backend/
│   ├── src/
│   │   └── main/
│   │       ├── java/
│   │       │   └── be/ehb/diabetesstock/
│   │       │       ├── config/
│   │       │       ├── controller/
│   │       │       ├── dto/
│   │       │       ├── entity/
│   │       │       ├── repository/
│   │       │       ├── services/
│   │       │       └── DiabetesStockApplication.java
│   │       │
│   │       └── resources/
│   │           └── application.properties
│   │
│   └── pom.xml
│
├── Frontend/
│   ├── pages/
│   ├── css/
│   ├── js/
│   └── assets/
│
├── docs/
│   └── screenshots/
│
└── README.md
```

### Backend

De backend bevat:
- Configuratie en beveiliging.
- REST-controllers.
- DTO's voor aanvraag- en antwoordgegevens.
- Entiteiten voor databasegegevens.
- Repositories voor databasebewerkingen.
- Services voor de bedrijfslogica.

### Frontend

De frontend bevat:
- Pagina's voor patiënten.
- Pagina's voor zorgverleners.
- CSS-bestanden voor de vormgeving.
- JavaScript-bestanden voor interacties en API-aanroepen.
- Afbeeldingen en andere statische bestanden.

## Screenshots

Voeg screenshots van de actuele applicatie toe aan de map `docs/screenshots/`.

### Loginpagina

![Loginpagina](docs/screenshots/login.png)

### Patiëntendashboard

![Patiëntendashboard](docs/screenshots/patient-dashboard.png)

### Voorraadbeheer

![Voorraadbeheer](docs/screenshots/voorraad.png)

### Materialen ontvangen

![Materialen ontvangen](docs/screenshots/materialen-ontvangen.png)

### Afspraken en meldingen patiënt

![Afspraken en meldingen patiënt](docs/screenshots/patient-afspraken-meldingen.png)

### Zorgverlenersdashboard

![Zorgverlenersdashboard](docs/screenshots/caregiver-dashboard.png)

### Patiëntenbeheer

![Patiëntenbeheer](docs/screenshots/patientenbeheer.png)

### Afspraken en meldingen zorgverlener

![Afspraken en meldingen zorgverlener](docs/screenshots/caregiver-afspraken-meldingen.png)

> De afbeeldingen moeten nog worden toegevoegd. Gebruik bij voorkeur screenshots met fictieve testgegevens en zonder herkenbare persoonsgegevens.

## Installatie en configuratie

### 1. Vereisten

Installeer de volgende software:

- Java JDK 21.
- IntelliJ IDEA.
- MySQL Server.
- MySQL Workbench (optioneel).
- Git.

De frontend en backend werden hoofdzakelijk ontwikkeld en beheerd met IntelliJ IDEA.

### 2. Repository clonen

Open een terminal:

```bash
git clone https://github.com/kiranchaudry97/DiabetesStock.git
```

Ga naar de projectmap:

```bash
cd DiabetesStock
```

### 3. Database instellen

1. Start MySQL Server.
2. Maak een database aan met de naam `diabetesstock`.
3. Open de backendconfiguratie in `Backend/src/main/resources/application.properties`.
4. Controleer de ingestelde databasepoort, gebruikersnaam en het wachtwoord.
5. Vul je eigen databasegegevens in.

Voorbeeldconfiguratie:

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/diabetesstock
spring.datasource.username=JOUW_GEBRUIKERSNAAM
spring.datasource.password=JOUW_WACHTWOORD
```

**Let op:** gebruik de databasepoort die in jouw lokale MySQL-configuratie staat. Bewaar geen echte wachtwoorden of andere geheime gegevens in GitHub.

### 4. Backend starten

1. Open het project in IntelliJ IDEA.
2. Open de backendmodule of de map `Backend`.
3. Controleer of Maven alle dependencies heeft ingeladen.
4. Controleer of IntelliJ IDEA JDK 21 gebruikt.
5. Controleer de databaseverbinding.
6. Start `DiabetesStockApplication.java`.

De backend gebruikt standaard poort 8080, tenzij de configuratie anders bepaalt.

```text
http://localhost:8080
```

### 5. Frontend starten

1. Open het project in IntelliJ IDEA.
2. Navigeer naar de map `Frontend`.
3. Start de frontend via de ingebouwde browser-/ontwikkelserver of een geconfigureerde lokale server.
4. Open de loginpagina in je browser.

In de huidige ontwikkelconfiguratie is onder andere het volgende frontendadres gebruikt:

```text
http://localhost:63342
```

De API wordt lokaal aangesproken via:

```text
http://localhost:8080/api
```

Controleer of het frontendadres overeenkomt met de CORS-configuratie van de backend.

## Beveiliging en privacy

DiabetesStock bevat verschillende maatregelen voor de bescherming van persoonsgegevens:

- Authenticatie via Spring Security.
- Verschillende gebruikersrollen voor patiënten en zorgverleners.
- Backendcontrole op toegangsrechten.
- Wachtwoordhashing met BCrypt.
- CORS-configuratie.
- Mogelijkheid om accounts te deactiveren en verwijderen.
- Maskering van het interne patiëntnummer in het patiëntenoverzicht.
- Een afzonderlijke privacyverklaring.

Het gebruikte patiëntnummer is een fictief intern identificatienummer en geen officieel Belgisch rijksregisternummer.

De applicatie verwerkt ook gegevens over diabetesmateriaal en defectmeldingen. Voor productiegebruik moeten onder andere de verwerkingsverantwoordelijke, rechtsgrond, bewaartermijnen, HTTPS-configuratie en overige organisatorische GDPR-afspraken worden bevestigd.

## Ontwikkelaar

**Kiran Chaudry**

Bachelor Toegepaste Informatica – Software Engineering  
Erasmushogeschool Brussel (EHB)

GitHub: [github.com/kiranchaudry97](https://github.com/kiranchaudry97)

## Licentie

Dit project werd ontwikkeld in het kader van de opleiding Bachelor Toegepaste Informatica aan Erasmushogeschool Brussel.
