import { database } from "./db.ts";
import { seed } from "./seed.ts";
import { app } from "./http.ts";
import { editorPassword } from "./auth.ts";
const db = database();
seed(db);
const server = app(db, editorPassword());
const port = Number(process.env.PORT || 4173);
server.on("error", (e) => {
  console.error(e.message);
  db.close();
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () =>
  console.log(
    "2:17 is open at http://127.0.0.1:" +
      port +
      "\nEditor desk: /admin · Get the local password with npm run admin:password",
  ),
);
function stop() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
