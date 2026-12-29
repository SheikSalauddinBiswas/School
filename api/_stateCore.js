/* CampusMark cloud-state handler core.
   Pure logic with injected SQL so it can be unit-tested without a
   database. The Vercel route in api/state.js wires this to Neon via
   DATABASE_URL. The whole school state lives as one JSON document
   in a single row (same proven pattern as MasterKhata); every save
   bumps a monotonic revision and a client PUTs with expectedVersion
   = the revision it loaded. If the cloud revision has moved
   (another device saved first) the PUT is rejected 409 and NOTHING
   is overwritten — no silent overwrite of attendance/marks/fees.
   expectedVersion:null means "I expect an empty cloud" (first save).
   When no database is configured the handler answers 503
   database_not_configured and the client calmly falls back to
   localStorage, so the demo works before env setup. */

const MAX_STATE_BYTES = 4 * 1024 * 1024; // under Vercel's ~4.5 MB body limit

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

const LIST_FIELDS = ["users", "students", "teachers", "classes", "subjects",
  "attendance", "results", "feeInvoices", "admissions", "notices", "gallery",
  "events", "assignments", "submissions", "materials", "library", "leaves",
  "messages", "notifications", "audit", "expenses", "profileRequests"];

function validateState(data) {
  if (!isPlainObject(data)) return "state must be a JSON object";
  for (const f of LIST_FIELDS) {
    if (data[f] !== undefined && !Array.isArray(data[f]))
      return f + " must be an array";
  }
  let size;
  try { size = JSON.stringify(data).length; }
  catch (e) { return "state is not JSON-serializable"; }
  if (size > MAX_STATE_BYTES) return "state too large";
  return null;
}

function createHandler({ getSql }) {
  let tableReady = null;
  async function ensureTable(sql) {
    if (!tableReady) {
      tableReady = (async () => {
        await sql`CREATE TABLE IF NOT EXISTS school_state (
          id int PRIMARY KEY,
          data jsonb NOT NULL,
          updated_at timestamptz NOT NULL DEFAULT now(),
          revision bigint NOT NULL DEFAULT 0
        )`;
        await sql`ALTER TABLE school_state
          ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 0`;
      })().catch(err => { tableReady = null; throw err; });
    }
    return tableReady;
  }

  return async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Frame-Options", "DENY");
    const send = (code, obj) => res.status(code).json(obj);

    const len = Number(req.headers && req.headers["content-length"]);
    if (Number.isFinite(len) && len > MAX_STATE_BYTES + 64 * 1024)
      return send(413, { error: "state too large" });

    const sql = getSql();
    if (!sql) return send(503, { error: "database_not_configured" });

    try {
      if (req.method === "GET" && req.query && req.query.ping) {
        let rows;
        try {
          rows = await sql`SELECT updated_at, revision FROM school_state WHERE id = 1`;
        } catch (e) {
          await ensureTable(sql);
          rows = await sql`SELECT updated_at, revision FROM school_state WHERE id = 1`;
        }
        return send(200, { ok: true, ping: true,
          updatedAt: rows.length ? rows[0].updated_at : null,
          version: rows.length ? Number(rows[0].revision) : null });
      }
      await ensureTable(sql);
      if (req.method === "GET") {
        const rows = await sql`SELECT data, updated_at, revision FROM school_state WHERE id = 1`;
        if (!rows.length) return send(200, { data: null, updatedAt: null, version: null });
        return send(200, { data: rows[0].data, updatedAt: rows[0].updated_at,
          version: Number(rows[0].revision) });
      }
      if (req.method === "PUT") {
        let body = req.body;
        if (typeof body === "string") {
          try { body = JSON.parse(body); }
          catch (e) { return send(400, { error: "invalid_json" }); }
        }
        const data = isPlainObject(body) && "data" in body ? body.data : body;
        const problem = validateState(data);
        if (problem) return send(400, { error: problem });
        const hasExpected = isPlainObject(body) && "expectedVersion" in body;
        const expected = hasExpected ? body.expectedVersion : undefined;
        if (hasExpected && expected !== null &&
            !(Number.isInteger(expected) && expected >= 0))
          return send(400, { error: "invalid_version" });
        const json = JSON.stringify(data);
        let rows;
        if (!hasExpected) {
          rows = await sql`
            INSERT INTO school_state (id, data, updated_at, revision)
            VALUES (1, ${json}::jsonb, now(), 1)
            ON CONFLICT (id) DO UPDATE
              SET data = EXCLUDED.data, updated_at = now(),
                  revision = school_state.revision + 1
            RETURNING updated_at, revision`;
        } else if (expected === null) {
          rows = await sql`
            INSERT INTO school_state (id, data, updated_at, revision)
            VALUES (1, ${json}::jsonb, now(), 1)
            ON CONFLICT (id) DO NOTHING
            RETURNING updated_at, revision`;
        } else {
          rows = await sql`
            UPDATE school_state
            SET data = ${json}::jsonb, updated_at = now(),
                revision = revision + 1
            WHERE id = 1 AND revision = ${expected}
            RETURNING updated_at, revision`;
        }
        if (!rows.length) {
          const cur = await sql`SELECT updated_at, revision FROM school_state WHERE id = 1`;
          return send(409, { error: "version_conflict",
            updatedAt: cur.length ? cur[0].updated_at : null,
            version: cur.length ? Number(cur[0].revision) : null });
        }
        return send(200, { ok: true, updatedAt: rows[0].updated_at,
          version: Number(rows[0].revision) });
      }
      res.setHeader("Allow", "GET, PUT");
      return send(405, { error: "method_not_allowed" });
    } catch (err) {
      return send(500, { error: "database_error",
        code: String((err && err.code) || "").slice(0, 24) });
    }
  };
}

export { createHandler, validateState, MAX_STATE_BYTES, LIST_FIELDS };
