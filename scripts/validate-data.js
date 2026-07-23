import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dataPath = fileURLToPath(new URL("../public/questions.json", import.meta.url));
const data = JSON.parse(readFileSync(dataPath, "utf8").replace(/^\uFEFF/, ""));
const errors = [];
const ids = new Set();

if (!Array.isArray(data.categories) || data.categories.length === 0) {
  errors.push("Lipsesc categoriile.");
}

for (const category of data.categories || []) {
  if (!category.id || !category.name || !Array.isArray(category.questions)) {
    errors.push(`Categorie invalidă: ${JSON.stringify(category)}`);
    continue;
  }
  for (const question of category.questions) {
    if (ids.has(question.id)) errors.push(`ID duplicat: ${question.id}`);
    ids.add(question.id);
    if (!question.question?.trim()) errors.push(`Text lipsă la ${question.id}`);
    if (!Array.isArray(question.options) || question.options.length !== 3) {
      errors.push(`${question.id} nu are exact 3 variante.`);
    }
    if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex > 2) {
      errors.push(`${question.id} are correctIndex invalid.`);
    }
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(`Date valide: ${data.categories.length} categorii, ${ids.size} întrebări.`);
