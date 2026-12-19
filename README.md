# 🇸🇰 Slovenčina Studio 🇮🇹

> Applicazione web single-file per imparare lo **slovacco** partendo dall'**italiano**.
> Flashcard, coniugazione verbale, frasi per caso grammaticale e importazione parole da foto tramite OCR locale.

![HTML](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Tesseract.js](https://img.shields.io/badge/Tesseract.js-OCR-blue)
![License](https://img.shields.io/badge/license-MIT-green)

---

## ✨ Caratteristiche principali

| Modulo | Descrizione |
|--------|-------------|
| 🃏 **Flashcard Vocabolario** | Allenamento IT → SK con verifica istantanea, contatore errori/riusciti e sessioni casuali |
| 🗣️ **Coniugazione Verbi** | Esercizi di coniugazione al **presente indicativo** per le 6 persone (ja, ty, on/ona, my, vy, oni) |
| 📚 **Frasi per Caso** | Generatore automatico di frasi per **Nominatív, Genitív, Datív, Akuzatív, Lokál, Inštrumentál** |
| 📷 **Import OCR da foto** | Riconosce coppie SK ↔ IT da immagini (foto, screenshot, appunti) usando **Tesseract.js** in locale |
| 🔍 **Scoperta automatica** | Nuove parole e nuovi verbi vengono sbloccati casualmente durante lo studio |
| 💾 **Persistenza** | Tutti i dati sono salvati in **localStorage** — nessun server, nessun account |
| 🔒 **Privacy totale** | Le immagini caricate non lasciano **mai** il dispositivo: l'OCR gira nel browser |

---

## 🚀 Demo rapida

Apri `Applicazione slovacco-italiano-V2.html` in un browser moderno (Chrome, Firefox, Safari, Edge).
Non serve alcun build step, backend o installazione: **è tutto in un file HTML**.

---

## 🧭 Come si usa

### 1️⃣ Pagina Flashcard
- Scegli **Allenamento** o **Parole (N)** per gestire il mazzo.
- Attiva **"Scopri nuove parole"** per sbloccare vocaboli extra casualmente.
- Digita la traduzione slovacca e premi *Verifica Risposta*.

### 2️⃣ Pagina Verbi
- Il sistema propone un verbo e una persona casuale.
- Scrivi la forma coniugata corretta.
- Puoi aggiungere verbi personalizzati (infinito + 6 forme).

### 3️⃣ Pagina Frasi & Casi
- Scegli un caso grammaticale (o *Random*).
- Traduci la frase italiana in slovacco.
- Il generatore costruisce frasi reali usando le parole e i verbi del tuo mazzo.

### 4️⃣ Import da foto (OCR)
- Vai in **Flashcard → Parole → Importa parole da foto**.
- Trascina un'immagine, incollala con `Ctrl/Cmd+V`, scatta una foto o carica un file.
- L'app propone le coppie trovate: puoi modificarle, invertirle o rimuoverle prima di aggiungerle.
- Formati supportati: `dom = casa`, `dom - casa`, `dom → casa`, `dom: casa`, due colonne affiancate.

---

## 🛠️ Stack tecnologico

- **HTML5** semantico
- **Tailwind CSS v4** (via CDN browser build)
- **JavaScript** vanilla (nessun framework)
- **Tesseract.js v5** per OCR offline (`slk+ita`)
- **LocalStorage API** per la persistenza
- **Canvas API** per pre-processing immagini (ridimensionamento + equalizzazione contrasto)

---

## 📂 Struttura del progetto
