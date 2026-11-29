import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

const frontendDir = path.resolve(import.meta.dirname, "..");
const standaloneDir = path.join(frontendDir, ".next", "standalone");
const staticSrc = path.join(frontendDir, ".next", "static");
const staticDst = path.join(standaloneDir, ".next", "static");
const publicSrc = path.join(frontendDir, "public");
const publicDst = path.join(standaloneDir, "public");

if (fs.existsSync(staticSrc)) {
  fs.mkdirSync(path.dirname(staticDst), { recursive: true });
  fs.cpSync(staticSrc, staticDst, { recursive: true });
}
if (fs.existsSync(publicSrc)) {
  fs.cpSync(publicSrc, publicDst, { recursive: true });
}

const child = spawn(
  process.execPath,
  [path.join(standaloneDir, "server.js")],
  {
    cwd: standaloneDir,
    stdio: "inherit",
    env: {
      ...process.env,
      HOSTNAME: process.env.MIRAGE_BIND_HOST || "127.0.0.1",
      PORT: process.env.FRONTEND_PORT || "3000",
    },
  }
);

child.on("exit", (code) => process.exit(code ?? 0));
