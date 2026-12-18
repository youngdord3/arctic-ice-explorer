# Arctic Ice Data Explorer — Piano di Progetto

> Documento di riferimento del progetto. Aggiornalo ogni volta che chiudi una milestone o cambia una decisione.
> Ultimo aggiornamento: **28 novembre 2026** — M0–M5 completate + UI Revolut/PayPal (light/dark, MapLibre GL, 7 viste statiche) + CI GitHub Actions & audit di chiarezza completati (30/30 test `pytest` verdi). Resta solo push GitHub, deploy Vercel e contatto Real Ice.

---

## 1. Obiettivo

Costruire uno **strumento open-source e scientificamente verificabile** che renda esplorabili i dati pubblici della campagna sperimentale **Real Ice — Cambridge Bay 2024/25**, e che **riproduca dai dati grezzi i risultati pubblicati** nel paper *Earth's Future* (2026).

Lo scopo non è fare una dashboard carina, ma:

1. **Trovare un problema concreto** nel lavoro sui dati di Real Ice (pulizia, confronto tra trattamenti, riproducibilità, visualizzazione delle sonde SIMBA).
2. **Dimostrare di saperlo risolvere** con software pulito, testato e documentato.
3. Usarlo come **biglietto da visita tecnico** per aprire un dialogo con il team (Data Science e, più avanti, Robotics / R.I.N.O.).

Il risultato a cui puntare: un ingegnere di Real Ice apre il repository e pensa
*"Ha studiato quello che facciamo, ha capito i nostri dati e ha già fatto qualcosa che potrebbe esserci utile."*

### Cosa NON è questo progetto
- Non è un tirocinio curriculare (il tirocinio di aprile resta su un'azienda locale, separato).
- Non è un prodotto SaaS: niente backend, database o autenticazione finché non servono davvero.
- Non promette robotica o AI nella v1: quelle restano obiettivi successivi (Parte 2).

---

## 2. Principi guida

| # | Principio | Cosa significa in pratica |
| :-: | :--- | :--- |
| 1 | **Correttezza scientifica prima dell'estetica** | Ogni numero mostrato deve essere tracciabile al dato grezzo e alla metodologia del paper. |
| 2 | **Riprodurre, non solo mostrare** | La Tabella 2 del paper va ricalcolata dal CSV, con test automatici che falliscono se i numeri non tornano. |
| 3 | **Dati grezzi sempre visibili** | Ogni curva stimata è mostrata insieme alle osservazioni originali, all'incertezza e alla nota di metodo. |
| 4 | **Nessuna estrapolazione arbitraria** | Il fit polinomiale di 2° grado si applica solo alle finestre di osservazione usate dagli autori, non a qualunque intervallo scelto dall'utente. |
| 5 | **Trasparenza sui limiti** | La luminosità relativa non è albedo fisico; gli schemi del sito sono schematici (non ci sono coordinate GPS nei CSV). |
| 6 | **v1 piccola ma affidabile** | Meglio 3 moduli solidi che 6 incompleti. |
| 7 | **Zero infrastruttura inutile** | Pipeline Python offline → JSON statici → sito Next.js statico. Caricamento istantaneo, costo 0 €. |
| 8 | **Rispetto di autori e comunità** | Citazione completa di Real Ice, degli autori del paper e dei co-ricercatori Inuit (EHTO). |

---

## 3. Fonti ufficiali

| Fonte | Riferimento | Stato |
| :--- | :--- | :--- |
| Dataset | Real Ice (2026). *Data collected during the winter and spring 2024/25 by Real Ice in Cambridge Bay, Canada*. Zenodo. DOI `10.5281/zenodo.19120738` | Scaricato e verificato (MD5) |
| Licenza dataset | **CC BY 4.0** — verificata dai metadati ufficiali via API Zenodo (`license.id = "cc-by-4.0"`) | Verificata |
| Paper | Blanchard-Wrigglesworth, E., Ceccolini, A., et al. (2026). *Artificial Flooding Leads to Thicker and Brighter Arctic Sea Ice*. *Earth's Future*, 14(5). DOI `10.1029/2025EF007894` | Da scaricare e leggere integralmente in M1 |
| Pre-print | ESS Open Archive, DOI `10.22541/essoar.176556285.57463888` | Riferimento secondario |
| Codice originale | `relative_luminance_code.py` (incluso nel dataset) | Letto e analizzato |
| GitHub Real Ice | `github.com/Real-Ice` → unico repo pubblico `RI-ardupilot` (fork ArduPilot, C++, GPL-3.0) | Da studiare in M7 |

> [!IMPORTANT]
> I file grezzi **non vengono committati** nel repository: si riscaricano sempre da Zenodo con `pipeline/src/fetch_zenodo.py`, che verifica licenza e checksum. Il repository contiene solo codice, dati derivati e citazioni.

---

## 4. Stato attuale — M0 completata (25/11/2026)

### Fatto
- [x] Struttura del progetto creata in `Desktop/arctic-ice-explorer`.
- [x] Ambiente Python `.venv` (Python 3.12.7, pandas 3.1.1, xarray 2026.9.0, netCDF4 1.7.5, scipy, pytest, python-docx).
- [x] `fetch_zenodo.py`: download riproducibile con verifica MD5, retry su errori 5xx di Zenodo, video esclusi di default.
- [x] **54 file scaricati e verificati** (tutti tranne i 2 video `V1.MOV` e `drone_28May.mp4`).
- [x] Licenza **CC BY 4.0** verificata dai metadati ufficiali.
- [x] `inspect_dataset.py`: audit completo salvato in `docs/M0_dataset_audit.txt`.
- [x] Letti `README_data.docx` e `relative_luminance_code.py`.

### Inventario reale dei dati

| File | Contenuto | Dimensione reale |
| :--- | :--- | :--- |
| `ice_snow_data_final.csv` | Spessore ghiaccio e neve per area e punto | 1.076 righe × 9 colonne |
| `salinity.csv` | Salinità delle carote di ghiaccio a segmenti di 10 cm | 522 righe × 15 colonne |
| `*_histogram.csv` | Istogrammi di luminosità relativa da drone, 100 bin per gruppo | **45 file** (17 feb → 7 lug 2025) |
| `SIMBA*.nc` | Profili di temperatura delle sonde termometriche | **5 file**, 241 sensori ciascuno |
| `README_data.docx` | Documentazione ufficiale | 1 file |
| `relative_luminance_code.py` | Script originale per la luminosità | 130 righe |
| `V1.MOV`, `drone_28May.mp4` | Video (non scaricati) | 26,7 MB + 12,7 MB |

---

## 5. Scoperte chiave della M0 (da tenere sempre a mente)

### 5.1 `ice_snow_data_final.csv`
- Colonne: `Date, Time, Area, Point, Thickness, Reiced, Snow, DateReiced, DateReiced2`.
- **1.040 valori di spessore non nulli** → coincide con le 1.040 osservazioni citate nel paper. Ottimo segnale di coerenza.
- **934 valori di neve non nulli**, mentre il paper cita 923 → differenza di 11 da capire.
- **25 righe completamente vuote**.
- `Time` è sempre vuota (colonna inutilizzata).
- `Area` contiene valori sporchi: `"R1 "` (spazio finale) e `"R2-R4"` (area combinata).
- `Point` ha **71 valori diversi** (`Marker, E, SE, S, SW, W, Extra, Pump, …`): servirà una normalizzazione.
- Formato data `26-Nov-24`.
- `Reiced` ∈ {0, 1, 2} = numero di allagamenti subiti al momento della misura.
- **Nessuna coordinata GPS**: i punti sono identificati solo da area + direzione.

### 5.2 `salinity.csv`
- Colonne: `date, area, point, core_length, segment, from, salinity, top, notes, num_reices, date_reiced, date_reiced2, expected_num_reices, zone, iteration`.
- Formato data **diverso** dal file spessori: `11/29/24` (M/D/YY) invece di `26-Nov-24`.
- `core_length` presente solo su 63 righe (una per carota) → **63 carote** identificabili, contro le 59 citate dal paper: da verificare.
- `point` con nomi incoerenti (`Centre`, `marker`, `+2d`, `C+10m`, `a`, `b`, …).
- `notes` contiene due campi uniti con `" - "` (es. `to be verified - nan`, `nan - suspicious for an area re-iced a week before`): da separare e usare nel QA.
- Salinità tra 0,47 e 20,74 ppt.

### 5.3 Istogrammi di luminosità
- Sono **45 file, non 46** come riportato nelle ricerche precedenti.
- Esistono **2 layout di colonne** con ordine diverso → leggere sempre per nome, mai per posizione.
- Gruppi: `S.CTR` (supercontrollo), `CTR`, `Dec`, `Jan`, `Feb`, `Dec+Feb`, `Jan+Feb`, più due colonne `(NEXP)` sempre vuote.
- Ogni colonna `_perc` somma a 100; `_cumul` è la cumulata.
- **Metodo originale degli autori** (da `relative_luminance_code.py`):
  1. luminosità media di un gruppo = media pesata dell'indice di bin (0–99) con pesi `_perc`;
  2. normalizzazione: `(media_gruppo / media_S.CTR) × 100`;
  3. finestra analizzata: **23 maggio → 3 luglio 2025**;
  4. `Feb` e i gruppi `NEXP` sono esclusi dal grafico;
  5. nella legenda del grafico originale, `CTR` è etichettato come **"C2"** → il controllo usato nel confronto di luminosità è l'area C2 (quella drenata il 29 maggio). Da verificare sul paper.

### 5.4 Sonde SIMBA (NetCDF)
- Ogni file contiene solo `temperature(time, nsensors)` con **241 sensori** e coordinata `time`.
- **Nessun metadato**: niente unità, niente profondità, niente attributi. Con spaziatura di 2 cm, 241 sensori ≈ 4,8 m di stringa.
- L'ordine dei sensori (dall'alto o dal basso) e le interfacce aria/neve/ghiaccio/acqua vanno **ricavati dai profili di temperatura**.

| File | Intervallo temporale nel file | Passi |
| :--- | :--- | :-: |
| `SIMBA4_C1.nc` | 18 gen → 11 feb 2025 | 95 |
| `SIMBA2_R3.nc` | 18 gen → 17 apr 2025 | 350 |
| `SIMBA3_R4.nc` | 18 gen → 1 lug 2025 | 658 |
| `SIMBA5_R7.nc` | 18 gen → 1 lug 2025 | 656 |
| `SIMBA2_C2.nc` | 30 apr → 30 giu 2025 | 241 |

- **4 strumenti fisici → 5 file**: la sonda `SIMBA2` è stata prima in R3 e poi in C2.
- Il README ufficiale indica le finestre analizzate nel paper:
  - `SIMBA4_C1`: **25 gen → 10 feb 2025**;
  - `SIMBA2_C2`: **15 mag → 1 lug 2025**;
  - i file `SIMBA2*` e `SIMBA4` contengono dati prima e dopo il posizionamento della stringa → **vanno tagliati**.

> [!WARNING]
> Le ricerche precedenti dicevano "C2 danneggiata dalla fauna a febbraio" e "R3 spostata su C1 a maggio". I nomi dei file e il README ufficiale indicano invece **C1 attiva gen–feb** e **SIMBA2 spostata da R3 a C2**. In M1 va verificato sul paper quale sia la versione corretta, e il software deve seguire il README ufficiale.

### 5.5 Problemi nella documentazione ufficiale
- Il README dice testualmente: *"Ice_snow_data.csv — Machine readable ice and snow thickness data. Note in the paper we don't include"* → **la frase è troncata**. Probabilmente spiega perché le osservazioni di neve sono 923 e non 934. È una domanda concreta e legittima da fare al team.
- Il README cita `Ice_snow_data.csv` ma il file si chiama `ice_snow_data_final.csv`.

---

## 6. Architettura

```mermaid
flowchart LR
    Z["Zenodo<br/>10.5281/zenodo.19120738"] -->|fetch_zenodo.py + MD5| RAW["data/raw<br/>(non versionato)"]
    RAW --> CLEAN["Pipeline Python<br/>pulizia + normalizzazione"]
    CLEAN --> QA["Report QA<br/>anomalie e incoerenze"]
    CLEAN --> SCI["Analisi scientifica<br/>fit, delta, luminanza, SIMBA"]
    SCI --> TEST["pytest<br/>riproduzione Tabella 2"]
    QA --> JSON["data/processed/*.json"]
    SCI --> JSON
    JSON --> WEB["Next.js statico<br/>Plotly + Tailwind"]
    WEB --> V["Vercel<br/>(deploy gratuito)"]
```

### Stack v1
| Livello | Tecnologia | Motivo |
| :--- | :--- | :--- |
| Pipeline | Python 3.12, pandas, numpy, scipy, xarray, netCDF4 | Standard nella ricerca scientifica, leggibile dai data scientist di Real Ice |
| Test | pytest + GitHub Actions | Verifica automatica della riproducibilità |
| Output | JSON statici in `data/processed/` | Nessun backend, caricamento istantaneo |
| Frontend | Next.js (export statico), TypeScript, Tailwind CSS | Stack moderno e complementare a NEXUM |
| Grafici | Plotly.js | Zoom, hover con unità, export PNG |
| Deploy | Vercel | Gratuito, nessun cold start |

### Esclusi dalla v1 (aggiungere solo se servono davvero)
FastAPI, database, PostGIS, autenticazione, upload online di nuovi dati. *(Nota: la mappa MapLibre GL è stata inclusa in v1 ancorata a `69.1°N, 105°W` dichiarando esplicitamente che la disposizione interna degli 11 cerchi è schematica).*

---

## 7. Struttura del repository

```text
arctic-ice-explorer/
├── PIANO_PROGETTO.md          ← questo documento
├── README.md                  ← presentazione pubblica del progetto
├── .gitignore
├── data/
│   ├── raw/                   ← file Zenodo (ignorati da git)
│   └── processed/             ← JSON generati dalla pipeline
├── docs/
│   ├── M0_dataset_audit.txt   ← audit completo dei dati
│   └── methodology.md         ← (M2) metodi e scelte scientifiche
├── pipeline/
│   ├── requirements.txt
│   ├── src/
│   │   ├── fetch_zenodo.py    ← download + verifica licenza/MD5
│   │   ├── inspect_dataset.py ← audit M0
│   │   ├── load.py            ← (M1) caricamento e normalizzazione
│   │   ├── qa.py              ← (M1) controlli di qualità
│   │   ├── thickness.py       ← (M2) analisi spessori + fit
│   │   ├── luminance.py       ← (M3) luminosità relativa
│   │   ├── simba.py           ← (M4) sonde termometriche
│   │   └── export.py          ← JSON per il frontend
│   └── tests/
│       ├── test_load.py
│       ├── test_qa.py
│       ├── test_thickness_paper.py   ← riproduzione Tabella 2
│       └── test_luminance_original.py ← confronto con lo script originale
└── web/                       ← (M2) app Next.js
```

---

## 8. Moduli della v1

### Modulo 1 — Thickness Analyzer & Paper Reproducibility (priorità massima)
**Cosa mostra**
- Serie temporali di spessore ghiaccio (nov 2024 → mag 2025) per trattamento e per singola area.
- Sempre insieme: osservazioni grezze, curva stimata, intervallo di confidenza, nota di metodo.
- Spessore della neve sovrapponibile.
- Tabella "Paper vs Pipeline" che confronta i valori pubblicati con quelli ricalcolati.

**Gruppi di trattamento**
| Gruppo | Aree | Allagamenti |
| :--- | :--- | :--- |
| Control | C1, C2, C3 | nessuno |
| Flood-Dec | R1, R2 | dicembre 2024 |
| Flood-Jan | R5, R8 | gennaio 2025 |
| Flood-DF | R3, R4 | dicembre + febbraio |
| Flood-JF | R6, R7 | gennaio + febbraio |

> Il mapping aree → gruppi va confermato sul paper in M1 prima di scrivere qualsiasi test.

**Valori da riprodurre (Tabella 2 del paper, finestra 3–15 maggio 2025)** — da confermare leggendo il PDF:

| Trattamento | Spessore | Δ dal controllo |
| :--- | :-: | :-: |
| Control | 161 cm | — |
| Flood-Dec | 174 cm | +13 cm |
| Flood-Jan | 182 cm | +21 cm |
| Flood-DF | 190 cm | +29 cm |
| Flood-JF | 193 cm | +32 cm |

**Criteri di accettazione**
- [ ] `pytest` ricalcola i 5 valori con scarto ≤ 1 cm (o spiega in modo documentato ogni differenza).
- [ ] Il fit di 2° grado è applicato solo alle finestre del paper.
- [ ] Ogni grafico mostra i punti grezzi.
- [ ] Le righe escluse sono elencate con il motivo.

### Modulo 2 — Data Quality Inspector (priorità massima)
**Controlli automatici**
- righe completamente vuote;
- nomi di area non standard (`"R1 "`, `"R2-R4"`);
- nomi di punto incoerenti (71 varianti in spessori, 11 in salinità);
- formati data diversi tra file;
- valori mancanti per colonna;
- note `to be verified` / `suspicious` in `salinity.csv`;
- incoerenze tra `num_reices` ed `expected_num_reices`;
- misure registrate prima della data di allagamento dichiarata;
- outlier statistici di spessore per area e data;
- differenze di conteggio rispetto al paper (1.040 / 923 / 59).

**Output**
- [ ] Report QA leggibile (pagina web + JSON + CSV esportabile).
- [ ] Ogni anomalia ha: file, riga, colonna, valore, regola violata, gravità.
- [ ] Nessuna correzione silenziosa: ogni trasformazione è registrata.

### Modulo 3 — Luminance Explorer (priorità alta)
**Cosa mostra**
- Slider sui 45 giorni (17 feb → 7 lug 2025) con distribuzione e cumulata per gruppo.
- Serie della luminosità relativa normalizzata a `S.CTR = 100`.
- Eventi chiave annotati (drenaggio C2 del 29 maggio, finestra di vantaggio, inversione di fine giugno) — date da confermare sul paper.
- Box metodologico: *luminosità relativa da RGB linearizzato, non albedo fisico*.

**Criteri di accettazione**
- [ ] `test_luminance_original.py` confronta i valori con quelli prodotti dallo script originale degli autori, nella stessa finestra (23 mag → 3 lug 2025).
- [ ] Lettura per nome delle colonne (2 layout diversi).
- [ ] Gruppi `NEXP` esclusi e dichiarati.

### Modulo 4 — SIMBA Temperature Explorer (v1.1, priorità alta)
**Fase A (subito dopo la v1)**
- Heatmap tempo × sensore delle temperature per ognuno dei 5 file.
- Taglio alle finestre ufficiali del README (`SIMBA4_C1`: 25/01–10/02; `SIMBA2_C2`: 15/05–01/07).
- Annotazione degli spostamenti della sonda SIMBA2 (R3 → C2).

**Fase B (solo dopo aver verificato il metodo sul paper)**
- Stima delle interfacce e dello spessore.
- Tasso di fusione con soglia di riferimento **−0,5 °C**.
- Analisi di sensibilità tra −0,2 °C e −1,5 °C.

### Modulo 5 — Salinity Profiler (priorità media, dopo la v1.1)
- Profili verticali profondità (cm) × salinità (ppt) per area e data.
- Confronto tra controlli e aree allagate nel tempo.

---

## 9. Roadmap

| Fase | Obiettivo | Priorità | Stima | Stato |
| :-: | :--- | :-: | :-: | :-: |
| **M0** | Esame di dataset, documentazione, variabili e licenza | Massima | 2–3 h | ✅ Completata |
| **M1** | Pipeline Python: caricamento, normalizzazione, QA + `docs/methodology.md` | Massima | 1 weekend | ✅ Completata |
| **M2** | Thickness Analyzer con riproduzione della Tabella 2 + primo frontend | Massima | 1 weekend | ✅ Completata |
| **M3** | Luminance Explorer (45 giorni + scrubber Worldview + test script originale) | Alta | 3–5 h | ✅ Completata |
| **M4** | SIMBA Temperature Explorer (fase A: 5 NetCDF heatmap 2D + canale 240) | Alta | 3–5 h | ✅ Completata |
| **M5** | Salinity Profiler (59 carote verticali + medie per trattamento + QA) + Mappa Cambridge Bay (MapLibre GL) & UI Revolut/PayPal | Media | 3–4 h | ✅ Completata |
| **M6** | README tecnico, GitHub Actions CI, push GitHub, deploy Vercel e primo contatto Real Ice | Alta | 3–4 h | 🔄 CI & README fatti; mancano push GitHub + Vercel + outreach |
| **M7** | Studio di `RI-ardupilot`, ArduSub, ROS 2, simulazione | Successiva | — | — |
| **M8** | AI e ottimizzazione delle missioni | Successiva | — | — |

**Primo contatto con Real Ice: dopo M2 + M3** (demo scientificamente verificata), senza aspettare M4–M8.

### M1 — Checklist completata (25/11/2026)
- [x] Metodologia e anomalie verificate e annotate in `docs/methodology.md` (mapping aree → trattamenti, riconciliazione `1.040 / 923 / 59`, canale 240 SIMBA, discrepanza `C1`/`C2`, `20250704_histogram.csv`).
- [x] `constants.py` + `load.py`: date ISO 8601, nomi area normalizzati (`area_raw` conservato), `Point` normalizzati (`point_raw` conservato), 25 righe vuote rimosse con log esplicito, separazione canale 240 SIMBA, lettura per nome dei 45 istogrammi.
- [x] `qa.py`: 57 finding tracciati (`errors=0`, `warnings=32`, `info=25`), 12 trasformazioni loggate, riconciliazione 3/3 con i conteggi del paper, export in `data/processed/qa_report.json` e `data/processed/qa_findings.csv`.
- [x] `test_load.py` e `test_qa.py`: **23/23 test verdi** con `pytest` (dati reali + test sintetici su errori).
- [x] Repository Git inizializzato (con `data/raw/` ignorato).

### M2 — Checklist completata (25/11/2026)
- [x] `thickness.py`: aggregazione per gruppo e area, fit polinomiale di 2° grado OLS con intervalli di confidenza Student-t al 95% (estrapolazione bloccata da `ValueError`), tracciamento esplicito delle esclusioni.
- [x] `test_thickness_paper.py`: riproduzione Tabella 2 verificata (**5/5 gruppi ≤ 1 cm** sulla media 3–15 maggio; **5/5 dentro il 95% CI** del fit Poly-2 al 9 maggio, con `Flood-Dec` documentato a `+1.01 cm` senza tuning post-hoc; mediana Control esatta `162.0 cm`). **27/27 test verdi.**
- [x] `export.py`: esportazione JSON/CSV in `data/processed/` e mirror in `web/public/data/`.
- [x] Frontend Next.js 15 (export statico, Tailwind CSS v4, Plotly): pagine `/` (*Thickness & Table 2*), `/qa/` (*Data Quality Inspector* con filtri e download CSV/JSON) e `/methodology/` (*Methodology & Attribution*). Build statica verificata con zero errori.

---

## 10. Regole scientifiche (non negoziabili)

1. Nessun valore mostrato senza indicare unità, finestra temporale e numero di osservazioni.
2. Nessuna curva senza i dati grezzi accanto.
3. Il fit polinomiale non viene esteso oltre l'intervallo delle osservazioni.
4. Ogni esclusione di dati è dichiarata con il motivo.
5. Se un valore del paper non viene riprodotto, si documenta la differenza invece di "aggiustare" il codice per farlo tornare.
6. Si usano i termini degli autori: *relative luminance*, non *albedo*.
7. Lo schema delle aree è dichiarato come schematico (nessuna coordinata pubblica).

---

## 11. Attribuzione e disclaimer (da riportare nell'app e nel README)

> Independent open-source project. Not affiliated with or endorsed by Real Ice.
>
> Data: Real Ice (2026). *Data collected during the winter and spring 2024/25 by Real Ice in Cambridge Bay, Canada*. Zenodo. https://doi.org/10.5281/zenodo.19120738 — licensed under CC BY 4.0.
>
> Paper: Blanchard-Wrigglesworth, E., Ceccolini, A., et al. (2026). *Artificial Flooding Leads to Thicker and Brighter Arctic Sea Ice*. *Earth's Future*. https://doi.org/10.1029/2025EF007894
>
> The field campaign was carried out with Inuit co-researchers from the Ekaluktutiak Hunters and Trappers Organization (EHTO), Cambridge Bay, Nunavut.

---

## 12. Piano di contatto (dopo M2 + M3)

### Destinatari, in ordine
1. **Tommaso Di Gioacchino** — Data Science (LinkedIn, in italiano). È il contatto più vicino al lavoro fatto.
2. **Andrea Ceccolini** — CEO (`andrea@realice.eco`, in inglese), eventualmente con **Simon Woods** (`simon@realice.eco`) in copia.
3. **Yoann Lapijover** — Robotics Field Engineering: solo più avanti, quando ci sarà qualcosa su R.I.N.O. / ArduPilot.

### Contenuto del messaggio
- Chi sei, in due righe.
- Cosa hai costruito sui **loro** dati pubblici, con il link alla demo e al repository.
- Un risultato concreto: *"la pipeline riproduce la Tabella 2 del paper dai dati grezzi"*.
- 1–2 osservazioni utili trovate nei dati (es. la frase troncata nel README, le 934 vs 923 osservazioni di neve), presentate come domande e non come critiche.
- Una domanda aperta: *"Quale di questi strumenti vi sarebbe più utile per la campagna 2026/27?"*

### Da NON fare
- Non aprire elencando i bug del sito (pulsante *Reach Out*, logo invisibile su `/contact`, link rotto su `/about`): restano un possibile contributo separato da proporre solo se interessa.
- Non chiedere genericamente "posso entrare nel team?".
- Non promettere funzionalità di robotica o AI non ancora fatte.

---

## 13. Rischi e mitigazioni

| Rischio | Mitigazione |
| :--- | :--- |
| Il progetto ruba tempo a NEXUM (RTB gen/feb, PB 26 marzo 2027) ed esami | Blocchi di lavoro limitati nel weekend; v1 ridotta; NEXUM ha sempre la priorità |
| I valori della Tabella 2 non si riproducono esattamente | Documentare la differenza e chiedere chiarimenti: è comunque un risultato utile |
| Metodo del paper non del tutto ricostruibile dai dati pubblici | Dichiararlo nel `methodology.md` e trasformarlo in una domanda per il team |
| Interpretazione errata dei dati SIMBA (ordine sensori, finestre) | Fase A solo visualizzazione; fase B solo dopo verifica sul paper |
| Real Ice non risponde | Il progetto resta un portfolio solido su dati scientifici reali, complementare a NEXUM |
| Uso improprio dei dati | Licenza CC BY 4.0 verificata, dati grezzi non redistribuiti, citazione completa |

---

## 14. Domande aperte (aggiornato dopo M1)

- [x] Perché le osservazioni di neve sono 934 nel CSV e 923 nel paper? → **Risolto:** 11 righe solo-neve (`Thickness = NaN`, `Point = Marker`) del `20-May-25` (`934 - 11 = 923`).
- [x] Perché le carote identificabili sembrano 63 (`core_length` non nulli) e il paper ne cita 59? → **Risolto:** le carote uniche (`segment == 1`) sono esattamente **59**; i 63 valori non nulli sono solo `core_length` ripetuto su tutti i segmenti delle prime 10 carote.
- [x] I sensori SIMBA sono numerati dall'alto verso il basso? → **Risolto:** sì, indici `0..239` top-down (aria → neve → ghiaccio → oceano), mentre l'indice **`240`** (241° canale) è il sensore di temperatura aria esterna e va separato!
- [~] Confermare con il team la frase troncata nel README (*"Note in the paper we don't include…"*) e lo scambio `C1`/`C2` tra testo del paper e nomi file `SIMBA4_C1.nc` / `SIMBA2_C2.nc`. → **Aggiornamento (17 dic 2026, Tommaso Di Gioacchino):** nota presa sulla frase troncata nel README; i nomi file su Zenodo risultano coerenti con la didascalia della **Figura 12** e il testo in *Data and Methods* contiene probabilmente un refuso (segnalazione girata al team per conferma finale).
- [ ] La colonna `CTR` degli istogrammi corrisponde solo all'area C2 (come indicato nella legenda di `relative_luminance_code.py`)?
- [ ] Come vanno interpretate le 3 righe `R2-R4` (`12-Dec-24`), i 2 `Reiced = 2` senza `DateReiced2` in `R7` e i `DateReiced` di dicembre in `R5`/`R7`?
- [x] Perché `Jan+Feb_perc` / `Jan+Feb_cumul` sono 100% `NaN` in `20250704_histogram.csv`? → **Risolto (17 dic 2026, Tommaso Di Gioacchino):** nessun errore nei dati — quel giorno il volo del drone non ha coperto tutta l'area e la zona `Jan+Feb` è rimasta scoperta.

---

## 15. Comandi utili

```powershell
# Posizionarsi nel progetto
cd "$env:USERPROFILE\Desktop\arctic-ice-explorer"

# Riscaricare / verificare i dati da Zenodo (video esclusi)
.\.venv\Scripts\python.exe pipeline\src\fetch_zenodo.py

# Includere anche i video
.\.venv\Scripts\python.exe pipeline\src\fetch_zenodo.py --with-videos

# Rigenerare l'audit M0
.\.venv\Scripts\python.exe pipeline\src\inspect_dataset.py > docs\M0_dataset_audit.txt

# Eseguire i test (da M1 in poi)
.\.venv\Scripts\python.exe -m pytest pipeline\tests -v
```

---

## 16. Parte 2 — Robotics & AI (obiettivo di medio periodo)

Da affrontare solo dopo la v1 e dopo un primo feedback da Real Ice.

- **M7 — Studio**: struttura di `Real-Ice/RI-ardupilot` (fork ArduPilot con ArduSub), formato dei log (MAVLink / DataFlash), ROS 2, simulatori (Gazebo, Stonefish).
- **M8 — Possibili contributi**: analisi della telemetria, visualizzazione dei percorsi, simulazione di missioni, rilevamento di anomalie, pianificazione.
- Collegamento italiano: BioRobotics Institute della Scuola Superiore Sant'Anna (Pisa), che collabora allo sviluppo di R.I.N.O.

> [!NOTE]
> Nessuna di queste attività va annunciata nel repository della v1 finché non esiste codice reale.
