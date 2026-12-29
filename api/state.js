/* Vercel serverless route: GET/PUT the whole CampusMark state JSON.
   Database: Neon Postgres connected from the Vercel Marketplace,
   which injects DATABASE_URL (aliases also accepted, see _db.js).
   Without a database this answers 503 and the client uses its
   localStorage fallback, so the site works before env setup. */
import { createHandler } from "./_stateCore.js";
import { getSql } from "./_db.js";

export default createHandler({ getSql });
