// Starts on 3002, or the next port up that's free. Next only looks for one itself when no port is given.
import { spawn } from "node:child_process";
import { connect } from "node:net";

const taken = (port, host) => new Promise((done) => {
  const s = connect({ port, host });
  s.once("connect", () => { s.destroy(); done(true); });
  s.once("error", () => done(false));
});
let port = Number(process.env.PORT) || 3002;
while ((await taken(port, "127.0.0.1")) || (await taken(port, "::1"))) port++;
const child = spawn("next", ["dev", "-p", String(port), ...process.argv.slice(2)], { stdio: "inherit" });
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
child.on("exit", (code) => process.exit(code ?? 0));
