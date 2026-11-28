import { database } from "./db.ts";
import { importFeeds } from "./importer.ts";
import { editorPassword } from "./auth.ts";
import { importArtRecords } from "./art-records.ts";
if (process.argv[2] === "password") console.log(editorPassword());
else if (process.argv[2] === "import") {
  const mode = process.argv[3] || "live";
  if (mode === "art-records") {
    const db = database();
    try {
      console.table([importArtRecords(db)]);
    } finally {
      db.close();
    }
    process.exit(0);
  }
  if (mode !== "live" && mode !== "fixture")
    throw new Error("Choose live or fixture.");
  const db = database();
  try {
    const result = await importFeeds(db, mode);
    console.table(result);
    if (result.some((r) => !r.ok)) process.exitCode = 1;
  } finally {
    db.close();
  }
}
