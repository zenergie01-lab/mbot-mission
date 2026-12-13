// Relais en ligne du « Hacker du Village » (remplace node relais-classe.js).
// Les routes /api/ping et /api/room/CODE/OP sont redirigées ici par vercel.json.
// Le serveur range seulement les messages ; la clé Supabase reste côté serveur.
const OPS = new Set(['ping', 'create', 'join', 'action', 'inbox', 'publish', 'state']);
const LECTURE = new Set(['ping', 'inbox', 'state']);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const q = req.query || {};
  const op = String(q.op || '');
  if (!OPS.has(op)) return res.status(404).json({ error: 'Route inconnue.' });
  if (!LECTURE.has(op) && req.method !== 'POST') return res.status(405).json({ error: 'POST uniquement.' });

  const url = process.env.SUPABASE_URL, cle = process.env.SUPABASE_ANON_KEY;
  if (!url || !cle) return res.status(503).json({ error: 'Serveur du village non configuré.' });

  let data;
  if (LECTURE.has(op)) {
    data = { after: String(q.after || '0'), mj: String(q.mj || ''), pid: String(q.pid || ''), key: String(q.key || '') };
  } else {
    data = req.body;
    if (typeof data === 'string') { try { data = JSON.parse(data || '{}'); } catch (e) { data = {}; } }
    data = data && typeof data === 'object' ? data : {};
  }
  const corps = JSON.stringify({ p_op: op, p_code: String(q.code || '').slice(0, 8), p_data: data });
  if (corps.length > 300000) return res.status(413).json({ error: 'Requête trop grande.' });

  try {
    const r = await fetch(url.replace(/\/$/, '') + '/rest/v1/rpc/village_relais', {
      method: 'POST',
      headers: { apikey: cle, Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json' },
      body: corps
    });
    if (!r.ok) return res.status(502).json({ error: 'Serveur du village indisponible (' + r.status + ').' });
    const rep = await r.json();
    return res.status(rep && rep.s ? rep.s : 502).json(rep && rep.b ? rep.b : { error: 'Réponse invalide.' });
  } catch (e) {
    return res.status(502).json({ error: 'Serveur du village injoignable.' });
  }
};
