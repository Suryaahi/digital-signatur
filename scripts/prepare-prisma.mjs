import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function readDatabaseUrlFromEnvFiles() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  for (const fileName of [".env.local", ".env"]) {
    const filePath = path.resolve(process.cwd(), fileName);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf8");
    const match = content.match(/^DATABASE_URL\s*=\s*(.+)$/m);
    if (match?.[1]) {
      return match[1].trim().replace(/^["']|["']$/g, "");
    }
  }
  return "";
}

function getGeneratedProvider() {
  const generatedSchemaPath = path.resolve(
    process.cwd(),
    "node_modules/.prisma/client/schema.prisma"
  );
  if (!fs.existsSync(generatedSchemaPath)) return null;
  const content = fs.readFileSync(generatedSchemaPath, "utf8");
  const match = content.match(/provider\s*=\s*"(sqlite|postgresql)"/);
  return match?.[1] ?? null;
}

const mode = process.argv[2] || "--generate";
const dbUrl = readDatabaseUrlFromEnvFiles();
const useSqlite = !process.env.VERCEL && dbUrl.startsWith("file:");
const targetProvider = useSqlite ? "sqlite" : "postgresql";
const schemaPath = useSqlite
  ? "prisma/schema.sqlite.prisma"
  : "prisma/schema.prisma";

function run(cmd) {
  execSync(cmd, { stdio: "inherit" });
}

console.log(
  `[prepare-prisma] Mode=${mode}, Target=${useSqlite ? "SQLite (local)" : "PostgreSQL (Neon/Vercel)"}`
);

const workerSrc = path.resolve(
  process.cwd(),
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs"
);
const workerDest = path.resolve(process.cwd(), "public/pdf.worker.min.mjs");
if (!fs.existsSync(workerDest) && fs.existsSync(workerSrc)) {
  fs.mkdirSync(path.dirname(workerDest), { recursive: true });
  fs.copyFileSync(workerSrc, workerDest);
  console.log("[prepare-prisma] Copied pdf.worker.min.mjs to public/");
}

const currentProvider = getGeneratedProvider();
if (currentProvider !== targetProvider) {
  run(`npx prisma generate --schema=${schemaPath}`);
} else {
  console.log(
    `[prepare-prisma] Prisma Client (${targetProvider}) already up-to-date.`
  );
}

if (mode === "--dev") {
  run(`npx prisma db push --skip-generate --schema=${schemaPath}`);
} else if (mode === "--build") {
  if (useSqlite) {
    run(`npx prisma db push --skip-generate --schema=${schemaPath}`);
  } else if (dbUrl) {
    run(`npx prisma migrate deploy --schema=${schemaPath}`);
  }
}
