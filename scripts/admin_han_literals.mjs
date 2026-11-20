import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("../apps/web/", import.meta.url));
const require = createRequire(path.join(web, "package.json"));
const ts = require("typescript");
const admin = path.join(web, "src/features/admin");
const texts = new Set();

function scan(file) {
  const ast = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  function visit(node) {
    const text = ts.isJsxText(node) ? node.text.trim() :
      ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node) ? node.text : "";
    if (/[\u3400-\u9fff]/u.test(text)) texts.add(text);
    ts.forEachChild(node, visit);
  }
  visit(ast);
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== "__fixtures__") walk(file);
    else if (/\.tsx?$/.test(entry.name) && !/\.test[.-]/.test(entry.name)) scan(file);
  }
}

walk(admin);
scan(path.join(web, "src/app/App.tsx"));
process.stdout.write(JSON.stringify([...texts]));
