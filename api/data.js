/* GET /api/data?id=<fonte>&<parâmetros> → { rows, at } ou { error }.
   Valida cada parâmetro, chama a fonte certa (Redshift, Google Sheets ou Meta Ads)
   e guarda o resultado por alguns minutos para não repetir a consulta:
   - no cache da Vercel (CDN), compartilhado entre todo mundo: a resposta de uma pessoa serve as outras
     sem rodar a função nem o Redshift. O login continua valendo, porque o middleware.js roda antes do cache;
   - na memória da função, para quando o cache da Vercel ainda não tem a resposta. */
const redshift = require('../lib/redshift-sources');
const sheets = require('../lib/sheets-sources');
const meta = require('../lib/meta-sources');
const insider = require('../lib/insider-sources');

const crypto = require('crypto');

/* o middleware.js já barra quem não fez login; esta conferência repete a do cookie
   para a API nunca ficar aberta se o middleware deixar de rodar */
function logado(req) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) return false;
  const m = /(?:^|;\s*)wr_session=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return false;
  const [body, sig] = decodeURIComponent(m[1]).split('.');
  if (!body || !sig) return false;
  const good = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  if (good.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return false;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')).exp > Date.now(); } catch (e) { return false; }
}

const SOURCES = Object.assign({}, redshift, sheets, meta, insider);

const DATE = /^20[0-9]{2}-[01][0-9]-[0-3][0-9]$/;
const RULES = {
  ini: DATE, fim: DATE, ini_yoy: DATE, fim_yoy: DATE, hoje: DATE, mtd_ini: DATE, mtd_fim: DATE, ini_email: DATE,
  pago_in: /^\((0,1|1)\)$/,
  plano_mes: /^20[0-9]{2}-(0[1-9]|1[0-2])$/,
  meta_preset: /^(today|yesterday|this_month)$/,
  email_id_1: /^[0-9]{1,12}$/, email_id_2: /^[0-9]{1,12}$/, email_id_3: /^[0-9]{1,12}$/, email_id_4: /^[0-9]{1,12}$/, email_id_5: /^[0-9]{1,12}$/,
};
/* Hoje (ou sem data de fim): 5 min, o mesmo intervalo da atualização automática da tela.
   Período já fechado (fim antes de hoje no horário de Brasília, como Ontem e o mês até ontem): 1 hora. */
const fechado = (p) => !!p.fim && p.fim < new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const TTL = (p) => (fechado(p) ? 60 * 60e3 : 5 * 60e3);
const CACHE = new Map();

module.exports = async (req, res) => {
  const q = req.query || {};
  const id = String(q.id || '');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (!logado(req)) { res.statusCode = 401; return res.end(JSON.stringify({ error: 'Faça login para ver os dados' })); }
  if (!SOURCES[id]) { res.statusCode = 404; return res.end(JSON.stringify({ error: 'Fonte desconhecida: ' + id })); }
  const p = {};
  for (const [k, v] of Object.entries(q)) {
    if (k === 'id') continue;
    if (!RULES[k] || !RULES[k].test(String(v))) { res.statusCode = 400; return res.end(JSON.stringify({ error: 'Parâmetro inválido: ' + k })); }
    p[k] = String(v);
  }
  const key = id + '|' + JSON.stringify(p);
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < TTL(p)) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.setHeader('Vercel-CDN-Cache-Control', `max-age=${Math.max(1, Math.round((TTL(p) - (Date.now() - hit.at)) / 1e3))}, stale-while-revalidate=${fechado(p) ? 600 : 60}`);
    return res.end(JSON.stringify({ rows: hit.rows, at: new Date(hit.at).toISOString() }));
  }
  try {
    const rows = await SOURCES[id](p);
    CACHE.set(key, { rows, at: Date.now() });
    /* navegador: 1 min; Vercel: o TTL acima, e depois disso entrega a versão anterior na hora enquanto busca a nova
       (só respostas certas entram no cache: erro não passa por aqui) */
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.setHeader('Vercel-CDN-Cache-Control', `max-age=${TTL(p) / 1e3}, stale-while-revalidate=${fechado(p) ? 600 : 60}`);
    res.end(JSON.stringify({ rows, at: new Date().toISOString() }));
  } catch (e) {
    console.error('[' + id + ']', e);
    res.statusCode = 502;
    res.end(JSON.stringify({ error: String((e && e.message) || e).slice(0, 400) }));
  }
};
