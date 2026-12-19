# 🇸🇰 Slovenčina Studio 🇮🇹

> A single-file web app to learn **Slovak** from **Italian**.
> Flashcards, verb conjugation, grammar-case sentences, and photo-to-words OCR — all running locally.

![HTML](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Tesseract.js](https://img.shields.io/badge/Tesseract.js-OCR-blue)
![License](https://img.shields.io/badge/license-MIT-green)

---

## ✨ Key Features

| Module | Description |
|--------|-------------|
| 🃏 **Vocabulary Flashcards** | IT → SK drill with instant feedback, success/error counters, and random sessions |
| 🗣️ **Verb Conjugation** | Present-tense conjugation drills for all 6 persons (ja, ty, on/ona, my, vy, oni) |
| 📚 **Case-based Sentences** | Auto-generated sentences for **Nominatív, Genitív, Datív, Akuzatív, Lokál, Inštrumentál** |
| 📷 **Photo OCR Import** | Recognizes SK ↔ IT pairs from images (photos, screenshots, notes) using **Tesseract.js** locally |
| 🔍 **Auto-discovery** | New words and verbs unlock randomly while you study |
| 💾 **Persistence** | All data saved to **localStorage** — no server, no account |
| 🔒 **Total privacy** | Uploaded images never leave the device: OCR runs in the browser |

---

## 🚀 Quick Demo

Open `Applicazione slovacco-italiano-V2.html` in any modern browser (Chrome, Firefox, Safari, Edge).
No build step, no backend, no installation required: **everything is in one HTML file**.

---

## 🧭 How to Use

### 1️⃣ Flashcards Page
- Switch between **Practice** and **Words (N)** to manage your deck.
- Enable **"Discover new words"** to unlock extra vocabulary randomly.
- Type the Slovak translation and press *Check Answer*.

### 2️⃣ Verbs Page
- The app picks a random verb + person.
- Type the correct conjugated form.
- You can add custom verbs (infinitive + 6 forms).

### 3️⃣ Sentences & Cases Page
- Pick a grammatical case (or *Random*).
- Translate the Italian sentence into Slovak.
- The generator builds real sentences from your own vocabulary and verbs.

### 4️⃣ Photo Import (OCR)
- Go to **Flashcards → Words → Import words from photo**.
- Drag an image, paste with `Ctrl/Cmd+V`, take a photo, or upload a file.
- The app proposes the pairs it found: you can edit, swap, or remove them before adding.
- Supported formats: `dom = casa`, `dom - casa`, `dom → casa`, `dom: casa`, or two side-by-side columns.

---

## 🛠️ Tech Stack

- **HTML5** (semantic)
- **Tailwind CSS v4** (browser CDN build)
- **Vanilla JavaScript** (no framework)
- **Tesseract.js v5** for offline OCR (`slk+ita`)
- **LocalStorage API** for persistence
- **Canvas API** for image pre-processing (resize + contrast equalization)

---

## 📂 Project Structure

---

## 🧠 How It Works Internally

### Initial dictionary
- `INITIAL_VOCAB` → ~250 Italian ↔ Slovak words with gender and declensions (acc, gen, dat, loc, inst)
- `INITIAL_VERBS` → 9 base verbs with 6 forms each

### Discoverable pools
- `DISCOVERABLE_VOCAB` → extra words that can be unlocked
- `DISCOVERABLE_VERBS` → extra verbs that can be unlocked

### Sentence engine
- `SENTENCE_TEMPLATES` → 6 templates (one per case)
- `buildSentenceWordPool()` → filters words that have the required declension
- `generateSentenceExercise()` → combines subject / verb / object

### OCR pipeline
1. `prepareImage(file)` → creates canvas, resizes to max 2200px, converts to grayscale, normalizes contrast
2. `Tesseract.createWorker('slk+ita')` → worker is reused
3. `parseOcrText(text)` → regex with multiple separators
4. `skScore / itScore` → auto-detects the Slovak column (heuristic: diacritics + dictionary lookup)
5. Review UI → checkboxes, inline editing, swap, remove

---

## 🧪 Suggested Manual Tests

| Scenario | Expected result |
|----------|-----------------|
| Add a duplicate Slovak word | "Already present" alert |
| Add a word with duplicate Italian | Confirm dialog to proceed |
| Conjugate `byť` / `ja` | `som` ✅ |
| Akuzatív sentence with "čítať" | `ja čítam knihu` |
| Import screenshot with `dom = casa` | 1 row proposed, checkbox on |
| Import image with an existing word | Row tagged "already present", checkbox off |

---

## 🔐 Privacy

- No data sent to external servers.
- Images are processed **in memory only**.
- All user data lives in browser `localStorage`.
- To wipe everything: **DevTools → Application → Local Storage → remove**.

---

## 🌐 Supported Browsers

| Browser | Minimum version |
|---------|-----------------|
| Chrome / Edge | 90+ |
| Firefox | 90+ |
| Safari | 15+ |
| Mobile Chrome / Safari | 15+ |

---

## 🗺️ Roadmap

- [ ] Past/future tense support for verbs
- [ ] JSON deck export/import
- [ ] "Spaced repetition" review mode (SM-2)
- [ ] Slovak TTS audio (SpeechSynthesis)
- [ ] Per-word historical statistics
- [ ] Installable offline PWA
- [ ] Automated tests with Vitest
