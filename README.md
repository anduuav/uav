# UAS Quiz

Aplicație web cu teste grilă extrase din documentul `LICENTA UAS TOT......docx`.

## Funcționalități

- 412 întrebări împărțite în 9 categorii
- trecere automată la următoarea întrebare după un răspuns corect
- afișarea răspunsului corect după o greșeală
- punctaj și listă cu întrebările greșite la final
- test separat pentru fiecare categorie și test complet
- salvarea locală a celui mai bun scor
- interfață responsive pentru telefon, tabletă și desktop

## Rulare locală

Este necesar Node.js 20 sau mai nou.

```bash
npm start
```

Aplicația va fi disponibilă la `http://localhost:3000`.

Pentru verificări:

```bash
npm run check
```

## Publicare pe Railway

1. Creează un repository GitHub nou și urcă doar conținutul acestui folder.
2. În Railway, creează un proiect nou din acel repository.
3. Railway va detecta automat Node.js și va porni aplicația cu `npm start`.
4. Nu sunt necesare variabile de mediu. Railway furnizează automat variabila `PORT`.

## Actualizarea întrebărilor

Scriptul `scripts/parse-docx.ps1` regenerează `public/questions.json` din documentul Word:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\parse-docx.ps1 `
  -DocxPath "C:\cale\document.docx" `
  -OutputPath ".\public\questions.json"
```

După regenerare, rulează `npm run check`.
