// ══════════════════════════════════════════════════════
//  api/data.js — SGT Stock Management API
//  Handles ALL database operations via a single endpoint
//
//  GET  /api/data?action=load   → fetch all data
//  POST /api/data               → { action, ...params }
// ══════════════════════════════════════════════════════

import { neon } from "@neondatabase/serverless";

// ── CORS headers (allows browser to call this API) ──
const CORS_HEADERS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// ── Generate a unique ID ──
function uid() {
  return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
}

// ── Create DB tables if they don't exist ──
async function ensureSchema(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS varieties (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      description TEXT DEFAULT ''
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS sizes (
      id               TEXT PRIMARY KEY,
      variety_id       TEXT NOT NULL,
      name             TEXT NOT NULL,
      pieces_per_box   INTEGER NOT NULL DEFAULT 1,
      liters_per_piece NUMERIC(10,4) NOT NULL DEFAULT 0
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS transactions (
      id         TEXT PRIMARY KEY,
      date       TEXT NOT NULL,
      type       TEXT NOT NULL,
      variety_id TEXT NOT NULL,
      size_id    TEXT NOT NULL,
      boxes      INTEGER NOT NULL DEFAULT 0,
      pieces     INTEGER NOT NULL DEFAULT 0,
      liters     NUMERIC(12,4) NOT NULL DEFAULT 0,
      remarks    TEXT DEFAULT '',
      ts         BIGINT NOT NULL DEFAULT 0
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS opening_stock (
      id         TEXT PRIMARY KEY,
      variety_id TEXT NOT NULL,
      size_id    TEXT NOT NULL,
      boxes      INTEGER NOT NULL DEFAULT 0,
      date       TEXT,
      UNIQUE(variety_id, size_id)
    )
  `;
}

// ── Main handler (Node.js req/res style for Vercel) ──
export default async function handler(req, res) {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  // Add CORS headers to every response
  Object.entries(CORS_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
  res.setHeader("Content-Type", "application/json");

  // Connect to Neon
  if (!process.env.DATABASE_URL) {
    res.status(500).json({ error: "DATABASE_URL not set in environment variables" });
    return;
  }

  let sql;
  try {
    sql = neon(process.env.DATABASE_URL);
    await ensureSchema(sql);
  } catch (e) {
    res.status(500).json({ error: "Database connection failed: " + e.message });
    return;
  }

  try {
    // ════════════════════════════════════
    //  GET /api/data?action=load
    // ════════════════════════════════════
    if (req.method === "GET") {
      const action = req.query && req.query.action;
      if (action === "load") {
        const [varieties, sizes, transactions, openingStock] = await Promise.all([
          sql`SELECT id, name, description AS desc FROM varieties ORDER BY name`,
          sql`SELECT id, variety_id AS "varietyId", name,
                     pieces_per_box AS "piecesPerBox",
                     CAST(liters_per_piece AS FLOAT) AS "litersPerPiece"
              FROM sizes ORDER BY name`,
          sql`SELECT id, date, type, variety_id AS "varietyId", size_id AS "sizeId",
                     boxes, pieces, CAST(liters AS FLOAT) AS liters, remarks, ts
              FROM transactions ORDER BY ts DESC`,
          sql`SELECT id, variety_id AS "varietyId", size_id AS "sizeId", boxes, date
              FROM opening_stock`
        ]);
        res.status(200).json({ varieties, sizes, transactions, openingStock });
        return;
      }
      res.status(400).json({ error: "Unknown action: " + action });
      return;
    }

    // ════════════════════════════════════
    //  POST /api/data  { action, ...data }
    // ════════════════════════════════════
    if (req.method === "POST") {
      const body   = req.body;
      const action = body.action;

      // ── Add Variety ──
      if (action === "add_variety") {
        const id = uid();
        await sql`INSERT INTO varieties (id, name, description) VALUES (${id}, ${body.name}, ${body.desc || ""})`;
        res.status(200).json({ id, name: body.name, desc: body.desc || "" });
        return;
      }

      // ── Delete Variety (also deletes its sizes via app logic) ──
      if (action === "delete_variety") {
        await sql`DELETE FROM sizes   WHERE variety_id = ${body.id}`;
        await sql`DELETE FROM varieties WHERE id = ${body.id}`;
        res.status(200).json({ deleted: true });
        return;
      }

      // ── Add Size ──
      if (action === "add_size") {
        const id = uid();
        await sql`
          INSERT INTO sizes (id, variety_id, name, pieces_per_box, liters_per_piece)
          VALUES (${id}, ${body.varietyId}, ${body.name}, ${body.piecesPerBox}, ${body.litersPerPiece})
        `;
        res.status(200).json({ id, varietyId: body.varietyId, name: body.name, piecesPerBox: body.piecesPerBox, litersPerPiece: body.litersPerPiece });
        return;
      }

      // ── Update Size ──
      if (action === "update_size") {
        await sql`
          UPDATE sizes SET
            variety_id       = ${body.varietyId},
            name             = ${body.name},
            pieces_per_box   = ${body.piecesPerBox},
            liters_per_piece = ${body.litersPerPiece}
          WHERE id = ${body.id}
        `;
        res.status(200).json({ updated: true });
        return;
      }

      // ── Delete Size ──
      if (action === "delete_size") {
        await sql`DELETE FROM sizes WHERE id = ${body.id}`;
        res.status(200).json({ deleted: true });
        return;
      }

      // ── Add Transaction ──
      if (action === "add_transaction") {
        const id = uid();
        await sql`
          INSERT INTO transactions (id, date, type, variety_id, size_id, boxes, pieces, liters, remarks, ts)
          VALUES (${id}, ${body.date}, ${body.type}, ${body.varietyId}, ${body.sizeId},
                  ${body.boxes}, ${body.pieces}, ${body.liters}, ${body.remarks || ""}, ${body.ts})
        `;
        res.status(200).json({ id, ...body });
        return;
      }

      // ── Delete Transaction ──
      if (action === "delete_transaction") {
        await sql`DELETE FROM transactions WHERE id = ${body.id}`;
        res.status(200).json({ deleted: true });
        return;
      }

      // ── Set Opening Stock (upsert — insert or update) ──
      if (action === "set_opening_stock") {
        const id = uid();
        await sql`
          INSERT INTO opening_stock (id, variety_id, size_id, boxes, date)
          VALUES (${id}, ${body.varietyId}, ${body.sizeId}, ${body.boxes}, ${body.date})
          ON CONFLICT (variety_id, size_id)
          DO UPDATE SET boxes = EXCLUDED.boxes, date = EXCLUDED.date
        `;
        res.status(200).json({ id, varietyId: body.varietyId, sizeId: body.sizeId, boxes: body.boxes, date: body.date });
        return;
      }

      // ── Delete Date Range (for cleanup page) ──
      if (action === "delete_range") {
        let result;
        if (body.varietyId && body.type) {
          result = await sql`DELETE FROM transactions WHERE date >= ${body.from} AND date <= ${body.to} AND variety_id = ${body.varietyId} AND type = ${body.type} RETURNING id`;
        } else if (body.varietyId) {
          result = await sql`DELETE FROM transactions WHERE date >= ${body.from} AND date <= ${body.to} AND variety_id = ${body.varietyId} RETURNING id`;
        } else if (body.type) {
          result = await sql`DELETE FROM transactions WHERE date >= ${body.from} AND date <= ${body.to} AND type = ${body.type} RETURNING id`;
        } else {
          result = await sql`DELETE FROM transactions WHERE date >= ${body.from} AND date <= ${body.to} RETURNING id`;
        }
        res.status(200).json({ deleted: result.length, ids: result.map(r => r.id) });
        return;
      }

      res.status(400).json({ error: "Unknown action: " + action });
      return;
    }

    res.status(405).json({ error: "Method not allowed" });

  } catch (e) {
    console.error("SGT API Error:", e);
    res.status(500).json({ error: e.message });
  }
}
