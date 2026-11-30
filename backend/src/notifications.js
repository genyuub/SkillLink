import { query } from "./db.js";

/** Creates an in-app notification for a user. Pass a transaction client when the write must be atomic with the change it describes. */
export async function notifyUser(userId, { type, title, body = "", meta = {} }, client) {
  const run = client ? client.query.bind(client) : query;
  await run(
    "INSERT INTO notifications (user_id, type, title, body, meta) VALUES ($1,$2,$3,$4,$5)",
    [userId, type, title, body, meta]
  );
}
