// Lance l'API et le site ensemble. Ctrl+C arrête les deux.
import { spawn } from "node:child_process";
import path from "node:path";

const apiPort = process.env.PORT ?? "4000";
const children = [];
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const c of children) c.kill("SIGTERM");
  process.exitCode = code;
}

function run(name, dir, args) {
  const child = spawn(process.execPath, args, {
    cwd: path.join(import.meta.dirname, dir),
    env: { ...process.env, PORT: apiPort },
    stdio: "inherit",
  });
  child.on("error", (e) => console.error(`${name} : ${e.message}`));
  child.on("exit", (code) => {
    if (!stopping) console.error(`\n${name} s'est arrêté : on arrête tout. Regarde le message ci-dessus.`);
    stop(code ?? 1);
  });
  children.push(child);
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

run("L'API", "backend", ["--env-file-if-exists=.env", "server.js"]);
// On attend que l'API réponde avant d'ouvrir le site : pas d'erreur 502 au démarrage.
for (let i = 0; i < 50 && !stopping; i++) {
  const ok = await fetch(`http://localhost:${apiPort}/api/auth/me`).then((r) => r.ok, () => false);
  if (ok) break;
  await new Promise((r) => setTimeout(r, 200));
}
if (!stopping) run("Le site", "frontend", ["node_modules/vite/bin/vite.js", ...process.argv.slice(2)]);
