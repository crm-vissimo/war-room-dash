/* Fontes do Magento (pedidos, último clique, kits, produtos) lidas direto do Redshift.
   Cada função devolve as linhas no MESMO formato que os loaders do dash entregavam,
   para que os cálculos de data.js rodem sem mudança.

   Conceito de receita (igual ao dash no Claude):
   - pago_in = "(1)"   → Ontem e Mês: pedidos pagos (is_paid = 1), receita = price_to_pay + item_shipping_amount.
   - pago_in = "(0,1)" → Hoje: boleto condition — pedidos solid, sem SAC, televendas (TV*), ItaúShop (BRI*)
     e Vivino; receita, frete e CM2 de boleto a 65% e PIX a 75%. */
const { query, T, T_RAW } = require('./db');

const N = (x) => (x == null || x === '' ? 0 : +x);
const NN = (x) => (x == null || x === '' ? null : +x);
const strip = (id) => { const m = /^(.+[0-9])R[0-9]+$/.exec(id || ''); return m ? m[1] : id; };
const nome = (s) => (s ? String(s).replace(/[*\t]+/g, ' ').replace(/\s+/g, ' ').trim() : null);

const RANGE = (col) => `${col} >= $1::date AND ${col} < DATEADD(day, 1, $2::date)`;
function cond(pagoIn) {
  const bc = pagoIn === '(0,1)';
  return {
    bc,
    where: `f.is_solid = 1 AND ${bc ? 'f.is_paid IN (0, 1)' : 'f.is_paid = 1'}` + (bc
      ? ` AND COALESCE(f.payment_method, '') <> 'sac' AND UPPER(COALESCE(f.voucher_code, '')) NOT LIKE 'TV%' AND f.order_increment_id NOT LIKE 'BRI%' AND LOWER(COALESCE(f.marketplace_provider, '')) <> 'vivino'`
      : ''),
    ft: bc ? `(CASE WHEN f.payment_method ILIKE '%boleto%' THEN 0.65 WHEN f.payment_method ILIKE '%pix%' THEN 0.75 ELSE 1 END)` : '1',
  };
}
const SUMS = (ft) => `SUM(f.price_to_pay * ${ft}) AS rec, SUM(f.item_shipping_amount * ${ft}) AS frete, SUM(f.cm2_realized * ${ft}) AS cm2, SUM(f.qty_ordered) AS qtd, SUM(f.price_to_pay) AS rec_raw, SUM(f.item_shipping_amount) AS frete_raw`;

/* Last click, grupo de produto e cadastro de kits vêm das MESMAS views do dash no Claude.
   Se o usuário do Redshift não tiver permissão numa delas, a consulta roda de novo com o substituto:
   - last click: tabela de origem ev_last_click_full, desduplicada (ela traz o mesmo pedido em várias
     linhas idênticas, só com updated_at diferente; contar direto nela infla pedidos por canal);
   - grupo de produto: tabela de origem, só com a carga mais recente de cada SKU (data_carga);
   - kits: sem nome e estoque (os números saem iguais).
   A view é tentada de novo a cada 10 minutos, para pegar a permissão assim que for liberada. */
const RETRY_MS = 10 * 60e3;
const denied = { lc: 0, grupo: 0, bundle: 0 };
let grupoSemCarga = false;
const LC_COLS = 'order_increment_id, channel, utm_campaign, utm_content, created_at';
const SRC = {
  /* lc(where): uma linha por pedido; `where` só usa colunas do last click (created_at, channel) */
  lc: {
    view: (w) => `(SELECT ${LC_COLS} FROM ${T.lc} WHERE ${w})`,
    raw: (w) => `(SELECT ${LC_COLS} FROM (SELECT ${LC_COLS}, ROW_NUMBER() OVER (PARTITION BY order_increment_id ORDER BY updated_at DESC) AS rn_
      FROM ${T_RAW.lc} WHERE ${w}) lr WHERE rn_ = 1)`,
  },
  /* grupo: uma linha por SKU (sku como texto) com categoria (faixa) e grupo_de_produto */
  grupo: {
    view: () => `(SELECT sku::varchar AS sku, MAX(categoria) AS categoria, MAX(grupo_de_produto) AS grupo_de_produto FROM ${T.grupo} GROUP BY 1)`,
    raw: () => (grupoSemCarga
      ? `(SELECT sku::varchar AS sku, MAX(categoria) AS categoria, MAX(grupo_de_produto) AS grupo_de_produto FROM ${T_RAW.grupo} GROUP BY 1)`
      : `(SELECT sku, categoria, grupo_de_produto FROM (SELECT sku::varchar AS sku, categoria, grupo_de_produto,
          ROW_NUMBER() OVER (PARTITION BY sku::varchar ORDER BY data_carga DESC, categoria DESC) AS rn_ FROM ${T_RAW.grupo}) gr WHERE rn_ = 1)`),
  },
  bundle: {
    view: () => T.bundle,
    raw: () => '(SELECT NULL::varchar AS sku, NULL::varchar AS name, NULL::numeric AS number_bottles, NULL::numeric AS min_stock_available, NULL::integer AS available_for_sale, NULL::numeric AS special_price)',
  },
};
/* a mensagem de "permission denied" cita a tabela ou o schema; o schema só conta se nenhuma outra tabela da consulta usa o mesmo */
const citado = (msg, t) => { const [sch, tab] = t.split('.'); return msg.indexOf(tab) >= 0 || (sch !== T.fact.split('.')[0] && new RegExp('schema "?' + sch + '\\b').test(msg)); };
async function run(build, params) {
  for (let i = 0; i < 4; i++) {
    const now = Date.now();
    const use = {}; Object.keys(denied).forEach((k) => { use[k] = now - denied[k] > RETRY_MS ? 'view' : 'raw'; });
    const src = { lc: SRC.lc[use.lc], grupo: SRC.grupo[use.grupo](), bundle: SRC.bundle[use.bundle]() };
    try { return await query(build(src), params); } catch (e) {
      const msg = String((e && e.message) || e);
      if (use.grupo === 'raw' && !grupoSemCarga && /data_carga/.test(msg) && /does not exist|não existe/i.test(msg)) {
        grupoSemCarga = true; console.warn('[grupo] ' + T_RAW.grupo + ' sem data_carga: usando MAX por SKU'); continue;
      }
      const k = /permission denied/i.test(msg) && Object.keys(denied).find((x) => use[x] === 'view' && citado(msg, T[x]));
      if (!k) throw e;
      denied[k] = Date.now();
      console.warn('[' + k + '] sem permissão em ' + T[k] + ': usando ' + (k === 'bundle' ? 'consulta sem nome e estoque dos kits' : T_RAW[k]));
    }
  }
  throw new Error('Sem permissão nas tabelas do Redshift');
}

async function vendas({ ini, fim, pago_in }) {
  const c = cond(pago_in);
  const rows = await query(`SELECT f.is_bottle, ${SUMS(c.ft)} FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} GROUP BY 1`, [ini, fim]);
  return rows.map((r) => ({ ini, fim, is_bottle: N(r.is_bottle), rec: N(r.rec), frete: N(r.frete), cm2: N(r.cm2), qtd: N(r.qtd), rec_raw: N(r.rec_raw), frete_raw: N(r.frete_raw) }));
}
const vendas_yoy = ({ ini_yoy, fim_yoy }) => vendas({ ini: ini_yoy, fim: fim_yoy, pago_in: '(1)' });

/* Pedidos por canal de último clique, na mesma base da receita (como a ferramenta de last click):
   pedidos do fact pela data do pedido (Ontem e Mês: pagos; Hoje: boleto condition), com o canal do
   último clique do pedido, qualquer que seja a data do clique nos 30 dias anteriores. Cada pedido conta 1,
   inclusive boleto e PIX em Hoje, como o COUNT(DISTINCT order_increment_id) do Looker.
   Pedido sem last click entra como "Sem canal" (vai para Orgânico/Outros). */
const OID = (col) => `CASE WHEN ${col} ~ '[0-9]R[0-9]+$' THEN REGEXP_REPLACE(${col}, 'R[0-9]+$', '') ELSE ${col} END`;
const LC_JANELA = `created_at >= DATEADD(day, -30, $1::date) AND created_at < DATEADD(day, 2, $2::date)`;
const pedidosLc = (s, c, extraSelect, extraWhere) => `WITH o AS (
      SELECT ${OID('f.order_increment_id')} AS oid, 1 AS peso
      FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} GROUP BY 1),
    l AS (SELECT order_increment_id, MAX(channel) AS channel, MAX(utm_campaign) AS utm_campaign FROM ${s.lc(LC_JANELA)} lx GROUP BY 1)
    SELECT COALESCE(l.channel, 'Sem canal') AS channel${extraSelect}, SUM(o.peso) AS n
    FROM o LEFT JOIN l ON l.order_increment_id = o.oid${extraWhere}
    GROUP BY 1${extraSelect ? ', 2' : ''} ORDER BY ${extraSelect ? 3 : 2} DESC`;
async function pedidos_canal({ ini, fim, pago_in }) {
  const c = cond(pago_in || '(1)');
  const rows = await run((s) => pedidosLc(s, c, '', ''), [ini, fim]);
  return rows.map((r) => ({ channel: r.channel, n: N(r.n) }));
}
/* o ano anterior compara com vendas_yoy, que é sempre de pedidos pagos */
const pedidos_canal_yoy = ({ ini_yoy, fim_yoy }) => pedidos_canal({ ini: ini_yoy, fim: fim_yoy, pago_in: '(1)' });

async function google_lc({ ini, fim, pago_in }) {
  const c = cond(pago_in || '(1)');
  const rows = await run((s) => pedidosLc(s, c, ', l.utm_campaign', ` WHERE l.channel IN ('Shopping', 'SEM_Branded', 'SEM_NonBranded', 'DemandGen', 'Bing')`) + ' LIMIT 1000', [ini, fim]);
  return rows.map((r) => ({ ini, fim, channel: r.channel, utm_campaign: r.utm_campaign, n: N(r.n) }));
}

async function kits({ ini, fim, pago_in }) {
  const c = cond(pago_in);
  const rows = await run((s) => `WITH k AS (
      SELECT f.fk_bundle_product AS kit, SUM(f.price_to_pay * ${c.ft}) AS rec, SUM(f.item_shipping_amount * ${c.ft}) AS frete, SUM(f.cm2_realized * ${c.ft}) AS cm2, SUM(f.qty_ordered) AS garrafas, SUM(f.price_to_pay) AS rec_raw
      FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} AND f.is_bottle = 1 GROUP BY 1 ORDER BY 2 DESC LIMIT 41)
    SELECT k.*, b.name, b.number_bottles, b.min_stock_available, b.available_for_sale, b.special_price
    FROM k LEFT JOIN ${s.bundle} b ON b.sku::varchar = k.kit::varchar ORDER BY k.rec DESC`, [ini, fim]);
  return rows.map((r) => ({ ini, fim, kit: r.kit, kit_nome: nome(r.name), kit_garrafas: NN(r.number_bottles), estoque_kits: NN(r.min_stock_available), disponivel: NN(r.available_for_sale), preco: NN(r.special_price), rec: N(r.rec), frete: N(r.frete), cm2: N(r.cm2), garrafas: N(r.garrafas), rec_raw: N(r.rec_raw) }));
}

async function fact_dia({ ini, fim, pago_in }) {
  if (ini !== fim) return []; /* o detalhe por pedido só é usado em Hoje e Ontem */
  const c = cond(pago_in);
  const rows = await run((s) => `WITH o AS (
      SELECT f.order_increment_id, f.fk_bundle_product, f.is_bottle, f.is_first_order, MAX(f.payment_method) AS payment_method, MIN(EXTRACT(hour FROM f.created_at_datetime)) AS hora, ${SUMS(c.ft)}
      FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} GROUP BY 1, 2, 3, 4)
    SELECT o.*, b.name, b.number_bottles, b.min_stock_available, b.available_for_sale
    FROM o LEFT JOIN ${s.bundle} b ON b.sku::varchar = o.fk_bundle_product::varchar`, [ini, fim]);
  return rows.map((r) => ({ pedido: strip(r.order_increment_id), kit: r.fk_bundle_product, kit_nome: nome(r.name), kit_garrafas: NN(r.number_bottles), estoque_kits: NN(r.min_stock_available), disponivel: NN(r.available_for_sale), is_bottle: N(r.is_bottle), is_first_order: N(r.is_first_order), rec: N(r.rec), frete: N(r.frete), cm2: N(r.cm2), qtd: N(r.qtd), rec_raw: N(r.rec_raw), payment_method: r.payment_method || null, hora: NN(r.hora) }));
}

async function lc_dia({ ini, fim }) {
  if (ini !== fim) return [];
  const rows = await run((s) => `WITH o AS (SELECT DISTINCT ${OID('order_increment_id')} AS oid FROM ${T.fact} WHERE ${RANGE('created_at_datetime')})
    SELECT l.order_increment_id, MAX(l.channel) AS channel, MAX(l.utm_campaign) AS utm_campaign, MAX(l.utm_content) AS utm_content
    FROM ${s.lc(LC_JANELA)} l JOIN o ON o.oid = l.order_increment_id GROUP BY 1`, [ini, fim]);
  return rows.map((r) => ({ pedido: r.order_increment_id, canal: r.channel, campanha: r.utm_campaign, anuncio: r.utm_content }));
}

/* Hoje e o mesmo dia da semana nas 6 semanas anteriores, somado por dia × bloco de 15 minutos × meio de pagamento,
   com o horário do pedido mais recente da linha (ult), para o atingimento de Hoje ir até esse minuto. As marcas de exclusão (TV*, BRI*, Vivino) seguem na linha para o cálculo de hora a hora aplicar. */
async function hora_a_hora({ hoje }) {
  const dias = [0, 1, 2, 3, 4, 5, 6].map((w) => { const d = new Date(hoje + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 7 * w); return d.toISOString().slice(0, 10); });
  const rows = await query(`SELECT TO_CHAR(f.created_at_datetime, 'YYYY-MM-DD') AS data, EXTRACT(hour FROM f.created_at_datetime) AS h, FLOOR(EXTRACT(minute FROM f.created_at_datetime) / 15) * 15 AS m, f.payment_method,
      CASE WHEN UPPER(COALESCE(f.voucher_code, '')) LIKE 'TV%' THEN 1 ELSE 0 END AS tv,
      CASE WHEN f.order_increment_id LIKE 'BRI%' THEN 1 ELSE 0 END AS bri,
      CASE WHEN LOWER(COALESCE(f.marketplace_provider, '')) = 'vivino' THEN 1 ELSE 0 END AS viv,
      SUM(f.price_to_pay) AS rec, SUM(f.item_shipping_amount) AS frete, TO_CHAR(MAX(f.created_at_datetime), 'HH24:MI') AS ult
    FROM ${T.fact} f
    WHERE f.created_at_datetime >= $1::date AND f.created_at_datetime < DATEADD(day, 1, $2::date) AND f.is_solid = 1
      AND TO_CHAR(f.created_at_datetime, 'YYYY-MM-DD') IN (${dias.map((_, i) => '$' + (i + 3)).join(', ')})
    GROUP BY 1, 2, 3, 4, 5, 6, 7`, [dias[6], dias[0], ...dias]);
  return rows.map((r) => {
    const sem = dias.indexOf(r.data);
    return { data: r.data, semanas_atras: sem, pedido: +r.bri ? 'BRI' : 'X', ts: r.data + 'T' + String(N(r.h)).padStart(2, '0') + ':' + String(N(r.m)).padStart(2, '0') + ':00', payment_method: r.payment_method || null, voucher_code: +r.tv ? 'TV' : null, marketplace_provider: +r.viv ? 'vivino' : null, rec: N(r.rec), frete: N(r.frete), ult: r.ult ? r.data + 'T' + r.ult + ':00' : null };
  });
}

async function faixa_vendas({ ini, fim, pago_in }) {
  const c = cond(pago_in);
  const rows = await run((src) => `WITH s AS (
      SELECT f.sku, ${SUMS(c.ft)} FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} GROUP BY 1)
    SELECT s.*, g.categoria, g.grupo_de_produto, p.name, p.sku_root
    FROM s
    LEFT JOIN ${src.grupo} g ON g.sku = s.sku::varchar
    LEFT JOIN (SELECT sku::varchar AS sku, MAX(name) AS name, MAX(sku_root) AS sku_root FROM ${T.produto} GROUP BY 1) p ON p.sku = s.sku::varchar`, [ini, fim]);
  return rows.map((r) => ({ ini, fim, sku: r.sku, nome: r.name || null, sku_root: r.sku_root || null, categoria: r.categoria || null, grupo: r.grupo_de_produto || null, rec: N(r.rec), frete: N(r.frete), cm2: N(r.cm2), qtd: N(r.qtd), rec_raw: N(r.rec_raw) }));
}

/* Pedido × SKU × kit com o canal de último clique: base do CM2 por canal, das faixas e dos top kits por grupo de canal. */
async function canal_sku({ ini, fim, pago_in }) {
  const c = cond(pago_in);
  const rows = await run((s) => `WITH f AS (
      SELECT CASE WHEN f.order_increment_id ~ '[0-9]R[0-9]+$' THEN REGEXP_REPLACE(f.order_increment_id, 'R[0-9]+$', '') ELSE f.order_increment_id END AS oid,
             f.sku, f.fk_bundle_product AS kit, f.is_bottle,
             SUM(f.price_to_pay * ${c.ft}) AS rec, SUM(f.item_shipping_amount * ${c.ft}) AS frete, SUM(f.cm2_realized * ${c.ft}) AS cm2, SUM(f.qty_ordered) AS qtd
      FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} GROUP BY 1, 2, 3, 4),
    l AS (SELECT order_increment_id, MAX(channel) AS channel FROM ${s.lc(LC_JANELA)} lx GROUP BY 1),
    a AS (SELECT COALESCE(l.channel, 'Sem canal') AS canal, f.sku, f.kit, f.is_bottle, SUM(f.rec) AS rec, SUM(f.frete) AS frete, SUM(f.cm2) AS cm2, SUM(f.qtd) AS qtd
          FROM f LEFT JOIN l ON l.order_increment_id = f.oid GROUP BY 1, 2, 3, 4)
    SELECT a.*, g.categoria, b.name AS kit_nome, b.number_bottles
    FROM a
    LEFT JOIN ${s.grupo} g ON g.sku = a.sku::varchar
    LEFT JOIN (SELECT sku::varchar AS sku, MAX(name) AS name, MAX(number_bottles) AS number_bottles FROM ${s.bundle} bb GROUP BY 1) b ON b.sku = a.kit::varchar`, [ini, fim]);
  return rows.map((r) => ({ canal: r.canal, sku: r.sku, categoria: r.categoria || null, kit: r.kit || null, kit_nome: nome(r.kit_nome), kit_garrafas: NN(r.number_bottles), is_bottle: N(r.is_bottle), rec: N(r.rec), frete: N(r.frete), cm2: N(r.cm2), qtd: N(r.qtd) }));
}

/* Kits vendidos em pedidos com último clique no Google, por grupo de campanha: shopping = utm_campaign com Pmax ou
   Shopping no nome (ou canal Shopping sem utm_campaign); outras = as demais campanhas dos canais do Google. */
async function kits_google({ ini, fim, pago_in }) {
  const c = cond(pago_in);
  const rows = await run((s) => `WITH f AS (
      SELECT ${OID('f.order_increment_id')} AS oid, f.fk_bundle_product AS kit,
             SUM(f.qty_ordered) AS garrafas, SUM(f.price_to_pay * ${c.ft}) AS rec, SUM(f.item_shipping_amount * ${c.ft}) AS frete, SUM(f.cm2_realized * ${c.ft}) AS cm2, SUM(f.price_to_pay) AS rec_raw
      FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} AND f.is_bottle = 1 AND f.fk_bundle_product IS NOT NULL GROUP BY 1, 2),
    l AS (SELECT order_increment_id, MAX(channel) AS channel, MAX(utm_campaign) AS utm_campaign FROM ${s.lc(LC_JANELA)} lx GROUP BY 1),
    a AS (SELECT CASE WHEN l.utm_campaign ILIKE '%pmax%' OR l.utm_campaign ILIKE '%shopping%' OR (COALESCE(l.utm_campaign, '') = '' AND l.channel = 'Shopping') THEN 'shopping' ELSE 'outras' END AS grupo,
                 f.kit, SUM(f.garrafas) AS garrafas, SUM(f.rec) AS rec, SUM(f.frete) AS frete, SUM(f.cm2) AS cm2, SUM(f.rec_raw) AS rec_raw
          FROM f JOIN l ON l.order_increment_id = f.oid
          WHERE l.channel IN ('Shopping', 'SEM_Branded', 'SEM_NonBranded', 'DemandGen') GROUP BY 1, 2)
    SELECT a.*, b.name AS kit_nome, b.number_bottles
    FROM a LEFT JOIN (SELECT sku::varchar AS sku, MAX(name) AS name, MAX(number_bottles) AS number_bottles FROM ${s.bundle} bb GROUP BY 1) b ON b.sku = a.kit::varchar`, [ini, fim]);
  return rows.map((r) => ({ grupo: r.grupo, kit: r.kit, kit_nome: nome(r.kit_nome), kit_garrafas: NN(r.number_bottles), garrafas: N(r.garrafas), rec: N(r.rec), frete: N(r.frete), cm2: N(r.cm2), rec_raw: N(r.rec_raw) }));
}

/* Pedidos com último clique em Facebook, Email e WhatsApp já somados, para os blocos de Meta e CRM no mês (em Hoje e
   Ontem eles saem dos pedidos um a um, fact_dia × lc_dia): por canal × campanha (utm_campaign), canal × anúncio
   (utm_content) e canal × anúncio × kit. */
async function lc_agg({ ini, fim, pago_in }) {
  if (ini === fim) return [];
  const c = cond(pago_in);
  const rows = await run((s) => `WITH f AS (
      SELECT ${OID('f.order_increment_id')} AS oid, f.fk_bundle_product AS kit, f.is_bottle, MAX(f.is_first_order) AS novo,
             SUM(f.qty_ordered) AS qtd, SUM(f.price_to_pay * ${c.ft}) AS rec, SUM(f.item_shipping_amount * ${c.ft}) AS frete, SUM(f.cm2_realized * ${c.ft}) AS cm2, SUM(f.price_to_pay) AS rec_raw
      FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} GROUP BY 1, 2, 3),
    l AS (SELECT order_increment_id, MAX(channel) AS canal, MAX(utm_campaign) AS camp, MAX(utm_content) AS ad FROM ${s.lc(LC_JANELA)} lx GROUP BY 1 HAVING MAX(channel) IN ('Facebook', 'Email', 'WhatsApp')),
    j AS (SELECT f.*, l.canal, l.camp, l.ad FROM f JOIN l ON l.order_increment_id = f.oid),
    u AS (
      SELECT 'camp' AS tipo, canal, camp AS chave, NULL::varchar AS kit, COUNT(DISTINCT oid) AS pedidos, COUNT(DISTINCT CASE WHEN novo = 1 THEN oid END) AS novos, SUM(rec) AS rec, SUM(frete) AS frete, NULL::numeric AS qtd, NULL::numeric AS rec_raw, SUM(cm2) AS cm2 FROM j GROUP BY 2, 3
      UNION ALL
      SELECT 'ad', canal, ad, NULL::varchar, COUNT(DISTINCT oid), COUNT(DISTINCT CASE WHEN novo = 1 THEN oid END), SUM(rec), SUM(frete), NULL::numeric, NULL::numeric, SUM(cm2) FROM j GROUP BY 2, 3
      UNION ALL
      SELECT 'kit', canal, ad, kit::varchar, COUNT(DISTINCT oid), NULL::bigint, SUM(rec), SUM(frete), SUM(qtd), SUM(rec_raw), SUM(cm2) FROM j WHERE is_bottle = 1 AND kit IS NOT NULL GROUP BY 2, 3, 4)
    SELECT u.*, b.name AS kit_nome, b.number_bottles, b.min_stock_available
    FROM u LEFT JOIN (SELECT sku::varchar AS sku, MAX(name) AS name, MAX(number_bottles) AS number_bottles, MAX(min_stock_available) AS min_stock_available FROM ${s.bundle} bb GROUP BY 1) b ON u.tipo = 'kit' AND b.sku = u.kit`, [ini, fim]);
  return rows.map((r) => ({ tipo: r.tipo, canal: r.canal, chave: r.chave || null, kit: r.kit || null, kit_nome: nome(r.kit_nome), kit_garrafas: NN(r.number_bottles), estoque_kits: NN(r.min_stock_available), pedidos: N(r.pedidos), novos: N(r.novos), rec: N(r.rec), frete: N(r.frete), cm2: N(r.cm2), qtd: N(r.qtd), rec_raw: N(r.rec_raw) }));
}

/* CM2 por canal de último clique (produto + frete e CM2 dos pedidos do período), para o CM2 % de Facebook, Email e
   WhatsApp nos resumos de Growth e CRM; no mês até ontem e no ano anterior, pedidos pagos. */
async function cm2_canal({ ini, fim, pago_in }) {
  const c = cond(pago_in || '(1)');
  const rows = await run((s) => `WITH f AS (
      SELECT ${OID('f.order_increment_id')} AS oid, SUM(f.price_to_pay * ${c.ft}) AS rec, SUM(f.item_shipping_amount * ${c.ft}) AS frete, SUM(f.cm2_realized * ${c.ft}) AS cm2
      FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} GROUP BY 1),
    l AS (SELECT order_increment_id, MAX(channel) AS channel FROM ${s.lc(LC_JANELA)} lx GROUP BY 1)
    SELECT COALESCE(l.channel, 'Sem canal') AS canal, SUM(f.rec) AS rec, SUM(f.frete) AS frete, SUM(f.cm2) AS cm2
    FROM f LEFT JOIN l ON l.order_increment_id = f.oid GROUP BY 1`, [ini, fim]);
  return rows.map((r) => ({ ini, fim, canal: r.canal, rec: N(r.rec), frete: N(r.frete), cm2: N(r.cm2) }));
}
const cm2_canal_mes = ({ mtd_ini, mtd_fim }) => cm2_canal({ ini: mtd_ini, fim: mtd_fim, pago_in: '(1)' });
const cm2_canal_yoy = ({ ini_yoy, fim_yoy }) => cm2_canal({ ini: ini_yoy, fim: fim_yoy, pago_in: '(1)' });

/* Estoque vendável de cada SKU no Magento, igual ao "Total Evino Salable Stock" do Looker (look 9561, view
   ev_stock_magento): estoque da fonte 'ses' (Evino) em inventory_source_item menos as reservas do stock_id 2 em
   inventory_reservation (no Magento a reserva vem com quantidade negativa, então estoque + reservas). Liga com os singles
   da dim product pelo sku. Tabelas trocáveis por T_INVENTORY_SOURCE_ITEM e T_INVENTORY_RESERVATION. */
const T_ISI = process.env.T_INVENTORY_SOURCE_ITEM || 'dora_red_aggregations.inventory_source_item';
const T_IR = process.env.T_INVENTORY_RESERVATION || 'dora_red_aggregations.inventory_reservation';
[T_ISI, T_IR].forEach((t) => { if (!/^[A-Za-z0-9_]+\.[A-Za-z0-9_]+$/.test(t)) throw new Error('Nome de tabela inválido: ' + t); });
async function estoque_sku() {
  const rows = await query(`WITH isi AS (SELECT TRIM(sku) AS sku, SUM(CASE WHEN source_code = 'ses' THEN quantity END) AS est FROM ${T_ISI} GROUP BY 1),
      ir AS (SELECT TRIM(sku) AS sku, SUM(quantity) AS res FROM ${T_IR} WHERE stock_id = 2 GROUP BY 1)
    SELECT isi.sku, COALESCE(isi.est, 0) + COALESCE(ir.res, 0) AS estoque
    FROM isi LEFT JOIN ir ON ir.sku = isi.sku
    WHERE COALESCE(isi.est, 0) + COALESCE(ir.res, 0) <> 0`);
  /* só sku e estoque; SKU sem linha aqui = estoque zero */
  return rows.map((r) => ({ sku: String(r.sku).trim().replace(/^0+/, ''), estoque: N(r.estoque) }));
}

/* Cupons e regras de desconto do período, com o mesmo recorte da receita (Hoje: boleto condition; demais: pagos), por regra
   do Magento (coupon_rule_name; NULL = sem cupom): receita e frete com o fator, desconto (discount_amount, sem fator, como o
   PMV), CM2, pedidos, quantos códigos distintos e o código mais usado. */
async function cupons({ ini, fim, pago_in }) {
  const c = cond(pago_in);
  const rows = await query(`WITH b AS (
      SELECT f.coupon_rule_name AS regra, UPPER(TRIM(f.voucher_code)) AS codigo, f.order_increment_id AS pedido,
             f.price_to_pay * ${c.ft} AS rec, f.item_shipping_amount * ${c.ft} AS frete, COALESCE(f.discount_amount, 0) AS desconto, f.cm2_realized * ${c.ft} AS cm2
      FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where}),
    cod AS (SELECT regra, codigo, COUNT(DISTINCT pedido) AS n, ROW_NUMBER() OVER (PARTITION BY regra ORDER BY COUNT(DISTINCT pedido) DESC) AS rn FROM b WHERE codigo IS NOT NULL AND codigo <> '' GROUP BY 1, 2)
    SELECT b.regra, SUM(b.rec) AS rec, SUM(b.frete) AS frete, SUM(b.desconto) AS desconto, SUM(b.cm2) AS cm2, COUNT(DISTINCT b.pedido) AS pedidos,
           COUNT(DISTINCT b.codigo) AS codigos, MAX(cod.codigo) AS codigo_top
    FROM b LEFT JOIN cod ON cod.regra = b.regra AND cod.rn = 1
    GROUP BY 1`, [ini, fim]);
  return rows.map((r) => ({ ini, fim, regra: r.regra || null, rec: N(r.rec), frete: N(r.frete), desconto: N(r.desconto), cm2: N(r.cm2), pedidos: N(r.pedidos), codigos: N(r.codigos), codigo_top: r.codigo_top || null }));
}

/* Funil do site e do app pela Tannat (vissimo_bi.vw_tannat_sessao_dia_v2, Evino, sem bots), por plataforma: sessões, sessões
   que viram produto (PDP), que adicionaram ao carrinho, com pedido, e bounce. A marca 'EVINO' em maiúsculas é sessão
   fantasma do app e fica fora (só 'Evino'). A etapa de checkout da Tannat não é confiável por sessão e não entra. */
/* receita do Magento por plataforma do pedido (android, ios, web, web-mobile), mesmo recorte da receita */
async function receita_plataforma({ ini, fim, pago_in }) {
  const c = cond(pago_in);
  const rows = await query(`SELECT LOWER(f.platform) AS plataforma, SUM(f.price_to_pay * ${c.ft}) AS rec, SUM(f.item_shipping_amount * ${c.ft}) AS frete,
      SUM(f.cm2_realized * ${c.ft}) AS cm2, COUNT(DISTINCT f.order_increment_id) AS pedidos
    FROM ${T.fact} f WHERE ${RANGE('f.created_at_datetime')} AND ${c.where} GROUP BY 1`, [ini, fim]);
  return rows.map((r) => ({ ini, fim, plataforma: r.plataforma || 'outros', rec: N(r.rec), frete: N(r.frete), cm2: N(r.cm2), pedidos: N(r.pedidos) }));
}
const T_TANNAT = process.env.T_TANNAT_SESSAO_DIA || 'vissimo_bi.vw_tannat_sessao_dia_v2';
if (!/^[A-Za-z0-9_]+\.[A-Za-z0-9_]+$/.test(T_TANNAT)) throw new Error('Nome de tabela inválido: ' + T_TANNAT);
/* A view da Tannat fica no schema vissimo_bi. Se o usuário do dash não tiver acesso a esse schema, mas tiver às tabelas
   de origem (ex.: tannat.fact_tannat_session), o dash lê a definição da view no catálogo do Redshift (pg_views) e roda
   essa mesma consulta como subconsulta, com o acesso que ele tem às tabelas de origem. A definição fica guardada na
   memória da função e é lida de novo a cada 30 minutos. */
const T_TANNAT_BASE = process.env.T_TANNAT_BASE || 'tannat.fact_tannat_session';
[T_TANNAT, T_TANNAT_BASE].forEach((t) => { if (!/^[A-Za-z0-9_]+\.[A-Za-z0-9_]+$/.test(t)) throw new Error('Nome de tabela inválido: ' + t); });
let tannatDef = null, tannatDefAt = 0, tannatSemView = 0;
async function definicaoView(t) {
  const [sch, vw] = t.split('.');
  const r = await query(`SELECT definition FROM pg_views WHERE schemaname = $1 AND viewname = $2`, [sch, vw]);
  let d = r.length ? String(r[0].definition || '') : '';
  /* em view sem schema binding a definição vem com o CREATE VIEW e o WITH NO SCHEMA BINDING */
  d = d.replace(/^\s*create\s+(or\s+replace\s+)?view\s+[^\s(]+(\s*\([^)]*\))?\s+as\s+/i, '').replace(/\s*with\s+no\s+schema\s+binding\s*;?\s*$/i, '').replace(/;\s*$/, '').trim();
  return /^(select|with)\b/i.test(d) ? d : null;
}
async function colunasBase() {
  const [sch, tb] = T_TANNAT_BASE.split('.');
  return query(`SELECT column_name, data_type FROM svv_columns WHERE table_schema = $1 AND table_name = $2 ORDER BY ordinal_position`, [sch, tb]).catch(() => []);
}
async function funilPeriodo(ini, fim) {
  const sql = (from) => `SELECT plataforma, loja, SUM(sessoes) AS sessoes, SUM(sessoes_com_pdp) AS pdp, SUM(sessoes_com_carrinho) AS carrinho,
      SUM(sessoes_com_pedido) AS pedido, SUM(sessoes_bounce) AS bounce
    FROM ${from} tv
    WHERE data_sessao >= $1::date AND data_sessao <= $2::date AND marca = 'Evino' AND is_bot::varchar IN ('false', 'f', '0')
    GROUP BY 1, 2`;
  let rows;
  const semView = Date.now() - tannatSemView < 10 * 60e3;
  try {
    if (semView) throw Object.assign(new Error('permission denied (cache)'), { cache: true });
    rows = await query(sql(T_TANNAT), [ini, fim]);
  } catch (e) {
    if (!/permission denied/i.test(String(e && e.message))) throw e;
    if (!e.cache) tannatSemView = Date.now();
    if (!tannatDef || Date.now() - tannatDefAt > 30 * 60e3) { tannatDef = await definicaoView(T_TANNAT).catch(() => null); tannatDefAt = Date.now(); }
    if (!tannatDef) throw new Error('Sem acesso à view ' + T_TANNAT + ' e sem a definição dela no pg_views');
    try { rows = await query(sql('(' + tannatDef + ')'), [ini, fim]); }
    catch (e2) {
      const cols = await colunasBase();
      throw new Error('Sem acesso à view ' + T_TANNAT + '; a definição dela falhou: ' + String(e2.message).slice(0, 160) + (cols.length ? ' | colunas de ' + T_TANNAT_BASE + ': ' + cols.map((c) => c.column_name).join(', ') : ''));
    }
  }
  return rows.map((r) => ({ ini, fim, plataforma: r.plataforma || 'outros', loja: r.loja || null, sessoes: N(r.sessoes), pdp: N(r.pdp), carrinho: N(r.carrinho), pedido: N(r.pedido), bounce: N(r.bounce) }));
}
/* Diagnóstico (não entra no dash): /api/data?id=tannat_diag mostra se a view responde, a definição dela e as colunas da tabela de origem */
async function tannat_diag() {
  const out = [];
  try { await query(`SELECT 1 FROM ${T_TANNAT} LIMIT 1`); out.push({ item: 'view', valor: 'ok' }); } catch (e) { out.push({ item: 'view', valor: String(e.message) }); }
  try { await query(`SELECT 1 FROM ${T_TANNAT_BASE} LIMIT 1`); out.push({ item: 'base', valor: 'ok' }); } catch (e) { out.push({ item: 'base', valor: String(e.message) }); }
  try { const d = await definicaoView(T_TANNAT); out.push({ item: 'definicao', valor: d || '(sem definição legível)' }); } catch (e) { out.push({ item: 'definicao', valor: String(e.message) }); }
  (await colunasBase()).forEach((c) => out.push({ item: 'coluna', valor: c.column_name + ' ' + c.data_type }));
  return out;
}
const tannat_funil = ({ ini, fim }) => funilPeriodo(ini, fim);
const tannat_funil_mes = ({ mtd_ini, mtd_fim }) => funilPeriodo(mtd_ini, mtd_fim);

module.exports = { vendas, vendas_yoy, pedidos_canal, pedidos_canal_yoy, google_lc, kits, fact_dia, lc_dia, hora_a_hora, faixa_vendas, canal_sku, kits_google, lc_agg, estoque_sku, cupons, receita_plataforma, cm2_canal, cm2_canal_mes, cm2_canal_yoy, tannat_diag, tannat_funil, tannat_funil_mes };
