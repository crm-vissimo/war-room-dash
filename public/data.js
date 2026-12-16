/* =====================================================================
   LOADERS — só transformam a resposta de cada conector em linhas
   ===================================================================== */

/* Dados Víssimo: a resposta é texto (avisos + JSON). */
dash.loader('vendas', {
  description: 'Texto do query_dataset em linhas somadas por garrafa/não garrafa; cada linha leva o período consultado (ini/fim). Em Hoje (is_paid em 0,1 = boleto condition): pedidos solid sem SAC, televendas TV*, ItaúShop BRI* e Vivino, com receita, frete e CM2 de boleto a 65% e PIX a 75%; rec_raw guarda a receita sem o fator, para o PMV.',
  fn: ({ answer, args }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    const ini = args.filters.find((f) => f.op === 'gte').value, fim = args.filters.find((f) => f.op === 'lte').value;
    const BC = (args.filters || []).some((f) => f.column === 'is_paid' && f.value === '(0,1)'); const FT = (pm) => (!BC ? 1 : /boleto/i.test(pm || '') ? 0.65 : /pix/i.test(pm || '') ? 0.75 : 1); const EXC = (r) => BC && (String(r.payment_method || '') === 'sac' || /^TV/i.test(String(r.voucher_code || '')) || /^BRI/.test(String(r.order_increment_id || '')) || String(r.marketplace_provider || '') === 'vivino');
    const A = {}; P(answer).filter((r) => !EXC(r)).forEach((r) => { const f = FT(r.payment_method), k = String(r.is_bottle); const o = A[k] || (A[k] = { ini, fim, is_bottle: r.is_bottle, rec: 0, frete: 0, cm2: 0, qtd: 0, rec_raw: 0 }); o.rec += (+r.rec || 0) * f; o.frete += (+r.frete || 0) * f; o.cm2 += (+r.cm2 || 0) * f; o.qtd += +r.qtd || 0; o.rec_raw += +r.rec || 0; });
    return { columns: ['ini', 'fim', 'is_bottle', 'rec', 'frete', 'cm2', 'qtd', 'rec_raw'], boleto_condition: BC, rows: Object.values(A) };
  },
});
dash.loader('vendas_yoy', {
  description: 'Texto do query_dataset em linhas; cada linha leva o período consultado (ini/fim).',
  fn: ({ answer, args }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    const ini = args.filters.find((f) => f.op === 'gte').value, fim = args.filters.find((f) => f.op === 'lte').value;
    return { columns: ['ini', 'fim', 'is_bottle', 'rec', 'frete', 'cm2', 'qtd'], rows: P(answer).map((r) => ({ ini, fim, is_bottle: r.is_bottle, rec: +r.rec || 0, frete: +r.frete || 0, cm2: +r.cm2 || 0, qtd: +r.qtd || 0 })) };
  },
});
['pedidos_canal', 'pedidos_canal_yoy'].forEach((id) => dash.loader(id, {
  description: 'Texto do query_dataset em linhas (pedidos por canal de último clique).',
  fn: ({ answer }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    return { columns: ['channel', 'n'], rows: P(answer).map((r) => ({ channel: r.channel, n: +r.n || 0 })) };
  },
}));
dash.loader('google_lc', {
  description: 'Texto do query_dataset em linhas (pedidos do Google por campanha); cada linha leva o período consultado.',
  fn: ({ answer, args }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    const ini = args.filters.find((f) => f.op === 'gte').value, fim = args.filters.find((f) => f.op === 'lte').value;
    return { columns: ['ini', 'fim', 'channel', 'utm_campaign', 'n'], rows: P(answer).map((r) => ({ ini, fim, channel: r.channel, utm_campaign: r.utm_campaign, n: +r.n || 0 })) };
  },
});

/* Kits: ranking por receita + ficha do kit (nome, garrafas, estoque) na dimensão de bundles. */
['kits'].forEach((id) => dash.loader(id, {
  description: 'Ranking de kits do query_dataset (kit × meio de pagamento somado por kit, os 41 de maior receita; em Hoje boleto condition: sem SAC/TV*/Vivino, boleto a 65% e PIX a 75%), com nome, garrafas por kit e estoque disponível de vw_ev_dim_product_bundle (segunda chamada).',
  fn: async ({ answer, args, call }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    const ini = args.filters.find((f) => f.op === 'gte').value, fim = args.filters.find((f) => f.op === 'lte').value;
    let rk;
    try { rk = P(answer); } catch (e) {
      if (!/INCOMPLETO|TRUNCADO/.test(String(e.message))) throw e;
      await new Promise((ok) => setTimeout(ok, 2500));
      rk = P(await call('query_dataset', args));
    }
    const BC = (args.filters || []).some((f) => f.column === 'is_paid' && f.value === '(0,1)'); const FT = (pm) => (!BC ? 1 : /boleto/i.test(pm || '') ? 0.65 : /pix/i.test(pm || '') ? 0.75 : 1); const EXC = (r) => BC && (String(r.payment_method || '') === 'sac' || /^TV/i.test(String(r.voucher_code || '')) || /^BRI/.test(String(r.order_increment_id || '')) || String(r.marketplace_provider || '') === 'vivino');
    const KA = {}; rk.filter((r) => !EXC(r)).forEach((r) => { const f = FT(r.payment_method); const o = KA[r.fk_bundle_product] || (KA[r.fk_bundle_product] = { fk_bundle_product: r.fk_bundle_product, rec: 0, frete: 0, cm2: 0, garrafas: 0, rec_raw: 0 }); o.rec += (+r.rec || 0) * f; o.frete += (+r.frete || 0) * f; o.cm2 += (+r.cm2 || 0) * f; o.garrafas += +r.garrafas || 0; o.rec_raw += +r.rec || 0; });
    rk = Object.values(KA).sort((a, b) => b.rec - a.rec).slice(0, 41);
    const skus = rk.map((r) => r.fk_bundle_product).filter(Boolean);
    const dim = skus.length ? P(await call('query_dataset', { dataset: 'vw_ev_dim_product_bundle', select: ['sku', 'name', 'number_bottles', 'min_stock_available', 'available_for_sale', 'special_price'], filters: [{ column: 'sku', op: 'in', value: '(' + skus.join(',') + ')' }], limit: 1000 })) : [];
    const D = new Map(dim.map((k) => [k.sku, k]));
    const cols = ['ini', 'fim', 'kit', 'kit_nome', 'kit_garrafas', 'estoque_kits', 'disponivel', 'preco', 'rec', 'frete', 'cm2', 'garrafas', 'rec_raw'];
    return { columns: cols, rows: rk.map((r) => { const k = D.get(r.fk_bundle_product) || {}; return { ini, fim, kit: r.fk_bundle_product, kit_nome: k.name ? String(k.name).replace(/[*\t]+/g, ' ').trim() : null, kit_garrafas: k.number_bottles == null ? null : +k.number_bottles, estoque_kits: k.min_stock_available == null ? null : +k.min_stock_available, disponivel: k.available_for_sale == null ? null : +k.available_for_sale, preco: k.special_price == null ? null : +k.special_price, rec: r.rec, frete: r.frete, cm2: r.cm2, garrafas: r.garrafas, rec_raw: r.rec_raw }; }) };
  },
}));

/* Pedidos do dia, item a item por kit (página a página) + ficha do kit. */
dash.loader('fact_dia', {
  description: 'Pedidos do período agrupados por pedido × kit (pagos; em Hoje boleto condition: solid sem SAC/TV*/BRI*/Vivino, receita, frete e CM2 de boleto a 65% e PIX a 75%), lidos em páginas de 1.000 em paralelo; vazio fora de Hoje/Ontem (janela de mais de um dia), com nome, garrafas por kit e estoque de vw_ev_dim_product_bundle.',
  fn: async ({ answer, args, call }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    const cols0 = ['pedido', 'kit', 'kit_nome', 'kit_garrafas', 'estoque_kits', 'disponivel', 'is_bottle', 'is_first_order', 'rec', 'frete', 'cm2', 'qtd', 'rec_raw', 'payment_method'];
    if (args.filters.find((f) => f.op === 'gte').value !== args.filters.find((f) => f.op === 'lte').value) return { columns: cols0, rows: [] };
    const pages = async (first, a, max) => { const out = first.slice(); let last = first, off = 0; while (last.length === 1000 && off < max) { const offs = [1, 2, 3, 4].map((k) => off + 1000 * k).filter((o) => o <= max); off = offs[offs.length - 1]; const res = await Promise.all(offs.map((o) => call('query_dataset', Object.assign({}, a, { offset: o })).then(P))); for (const pg of res) { out.push(...pg); last = pg; if (pg.length < 1000) break; } } return { out, cut: last.length === 1000 }; };
    const { out, cut } = await pages(P(answer), args, 8000);
    const skus = [...new Set(out.map((r) => r.fk_bundle_product).filter(Boolean))];
    const lotes = []; for (let i = 0; i < skus.length; i += 200) lotes.push(skus.slice(i, i + 200));
    const dim = (await Promise.all(lotes.map((l) => call('query_dataset', { dataset: 'vw_ev_dim_product_bundle', select: ['sku', 'name', 'number_bottles', 'min_stock_available', 'available_for_sale'], filters: [{ column: 'sku', op: 'in', value: '(' + l.join(',') + ')' }], limit: 1000 }).then(P)))).flat();
    const D = new Map(dim.map((k) => [k.sku, k]));
    const strip = (id) => { const m = /^(.+[0-9])R[0-9]+$/.exec(id || ''); return m ? m[1] : id; };
    const BC = (args.filters || []).some((f) => f.column === 'is_paid' && f.value === '(0,1)'); const FT = (pm) => (!BC ? 1 : /boleto/i.test(pm || '') ? 0.65 : /pix/i.test(pm || '') ? 0.75 : 1); const EXC = (r) => BC && (String(r.payment_method || '') === 'sac' || /^TV/i.test(String(r.voucher_code || '')) || /^BRI/.test(String(r.order_increment_id || '')) || String(r.marketplace_provider || '') === 'vivino');
    const cols = ['pedido', 'kit', 'kit_nome', 'kit_garrafas', 'estoque_kits', 'disponivel', 'is_bottle', 'is_first_order', 'rec', 'frete', 'cm2', 'qtd', 'rec_raw', 'payment_method'];
    return { columns: cols, cut, boleto_condition: BC, rows: out.filter((r) => !EXC(r)).map((r) => { const k = D.get(r.fk_bundle_product) || {}; const f = FT(r.payment_method); return { rec_raw: +r.rec || 0, payment_method: r.payment_method || null, pedido: strip(r.order_increment_id), kit: r.fk_bundle_product, kit_nome: k.name ? String(k.name).replace(/[*\t]+/g, ' ').trim() : null, kit_garrafas: k.number_bottles == null ? null : +k.number_bottles, estoque_kits: k.min_stock_available == null ? null : +k.min_stock_available, disponivel: k.available_for_sale == null ? null : +k.available_for_sale, is_bottle: +r.is_bottle, is_first_order: +r.is_first_order || 0, rec: (+r.rec || 0) * f, frete: (+r.frete || 0) * f, cm2: (+r.cm2 || 0) * f, qtd: +r.qtd || 0 }; }) };
  },
});
dash.loader('lc_dia', {
  description: 'Último clique de cada pedido do período, em páginas de 1.000 em paralelo; vazio fora de Hoje/Ontem (janela de mais de um dia).',
  fn: async ({ answer, args, call }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    if (args.filters.find((f) => f.op === 'gte').value !== args.filters.find((f) => f.op === 'lte').value) return { columns: ['pedido', 'canal', 'campanha', 'anuncio'], rows: [] };
    const pages = async (first, a, max) => { const out = first.slice(); let last = first, off = 0; while (last.length === 1000 && off < max) { const offs = [1, 2, 3, 4].map((k) => off + 1000 * k).filter((o) => o <= max); off = offs[offs.length - 1]; const res = await Promise.all(offs.map((o) => call('query_dataset', Object.assign({}, a, { offset: o })).then(P))); for (const pg of res) { out.push(...pg); last = pg; if (pg.length < 1000) break; } } return { out, cut: last.length === 1000 }; };
    const { out, cut } = await pages(P(answer), args, 6000);
    return { columns: ['pedido', 'canal', 'campanha', 'anuncio'], cut, rows: out.map((r) => ({ pedido: r.order_increment_id, canal: r.channel, campanha: r.utm_campaign, anuncio: r.utm_content })) };
  },
});
dash.loader('hora_a_hora', {
  description: 'Pedidos solid de hoje e dos mesmos dias da semana nas 6 semanas anteriores (uma chamada por dia, os 7 dias e as páginas em paralelo), com horário, meio de pagamento, voucher e marketplace de cada pedido.',
  fn: async ({ answer, args, call }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    const hoje = args.filters.find((f) => f.op === 'gte').value;
    const day = (n) => { const [y, mo, d] = hoje.split('-').map(Number); const x = new Date(y, mo - 1, d - n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
    const pages = async (first, a, max) => { const out = first.slice(); let last = first, off = 0; while (last.length === 1000 && off < max) { const offs = [1, 2, 3, 4].map((k) => off + 1000 * k).filter((o) => o <= max); off = offs[offs.length - 1]; const res = await Promise.all(offs.map((o) => call('query_dataset', Object.assign({}, a, { offset: o })).then(P))); for (const pg of res) { out.push(...pg); last = pg; if (pg.length < 1000) break; } } return { out, cut: last.length === 1000 }; };
    const all = async (first, a) => (await pages(first, a, 8000)).out;
    const rows = [];
    const add = (data, sem, list) => list.forEach((r) => rows.push({ data, semanas_atras: sem, pedido: r.order_increment_id, ts: r.created_at_datetime, payment_method: r.payment_method, voucher_code: r.voucher_code, marketplace_provider: r.marketplace_provider, rec: +r.rec || 0, frete: +r.frete || 0 }));
    const semanas = await Promise.all([1, 2, 3, 4, 5, 6].map(async (w) => {
      const dt = day(7 * w);
      const a2 = Object.assign({}, args, { filters: args.filters.map((f) => (f.column === 'created_at_datetime' ? Object.assign({}, f, { value: dt }) : f)) });
      return [dt, w, await all(P(await call('query_dataset', a2)), a2)];
    }).concat([all(P(answer), args).then((l) => [hoje, 0, l])]));
    semanas.sort((a, b) => a[1] - b[1]).forEach(([dt, w, l]) => add(dt, w, l));
    return { columns: ['data', 'semanas_atras', 'pedido', 'ts', 'payment_method', 'voucher_code', 'marketplace_provider', 'rec', 'frete'], rows };
  },
});

/* Google Sheets: Monitoramento de Canais — 4 abas diárias por canal. */
dash.loader('canais_diario', {
  description: 'Abas Receita | Real, Receita | Plan, Invest | Real e Invest | Plan (três chamadas extras em paralelo) em linhas de dia × canal; números pt-BR viram números; inv_vazio marca célula de investimento real em branco.',
  fn: async ({ answer, args, call }) => {
    const V = (a) => { let t = a; if (typeof t === 'string') t = JSON.parse(t); if (t && Array.isArray(t.content)) t = JSON.parse(t.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (t && t.error) throw new Error(JSON.stringify(t.error).slice(0, 300)); return (t && t.values) || []; };
    const id = args.spreadsheetId;
    const rng = (tab) => "'" + tab + "'!A642:U1100";
    const tabs = [V(answer)].concat((await Promise.all(['Receita | Plan', 'Invest | Real', 'Invest | Plan'].map((t) => call('get_values', { spreadsheetId: id, range: rng(t) })))).map(V));
    const CH = ['Total', 'Outros', 'AppPush', 'Email', 'SMS', 'WebPush', 'Display', 'Mailer', 'Facebook', 'Criteo', 'Shopping', 'SEM_NonBranded', 'SEM_Branded', 'Afiliados', 'Bing', 'DemandGen', 'Tiktok', 'WhatsApp'];
    const KEYS = ['rec', 'rec_plan', 'inv', 'inv_plan'];
    const num = (s) => { if (s == null || s === '') return 0; const v = +String(s).replace(/R\$|\s/g, '').replace(/\./g, '').replace(',', '.'); return isFinite(v) ? v : 0; };
    const by = new Map();
    tabs.forEach((vals, ti) => vals.forEach((r) => {
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(r[1] || '').trim());
      if (!m) return;
      const data = m[3] + '-' + m[2] + '-' + m[1];
      CH.forEach((c, i) => { const k = data + '|' + c; let o = by.get(k); if (!o) { o = { data, canal: c, rec: 0, rec_plan: 0, inv: 0, inv_plan: 0, inv_vazio: false }; by.set(k, o); } o[KEYS[ti]] = num(r[3 + i]); if (ti === 2) o.inv_vazio = String(r[3 + i] == null ? '' : r[3 + i]).trim() === ''; });
    }));
    return { columns: ['data', 'canal', 'rec', 'rec_plan', 'inv', 'inv_plan', 'inv_vazio'], rows: [...by.values()] };
  },
});

/* Meta Ads: ad_entities vem como texto JSON; valores em {value, unit}. */
['meta_ads', 'meta_ads_mes'].forEach((id) => dash.loader(id, {
  description: 'ad_entities do Meta Ads em linhas por anúncio (segue a paginação, até 3 páginas); valores monetários e contagens viram números.',
  fn: async ({ answer, args, call }) => {
    const J = (a) => { let t = a; if (typeof t === 'string') t = JSON.parse(t); if (t && Array.isArray(t.content)) t = JSON.parse(t.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (t && t.error) throw new Error(JSON.stringify(t.error).slice(0, 300)); return t; };
    const v = (x) => (x == null ? 0 : typeof x === 'object' ? +x.value || 0 : +String(x).replace('%', '').replace(',', '.') || 0);
    let a = J(answer); const out = []; let n = 0;
    for (;;) {
      const list = typeof a.ad_entities === 'string' ? JSON.parse(a.ad_entities) : a.ad_entities || [];
      out.push(...list);
      const cur = a.pagination && a.pagination.next_cursor;
      if (!cur || ++n >= 3) break;
      a = J(await call('ads_get_ad_entities', Object.assign({}, args, { cursor: cur })));
    }
    return { columns: ['id', 'anuncio', 'campanha', 'gasto', 'impressoes', 'cliques', 'compras_meta'], rows: out.map((e) => ({ id: e.id, anuncio: e.name, campanha: e.campaign_name, gasto: v(e.amount_spent), impressoes: v(e.impressions), cliques: v(e.link_click), compras_meta: v(e.omni_purchase) })) };
  },
}));
dash.loader('meta_diario', {
  description: 'ad_entities do Meta Ads (conta, dia a dia) em linhas; valores viram números.',
  fn: ({ answer }) => {
    let t = answer; if (typeof t === 'string') t = JSON.parse(t); if (t && Array.isArray(t.content)) t = JSON.parse(t.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (t && t.error) throw new Error(JSON.stringify(t.error).slice(0, 300));
    const v = (x) => (x == null ? 0 : typeof x === 'object' ? +x.value || 0 : +String(x).replace('%', '').replace(',', '.') || 0);
    const list = typeof t.ad_entities === 'string' ? JSON.parse(t.ad_entities) : t.ad_entities || [];
    return { columns: ['data', 'gasto', 'impressoes', 'cliques', 'cpm', 'ctr_pct'], rows: list.map((e) => ({ data: e.date_start, gasto: v(e.amount_spent), impressoes: v(e.impressions), cliques: v(e.link_click), cpm: v(e.cpm), ctr_pct: v(e.ctr) })) };
  },
});

/* Insider One */
['email_insider', 'email_insider_mes'].forEach((id) => dash.loader(id, {
  description: 'Resumo de email do Insider (summary) em uma linha, com o período consultado; as taxas vêm em %.',
  fn: ({ answer, args }) => {
    const U = (x) => { if (typeof x === 'string') { try { return U(JSON.parse(x)); } catch (e) { return x; } } if (x && Array.isArray(x.content)) return U(x.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (x && x.structuredContent) return U(x.structuredContent); if (x && typeof x.result === 'string') return Object.assign({}, x, { result: U(x.result) }); return x; };
    const find = (o, k, d = 0) => { if (!o || typeof o !== 'object' || d > 6) return undefined; if (k in o) return o[k]; for (const v of Object.values(o)) { const r = find(v, k, d + 1); if (r !== undefined) return r; } return undefined; };
    const t = U(answer);
    if (t && t.error) throw new Error(JSON.stringify(t.error).slice(0, 300));
    const s = find(t, 'summary');
    if (!s || typeof s !== 'object') throw new Error('Resposta do Insider sem summary: ' + JSON.stringify(t).slice(0, 300));
    return { columns: ['ini', 'fim', 'enviados', 'entregues', 'taxa_entrega', 'taxa_abertura', 'ctr', 'cliques_unicos', 'conversoes'], rows: [{ ini: args.start_date, fim: args.end_date, enviados: +s.sent || 0, entregues: +s.delivered || 0, taxa_entrega: s.deliveryRate == null ? null : +s.deliveryRate, taxa_abertura: s.openRate == null ? null : +s.openRate, ctr: s.clickThroughRate == null ? null : +s.clickThroughRate, cliques_unicos: +s.uniqueClicks || 0, conversoes: +s.conversions || 0 }] };
  },
}));
['whats_insider', 'whats_insider_mes'].forEach((id) => dash.loader(id, {
  description: 'Disparos de WhatsApp do Insider (details) em linhas por campanha, com o período consultado.',
  fn: ({ answer, args }) => {
    const U = (x) => { if (typeof x === 'string') { try { return U(JSON.parse(x)); } catch (e) { return x; } } if (x && Array.isArray(x.content)) return U(x.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (x && x.structuredContent) return U(x.structuredContent); if (x && typeof x.result === 'string') return Object.assign({}, x, { result: U(x.result) }); return x; };
    const find = (o, k, d = 0) => { if (!o || typeof o !== 'object' || d > 6) return undefined; if (k in o) return o[k]; for (const v of Object.values(o)) { const r = find(v, k, d + 1); if (r !== undefined) return r; } return undefined; };
    const t = U(answer);
    if (t && t.error) throw new Error(JSON.stringify(t.error).slice(0, 300));
    const det = find(t, 'details');
    if (!Array.isArray(det)) throw new Error('Resposta do Insider sem details: ' + JSON.stringify(t).slice(0, 300));
    return { columns: ['ini', 'fim', 'campanha', 'inicio', 'enviados', 'entregues', 'leituras', 'cliques', 'conversoes'], rows: det.map((c) => ({ ini: args.start_date, fim: args.end_date, campanha: c.campName, inicio: c.startsOn ? new Date(c.startsOn * 1000).toISOString() : null, enviados: +c.sent || 0, entregues: +c.delivered || 0, leituras: +c.open || 0, cliques: +c.click || 0, conversoes: +c.conversion || 0 })) };
  },
}));

/* =====================================================================
   CÁLCULOS
   ===================================================================== */

dash.calc('kpis', {
  title: 'Indicadores comerciais',
  description: 'Receita (produto + frete), pedidos last click, ticket, garrafas, PMV, frete por garrafa (soma do item_shipping_amount de todos os itens ÷ garrafas, sem o fator de boleto/PIX, como o PMV), CM2 em R$ e CM2 % do período e do ano anterior.',
  inputs: ['vendas', 'vendas_yoy', 'pedidos_canal', 'pedidos_canal_yoy'],
  fn: (vendas, vendas_yoy, pedidos_canal, pedidos_canal_yoy) => {
    if (!vendas.length) return [];
    const agg = (rows) => { let rec = 0, frete = 0, freteRaw = 0, cm2 = 0, garrafas = 0, recG = 0; rows.forEach((r) => { rec += r.rec; frete += r.frete; freteRaw += r.frete_raw != null ? r.frete_raw : r.frete; cm2 += r.cm2; if (+r.is_bottle === 1) { garrafas += r.qtd; recG += r.rec_raw != null ? r.rec_raw : r.rec; } }); const tot = rec + frete; return { tot, cm2, cm2pct: tot ? cm2 / tot : null, garrafas, pmv: garrafas ? recG / garrafas : null, frete_gf: garrafas ? freteRaw / garrafas : null }; };
    const a = agg(vendas), b = agg(vendas_yoy);
    /* sem a fonte de last click, pedidos e ticket ficam "—" em vez de zero */
    const ped = pedidos_canal.length ? pedidos_canal.reduce((s, r) => s + r.n, 0) : null, pedY = pedidos_canal_yoy.length ? pedidos_canal_yoy.reduce((s, r) => s + r.n, 0) : null;
    const ch = (x, y) => (x != null && y ? x / y - 1 : null);
    const tk = ped ? a.tot / ped : null, tkY = pedY ? b.tot / pedY : null;
    return [{
      ini: vendas[0].ini, fim: vendas[0].fim,
      receita: a.tot, receita_yoy: b.tot, var_receita: ch(a.tot, b.tot),
      pedidos: ped, pedidos_yoy: pedY, var_pedidos: ch(ped, pedY),
      ticket: tk, ticket_yoy: tkY, var_ticket: ch(tk, tkY),
      garrafas: a.garrafas, garrafas_yoy: b.garrafas, var_garrafas: ch(a.garrafas, b.garrafas),
      pmv: a.pmv, pmv_yoy: b.pmv, var_pmv: ch(a.pmv, b.pmv),
      frete_gf: a.frete_gf, frete_gf_yoy: b.frete_gf, var_frete_gf: ch(a.frete_gf, b.frete_gf),
      cm2_valor: a.cm2, cm2_pct: a.cm2pct, cm2_pct_yoy: b.cm2pct, var_cm2_pp: a.cm2pct != null && b.cm2pct != null ? a.cm2pct - b.cm2pct : null,
    }];
  },
});

/* Super Meta do mês (só o card extra de Mês até ontem; não entra em nenhum outro cálculo). A meta de cada dia da planilha
   sobe na mesma proporção até o mês somar o valor da Super Meta. */
const SUPER_META = { '2026-11': 46e6 };
dash.calc('super_meta', {
  title: 'Atingimento da Super Meta',
  description: 'Super Meta do mês (R$ 46 mi em novembro/2026) distribuída pelos dias na mesma proporção da meta last click da planilha (meta do dia × Super Meta ÷ meta do mês); atingimento = receita last click do período ÷ Super Meta das mesmas datas. É só uma visualização: nenhum outro indicador usa a Super Meta.',
  inputs: ['canais_diario', 'canais', 'vendas'],
  fn: (canais_diario, canais, vendas) => {
    if (!vendas.length || !canais_diario.length) return [];
    const ini = vendas[0].ini, fim = vendas[0].fim, mes = ini.slice(0, 7), sm = SUPER_META[mes];
    if (!sm) return [];
    let metaMes = 0, metaPer = 0;
    canais_diario.forEach((r) => { if (r.canal === 'Total' || r.data.slice(0, 7) !== mes) return; metaMes += r.rec_plan; if (r.data >= ini && r.data <= fim) metaPer += r.rec_plan; });
    const tot = canais.find((r) => r.canal === 'Total');
    if (!metaMes || !tot) return [];
    const fator = sm / metaMes, alvo = metaPer * fator;
    return [{ super_meta_mes: sm, super_meta_periodo: alvo, receita: tot.receita, ating: alvo ? tot.receita / alvo : null, gap: tot.receita - alvo, fator }];
  },
});

dash.calc('canais', {
  title: 'Canais no período (planilha)',
  description: 'Receita last click, meta, investimento e ROAS por canal somados da planilha de canais nas datas do período; YoY nas datas do ano anterior; pedidos do last click.',
  inputs: ['canais_diario', 'vendas', 'vendas_yoy', 'pedidos_canal'],
  fn: (canais_diario, vendas, vendas_yoy, pedidos_canal) => {
    if (!vendas.length || !canais_diario.length) return [];
    const G = { Facebook: 'Facebook', Shopping: 'Google', SEM_NonBranded: 'Google', SEM_Branded: 'Google', DemandGen: 'Google', Criteo: 'Criteo', Afiliados: 'Afiliados', Bing: 'Bing', Tiktok: 'TikTok', Email: 'Email', WhatsApp: 'WhatsApp', AppPush: 'App Push', SMS: 'SMS', WebPush: 'Web Push' };
    const ORD = ['Facebook', 'Google', 'Criteo', 'Afiliados', 'Bing', 'TikTok', 'Email', 'WhatsApp', 'App Push', 'SMS', 'Web Push', 'Orgânico/Outros'];
    const grp = (c) => G[c] || 'Orgânico/Outros';
    const sum = (ini, fim) => { const m = {}; canais_diario.forEach((r) => { if (r.canal === 'Total' || r.data < ini || r.data > fim) return; const o = m[grp(r.canal)] || (m[grp(r.canal)] = { rec: 0, plan: 0, inv: 0, inv_plan: 0 }); o.rec += r.rec; o.plan += r.rec_plan; o.inv += r.inv; o.inv_plan += r.inv_plan; }); return m; };
    const A = sum(vendas[0].ini, vendas[0].fim);
    const Y = vendas_yoy.length ? sum(vendas_yoy[0].ini, vendas_yoy[0].fim) : {};
    const P = {}; pedidos_canal.forEach((r) => { const g = grp(r.channel); P[g] = (P[g] || 0) + r.n; });
    const z = { rec: 0, plan: 0, inv: 0, inv_plan: 0 };
    const tot = ORD.reduce((s, g) => { const o = A[g] || z; return { rec: s.rec + o.rec, plan: s.plan + o.plan, inv: s.inv + o.inv, inv_plan: s.inv_plan + o.inv_plan }; }, { ...z });
    const totY = ORD.reduce((s, g) => s + ((Y[g] || z).rec), 0);
    const mk = (canal, o, ry, ped) => ({ canal, pedidos: ped, receita: o.rec, meta: o.plan, gap: o.plan ? o.rec - o.plan : null, ating: o.plan ? o.rec / o.plan : null, share: tot.rec ? o.rec / tot.rec : null, invest: o.inv, invest_plan: o.inv_plan, roas: o.inv ? o.rec / o.inv : null, roas_plan: o.inv_plan ? o.plan / o.inv_plan : null, receita_yoy: ry, var_yoy: ry ? o.rec / ry - 1 : null });
    const rows = ORD.map((g) => mk(g, A[g] || z, (Y[g] || z).rec, P[g] || 0)).filter((r) => r.receita || r.meta || r.invest);
    rows.push(mk('Total', tot, totY, Object.values(P).reduce((s, n) => s + n, 0)));
    return rows;
  },
});

dash.calc('pedidos_lc', {
  title: 'Pedidos × último clique',
  description: 'Cada linha de pedido × kit dos pedidos pagos do período com o canal, a campanha e o anúncio do último clique (pedido sem clique fica sem canal).',
  inputs: ['fact_dia', 'lc_dia'],
  fn: (fact_dia, lc_dia) => {
    const L = new Map(lc_dia.map((r) => [r.pedido, r]));
    return fact_dia.map((r) => { const l = L.get(r.pedido) || {}; return Object.assign({ canal: l.canal || null, campanha: l.campanha || null, anuncio: l.anuncio || null }, r); });
  },
});

dash.calc('canais_dia', {
  title: 'Canais no dia (ao vivo)',
  description: 'Receita e pedidos por canal dos pedidos pagos do dia pelo último clique; meta e investimento da planilha, investimento do Facebook do Meta Ads (sem Clube e Installs); YoY da planilha na mesma data do ano passado.',
  inputs: ['pedidos_lc', 'canais_diario', 'vendas', 'vendas_yoy', 'meta_ads'],
  fn: (pedidos_lc, canais_diario, vendas, vendas_yoy, meta_ads) => {
    if (!vendas.length || !pedidos_lc.length) return [];
    const G = { Facebook: 'Facebook', Shopping: 'Google', SEM_NonBranded: 'Google', SEM_Branded: 'Google', DemandGen: 'Google', Criteo: 'Criteo', Afiliados: 'Afiliados', Bing: 'Bing', Tiktok: 'TikTok', Email: 'Email', WhatsApp: 'WhatsApp', AppPush: 'App Push', SMS: 'SMS', WebPush: 'Web Push' };
    const ORD = ['Facebook', 'Google', 'Criteo', 'Afiliados', 'Bing', 'TikTok', 'Email', 'WhatsApp', 'App Push', 'SMS', 'Web Push', 'Orgânico/Outros'];
    const grp = (c) => G[c] || 'Orgânico/Outros';
    const R = {}, PD = {};
    pedidos_lc.forEach((r) => { const g = grp(r.canal); R[g] = (R[g] || 0) + r.rec + r.frete; (PD[g] || (PD[g] = new Set())).add(r.pedido); });
    const sh = {}, shY = {};
    const ini = vendas[0].ini, fim = vendas[0].fim, iy = vendas_yoy.length ? vendas_yoy[0].ini : null, fy = vendas_yoy.length ? vendas_yoy[0].fim : null;
    canais_diario.forEach((r) => {
      if (r.canal === 'Total') return;
      const g = grp(r.canal);
      if (r.data >= ini && r.data <= fim) { const o = sh[g] || (sh[g] = { plan: 0, inv: 0, inv_plan: 0 }); o.plan += r.rec_plan; o.inv += r.inv; o.inv_plan += r.inv_plan; }
      if (iy && r.data >= iy && r.data <= fy) shY[g] = (shY[g] || 0) + r.rec;
    });
    const fbInv = meta_ads.filter((a) => !/clube|install/i.test(a.campanha || '')).reduce((s, a) => s + a.gasto, 0);
    const totRec = ORD.reduce((s, g) => s + (R[g] || 0), 0);
    const mk = (canal, rec, ped, plan, inv, invp, ry) => ({ canal, pedidos: ped, receita: rec, meta: plan, ating: plan ? rec / plan : null, share: totRec ? rec / totRec : null, invest: inv, invest_plan: invp, roas: inv ? rec / inv : null, roas_plan: invp ? plan / invp : null, receita_yoy: ry, var_yoy: ry ? rec / ry - 1 : null });
    let T = { ped: 0, plan: 0, inv: 0, invp: 0, ry: 0 };
    const rows = ORD.map((g) => {
      const s = sh[g] || { plan: 0, inv: 0, inv_plan: 0 };
      const inv = g === 'Facebook' && meta_ads.length ? fbInv : s.inv;
      const ped = PD[g] ? PD[g].size : 0;
      T = { ped: T.ped + ped, plan: T.plan + s.plan, inv: T.inv + inv, invp: T.invp + s.inv_plan, ry: T.ry + (shY[g] || 0) };
      return mk(g, R[g] || 0, ped, s.plan, inv, s.inv_plan, shY[g] || 0);
    }).filter((r) => r.receita || r.meta || r.invest);
    rows.push(mk('Total', totRec, T.ped, T.plan, T.inv, T.invp, T.ry));
    return rows;
  },
});

dash.calc('hora', {
  title: 'Receita acumulada × planejado a cada 15 minutos',
  description: 'Como o painel de hora a hora do Looker: pedidos solid (sem televendas TV*, sem SAC, sem ItaúShop BRI*, sem Vivino). Real = receita de hoje acumulada a cada 15 minutos com boleto a 65% e PIX a 75% (produto + frete). Planejado = meta last click do dia × curva média de receita acumulada a cada 15 minutos dos mesmos dias da semana nas 6 semanas anteriores. O atingimento vai até o minuto do pedido mais recente já carregado no Redshift: no bloco de 15 minutos em andamento, o planejado entra na proporção dos minutos já passados (plano_ate).',
  inputs: ['hora_a_hora', 'canais_diario'],
  fn: (hora_a_hora, canais_diario) => {
    if (!hora_a_hora.length) return [];
    const Q = 96; /* blocos de 15 minutos no dia */
    const ok = (r) => !/^TV/i.test(String(r.voucher_code || '')) && String(r.payment_method || '') !== 'sac' && !/^BRI/.test(String(r.pedido || '')) && String(r.marketplace_provider || '') !== 'vivino';
    const fator = (pm) => (/boleto/i.test(pm || '') ? 0.65 : /pix/i.test(pm || '') ? 0.75 : 1);
    const bloco = (ts) => { const t = String(ts); const h = +t.slice(11, 13), m = +t.slice(14, 16) || 0; return h >= 0 && h < 24 ? h * 4 + Math.floor(m / 15) : -1; };
    const fimBloco = (q) => { const t = q * 15 + 14; return Math.floor(t / 60) + 'h' + String(t % 60).padStart(2, '0'); };
    const hoje = (hora_a_hora.find((r) => r.semanas_atras === 0) || {}).data;
    const meta = canais_diario.filter((r) => r.data === hoje && r.canal !== 'Total').reduce((s, r) => s + r.rec_plan, 0);
    const minuto = (ts) => { const t = String(ts || ''); const h = +t.slice(11, 13), m = +t.slice(14, 16); return t.length >= 16 && h >= 0 && h < 24 && m >= 0 && m < 60 ? h * 60 + m : -1; };
    const hm = (t) => Math.floor(t / 60) + 'h' + String(t % 60).padStart(2, '0');
    const real = Array(Q).fill(0); let last = -1, ultMin = -1;
    const hist = {};
    hora_a_hora.filter(ok).forEach((r) => {
      const q = bloco(r.ts); if (q < 0) return;
      if (r.semanas_atras === 0) { real[q] += (r.rec + r.frete) * fator(r.payment_method); if (q > last) last = q; ultMin = Math.max(ultMin, minuto(r.ult)); }
      else { const o = hist[r.data] || (hist[r.data] = Array(Q).fill(0)); o[q] += r.rec + r.frete; }
    });
    /* O atingimento vai até o minuto do pedido mais recente (minAte, inclusive). Sem esse minuto (resposta antiga
       em cache), volta ao fim do bloco anterior ao do pedido mais recente, que é o último bloco completo. */
    const minAte = ultMin >= 0 && Math.floor(ultMin / 15) === last ? ultMin : last * 15 - 1;
    const fechado = Math.floor(minAte / 15); /* bloco onde o atingimento termina */
    const frac = (minAte - fechado * 15 + 1) / 15; /* parte desse bloco já passada */
    const curvas = Object.values(hist).map((v) => { const tot = v.reduce((x, y) => x + y, 0); let acc = 0; return tot ? v.map((x) => (acc += x) / tot) : null; }).filter(Boolean);
    const share = Array.from({ length: Q }, (_, q) => (curvas.length ? curvas.reduce((s, c) => s + c[q], 0) / curvas.length : null));
    let acc = 0;
    return real.map((v, q) => {
      acc += v;
      const plan = share[q] != null && meta ? meta * share[q] : null;
      const planPrev = q > 0 && share[q - 1] != null && meta ? meta * share[q - 1] : 0;
      const ra = q <= fechado ? acc : null;
      const corte = q === fechado && frac < 1; /* bloco em andamento: planejado só dos minutos já passados */
      const pb = plan != null ? (plan - planPrev) * (corte ? frac : 1) : null;
      const pa = plan != null ? (corte ? planPrev + pb : plan) : null;
      return { bloco: q, hora: (q + 1) / 4, hora_real: q === fechado ? (minAte + 1) / 60 : (q + 1) / 4, ate: q === fechado ? hm(minAte) : fimBloco(q), real_bloco: q <= fechado ? v : null, plano_bloco: pb, real_acum: ra, plano_acum: plan, plano_ate: q <= fechado ? pa : null, ating_acum: ra != null && pa ? ra / pa : null, meta_dia: meta || null, semanas_base: curvas.length };
    });
  },
});
dash.calc('diario', {
  title: 'Receita last click por dia no mês',
  description: 'Receita last click e meta de cada dia do mês corrente e receita do mesmo dia do ano passado, da planilha de canais.',
  inputs: ['canais_diario', 'email_insider_mes', 'vendas'],
  fn: (canais_diario, email_insider_mes, vendas) => {
    if (!canais_diario.length) return [];
    /* Personalizado: os dias do período escolhido, comparados com as mesmas datas do ano anterior */
    const P = typeof dash !== 'undefined' && dash.params ? dash.params() : {};
    if (P.periodo === 'pers' && vendas.length) {
      const a = vendas[0].ini, b = vendas[0].fim, menosAno = (d) => String(+d.slice(0, 4) - 1) + d.slice(4);
      const by = {}, L = {};
      canais_diario.forEach((r) => { if (r.canal === 'Total') return; if (r.data >= a && r.data <= b) { const o = by[r.data] || (by[r.data] = { rec: 0, plan: 0 }); o.rec += r.rec; o.plan += r.rec_plan; } L[r.data] = (L[r.data] || 0) + r.rec; });
      return Object.keys(by).sort().map((d) => ({ data: d, receita: by[d].rec, meta: by[d].plan, receita_ly: L[menosAno(d)] != null ? L[menosAno(d)] : null }));
    }
    /* o período do mês vem do Insider; sem ele, mês corrente até ontem (horário de Brasília) */
    const ontem = new Date(Date.now() - 27 * 3600e3).toISOString().slice(0, 10);
    const ini = email_insider_mes.length ? email_insider_mes[0].ini : ontem.slice(0, 8) + '01';
    const fim = email_insider_mes.length ? email_insider_mes[0].fim : ontem, mes = ini.slice(0, 7);
    const ly = String(+mes.slice(0, 4) - 1) + mes.slice(4);
    const by = {}, byLy = {};
    canais_diario.forEach((r) => { if (r.canal === 'Total') return; if (r.data.slice(0, 7) === mes) { const o = by[r.data] || (by[r.data] = { rec: 0, plan: 0 }); o.rec += r.rec; o.plan += r.rec_plan; } if (r.data.slice(0, 7) === ly) byLy[r.data.slice(8)] = (byLy[r.data.slice(8)] || 0) + r.rec; });
    return Object.keys(by).sort().map((d) => ({ data: d, receita: d <= fim ? by[d].rec : null, meta: by[d].plan, receita_ly: byLy[d.slice(8)] != null ? byLy[d.slice(8)] : null }));
  },
});

dash.calc('kits_top', {
  title: 'Top kits e estoque',
  description: 'Os 10 kits com mais receita no período: kits vendidos (garrafas ÷ garrafas por kit), PMV (receita sem frete ÷ garrafas), CM2 % com frete, estoque disponível e dias de cobertura no ritmo do período (Esgotado com estoque de kits zerado, Crítico até 3 dias, Atenção abaixo de 7; o flag available_for_sale da dimensão não entra, porque fica desatualizado).',
  inputs: ['kits'],
  fn: (kits) => {
    if (!kits.length) return [];
    const nd = Math.round((new Date(kits[0].fim) - new Date(kits[0].ini)) / 864e5) + 1;
    return kits.filter((k) => k.kit).slice(0, 10).map((k) => {
      const vend = k.kit_garrafas ? k.garrafas / k.kit_garrafas : null;
      const cob = vend ? k.estoque_kits / (vend / nd) : null;
      const alerta = k.estoque_kits != null && k.estoque_kits <= 0 ? 'Esgotado' : cob == null ? null : cob <= 3 ? 'Crítico' : cob < 7 ? 'Atenção' : 'OK';
      return { kit: k.kit, kit_nome: k.kit_nome, receita: k.rec + k.frete, kits_vendidos: vend, pmv: k.garrafas ? (k.rec_raw != null ? k.rec_raw : k.rec) / k.garrafas : null, cm2_pct: k.rec + k.frete ? k.cm2 / (k.rec + k.frete) : null, estoque_kits: k.estoque_kits, cobertura_dias: cob, alerta };
    });
  },
});

dash.calc('fb_resumo', {
  title: 'Meta Ads no período × mês',
  description: 'CTR no link, CPC e CPM dos anúncios de e-commerce (sem Clube e Installs) no período, no mês corrente e nas mesmas datas do ano passado; variação do período contra o mês (Hoje e Ontem) e contra o ano passado (mês e personalizado).',
  inputs: ['meta_ads', 'meta_ads_mes', 'meta_ads_yoy'],
  fn: (meta_ads, meta_ads_mes, meta_ads_yoy) => {
    const t = (rows) => { const a = rows.filter((r) => !/clube|install/i.test(r.campanha || '')); const g = a.reduce((s, r) => s + r.gasto, 0), i = a.reduce((s, r) => s + r.impressoes, 0), c = a.reduce((s, r) => s + r.cliques, 0); return { g, i, c, ctr: i ? c / i : null, cpm: i ? (g / i) * 1000 : null, cpc: c ? g / c : null }; };
    if (!meta_ads.length) return [];
    const p = t(meta_ads), m = t(meta_ads_mes), y = t(meta_ads_yoy);
    const v = (a, b) => (a != null && b ? a / b - 1 : null);
    return [{ gasto: p.g, impressoes: p.i, cliques: p.c, ctr: p.ctr, cpc: p.cpc, cpm: p.cpm, ctr_mes: m.ctr, cpc_mes: m.cpc, cpm_mes: m.cpm, var_ctr: v(p.ctr, m.ctr), var_cpc: v(p.cpc, m.cpc), var_cpm: v(p.cpm, m.cpm),
      ctr_yoy: y.ctr, cpc_yoy: y.cpc, cpm_yoy: y.cpm, var_ctr_yoy: v(p.ctr, y.ctr), var_cpc_yoy: v(p.cpc, y.cpc), var_cpm_yoy: v(p.cpm, y.cpm) }];
  },
});

/* Base de um canal de último clique (Facebook, Email ou WhatsApp), igual nas três abas: em Hoje e Ontem sai dos pedidos
   um a um (pedidos_lc); no mês, que não traz pedido a pedido, já vem somada do Redshift (lc_agg). Devolve por campanha
   e por anúncio { receita, pedidos, novos } e por anúncio × kit { kits, receita, rec_sf, garrafas }, com nome, garrafas
   e estoque do kit. */
const lcBase = (pedidos_lc, lc_agg, canal) => {
  const camp = {}, ad = {}, adKit = {}, kitInfo = {};
  const kk = (a, kit) => { const o = adKit[a] || (adKit[a] = {}); return o[kit] || (o[kit] = { kits: 0, receita: 0, rec_sf: 0, garrafas: 0, cm2: 0 }); };
  const addKit = (a, r, qtd, rec, recSf, cm2) => { const o = kk(a, r.kit); o.kits += qtd / r.kit_garrafas; o.receita += rec; o.rec_sf += recSf; o.garrafas += qtd; o.cm2 += cm2 || 0; kitInfo[r.kit] = { kit_nome: r.kit_nome, kit_garrafas: r.kit_garrafas, estoque_kits: r.estoque_kits }; };
  if (pedidos_lc.length) {
    const C = {}, A = {};
    const acc = (M, k, r) => { const o = M[k] || (M[k] = { receita: 0, cm2: 0, p: new Set(), n: new Set() }); o.receita += r.rec + r.frete; o.cm2 += r.cm2 || 0; o.p.add(r.pedido); if (r.is_first_order === 1) o.n.add(r.pedido); };
    pedidos_lc.filter((r) => r.canal === canal).forEach((r) => {
      acc(C, r.campanha || '(sem utm_campaign)', r); acc(A, r.anuncio || '', r);
      if (r.kit && r.is_bottle === 1 && r.kit_garrafas) addKit(r.anuncio || '', r, r.qtd, r.rec + r.frete, r.rec_raw != null ? r.rec_raw : r.rec, r.cm2);
    });
    const fim = (M, out) => Object.keys(M).forEach((k) => { out[k] = { receita: M[k].receita, cm2: M[k].cm2, pedidos: M[k].p.size, novos: M[k].n.size }; });
    fim(C, camp); fim(A, ad);
  } else {
    lc_agg.filter((r) => r.canal === canal).forEach((r) => {
      if (r.tipo === 'camp') camp[r.chave || '(sem utm_campaign)'] = { receita: r.rec + r.frete, cm2: r.cm2 || 0, pedidos: r.pedidos, novos: r.novos };
      else if (r.tipo === 'ad') ad[r.chave || ''] = { receita: r.rec + r.frete, cm2: r.cm2 || 0, pedidos: r.pedidos, novos: r.novos };
      else if (r.tipo === 'kit' && r.kit && r.kit_garrafas) addKit(r.chave || '', r, r.qtd, r.rec + r.frete, r.rec_raw, r.cm2);
    });
  }
  return { camp, ad, adKit, kitInfo };
};
const fbBase = (pedidos_lc, lc_agg) => lcBase(pedidos_lc, lc_agg, 'Facebook');
/* top 5 kits por receita, somados entre os anúncios que passam no filtro (catálogo ou não) */
const fbKits = (base, filtro) => {
  const K = {};
  Object.keys(base.adKit).filter(filtro).forEach((a) => Object.keys(base.adKit[a]).forEach((kit) => {
    const s = base.adKit[a][kit], o = K[kit] || (K[kit] = { kit, kit_nome: base.kitInfo[kit].kit_nome, kits: 0, receita: 0, rec_sf: 0, garrafas: 0, cm2: 0 });
    o.kits += s.kits; o.receita += s.receita; o.rec_sf += s.rec_sf; o.garrafas += s.garrafas; o.cm2 += s.cm2;
  }));
  return Object.values(K).sort((a, b) => b.receita - a.receita).slice(0, 5).map((o) => ({ kit: o.kit, kit_nome: o.kit_nome, kits: o.kits, pmv: o.garrafas ? o.rec_sf / o.garrafas : null, receita: o.receita, cm2_pct: o.receita ? o.cm2 / o.receita : null }));
};

dash.calc('fb_top_cac', {
  title: 'Top 5 anúncios com mais ativações',
  description: 'Gasto por anúncio (somado pelo nome, campanhas de e-commerce) ÷ novos clientes, com o CAC de novos clientes de todos os anúncios como referência (cac_ref): pedidos pagos com is_first_order = 1 e último clique no anúncio (utm_content). Os 5 com mais novos clientes. No mês, a partir dos pedidos já somados no Redshift.',
  inputs: ['meta_ads', 'pedidos_lc', 'lc_agg'],
  fn: (meta_ads, pedidos_lc, lc_agg) => {
    const A = {}; meta_ads.filter((r) => !/clube|install/i.test(r.campanha || '')).forEach((r) => { A[r.anuncio] = (A[r.anuncio] || 0) + r.gasto; });
    const base = fbBase(pedidos_lc, lc_agg);
    const N = {}; Object.keys(base.ad).forEach((k) => { N[k] = base.ad[k].novos; });
    const totG = Object.values(A).reduce((s, g) => s + g, 0), totN = Object.values(N).reduce((s, n) => s + n, 0);
    const ref = totN ? totG / totN : null;
    return Object.keys(A).map((k) => { const n = N[k] || 0; return { anuncio: k, gasto: A[k], novos: n, cac: n ? A[k] / n : null, cac_ref: ref }; }).filter((r) => r.novos > 0).sort((a, b) => b.novos - a.novos || a.cac - b.cac).slice(0, 5).map((r) => Object.assign(r, { tipo: /^VID/i.test(r.anuncio) ? 'Vídeo' : /^EST/i.test(r.anuncio) ? 'Estático' : /^CAT/i.test(r.anuncio) ? 'Catálogo' : 'Outro', influ: /influ/i.test(r.anuncio) }));
  },
});

dash.calc('fb_ativacoes', {
  title: 'Ativações do Facebook no período',
  description: 'Novos clientes (pedidos pagos com is_first_order = 1) com último clique em qualquer anúncio do Facebook no período e CAC = gasto dos anúncios de e-commerce (sem Clube e Installs) ÷ esses novos clientes.',
  inputs: ['meta_ads', 'pedidos_lc', 'lc_agg'],
  fn: (meta_ads, pedidos_lc, lc_agg) => {
    if (!pedidos_lc.length && !lc_agg.length) return [];
    const g = meta_ads.filter((r) => !/clube|install/i.test(r.campanha || '')).reduce((s, r) => s + r.gasto, 0);
    const base = fbBase(pedidos_lc, lc_agg);
    const n = Object.values(base.ad).reduce((s, o) => s + o.novos, 0);
    return [{ novos: n, gasto: g, cac: n && g ? g / n : null }];
  },
});

/* CM2 % de um canal de último clique: período contra a média do mês até ontem (Hoje e Ontem) e contra o ano anterior (mês e personalizado) */
dash.calc('cm2_canais', {
  title: 'CM2 % por canal de último clique',
  description: 'CM2 ÷ receita (produto + frete) dos pedidos com último clique em Facebook, Email, WhatsApp e App Push: no período (Hoje com boleto condition), no mês até ontem e nas mesmas datas do ano anterior (pedidos pagos); variação em pontos percentuais.',
  inputs: ['cm2_canal', 'cm2_canal_mes', 'cm2_canal_yoy'],
  fn: (cm2_canal, cm2_canal_mes, cm2_canal_yoy) => {
    if (!cm2_canal.length) return [];
    const pct = (rows, c) => { const a = rows.filter((r) => r.canal === c); const rec = a.reduce((s, r) => s + r.rec + r.frete, 0), cm = a.reduce((s, r) => s + r.cm2, 0); return { rec, cm, pct: rec ? cm / rec : null }; };
    const pp = (a, b) => (a != null && b != null ? a - b : null);
    return ['Facebook', 'Email', 'WhatsApp', 'AppPush'].map((c) => { const p = pct(cm2_canal, c), m = pct(cm2_canal_mes, c), y = pct(cm2_canal_yoy, c); return { canal: c, cm2_valor: p.cm, receita: p.rec, cm2_pct: p.pct, cm2_mes: m.pct, cm2_yoy: y.pct, var_mes_pp: pp(p.pct, m.pct), var_yoy_pp: pp(p.pct, y.pct) }; });
  },
});

dash.calc('fb_top_cpc', {
  title: 'Top 5 melhor CPC',
  description: 'Gasto ÷ cliques no link por anúncio (somado pelo nome, campanhas de e-commerce), entre os com 100 cliques ou mais; CTR e CPM do mesmo anúncio.',
  inputs: ['meta_ads'],
  fn: (meta_ads) => {
    const A = {}; meta_ads.filter((r) => !/clube|install/i.test(r.campanha || '')).forEach((r) => { const o = A[r.anuncio] || (A[r.anuncio] = { g: 0, i: 0, c: 0 }); o.g += r.gasto; o.i += r.impressoes; o.c += r.cliques; });
    return Object.keys(A).map((k) => { const o = A[k]; return { anuncio: k, cliques: o.c, ctr: o.i ? o.c / o.i : null, cpm: o.i ? (o.g / o.i) * 1000 : null, cpc: o.c ? o.g / o.c : null }; }).filter((r) => r.cliques >= 100).sort((a, b) => a.cpc - b.cpc).slice(0, 5).map((r) => Object.assign(r, { tipo: /^VID/i.test(r.anuncio) ? 'Vídeo' : /^EST/i.test(r.anuncio) ? 'Estático' : /^CAT/i.test(r.anuncio) ? 'Catálogo' : 'Outro', influ: /influ/i.test(r.anuncio) }));
  },
});

dash.calc('fb_kits_cat', {
  title: 'Top kits do catálogo',
  description: 'Kits vendidos (garrafas ÷ garrafas por kit), PMV (receita sem frete ÷ garrafas) e receita em pedidos com último clique no Facebook em anúncios de catálogo (nome começa com CAT); os 5 de maior receita.',
  inputs: ['pedidos_lc', 'lc_agg'],
  fn: (pedidos_lc, lc_agg) => fbKits(fbBase(pedidos_lc, lc_agg), (a) => /^CAT/i.test(a)),
});


dash.calc('fb_kits_outros', {
  title: 'Top kits dos outros anúncios',
  description: 'Kits vendidos (garrafas ÷ garrafas por kit), PMV (receita sem frete ÷ garrafas) e receita em pedidos com último clique no Facebook em anúncios que não são de catálogo (nome não começa com CAT); os 5 de maior receita.',
  inputs: ['pedidos_lc', 'lc_agg'],
  fn: (pedidos_lc, lc_agg) => fbKits(fbBase(pedidos_lc, lc_agg), (a) => !/^CAT/i.test(a)),
});

/* top 5 kits por receita de um canal de último clique (mesma conta dos kits do Facebook), nas três abas */
const kitsDoCanal = (pedidos_lc, lc_agg, canal) => fbKits(lcBase(pedidos_lc, lc_agg, canal), () => true);
dash.calc('crm_kits_email', {
  title: 'Top kits do email',
  description: 'Kits vendidos (garrafas ÷ garrafas por kit), PMV (receita sem frete ÷ garrafas) e receita em pedidos com último clique em Email; os 5 de maior receita. No mês, a partir dos pedidos já somados no Redshift.',
  inputs: ['pedidos_lc', 'lc_agg'],
  fn: (pedidos_lc, lc_agg) => kitsDoCanal(pedidos_lc, lc_agg, 'Email'),
});
dash.calc('crm_kits_whats', {
  title: 'Top kits do WhatsApp',
  description: 'Kits vendidos (garrafas ÷ garrafas por kit), PMV (receita sem frete ÷ garrafas) e receita em pedidos com último clique em WhatsApp; os 5 de maior receita. No mês, a partir dos pedidos já somados no Redshift.',
  inputs: ['pedidos_lc', 'lc_agg'],
  fn: (pedidos_lc, lc_agg) => kitsDoCanal(pedidos_lc, lc_agg, 'WhatsApp'),
});

/* Share de receita por canal: em Hoje e Ontem pelos pedidos com último clique (ao vivo);
   no mês, da planilha de canais. Os 13 grupos da legenda de canais da Evino, sempre todos (com 0% quando não houver
   receita), cada um com sua cor fixa. */
/* Os 13 grupos de canal da legenda da Evino: [grupo, cor, texto sobre a cor], na ordem da legenda */
const CANAL_GR = [['Afiliados', '#4db6e5', '#270d0f'], ['AppPush', '#b23aa5', '#fff'], ['Criteo', '#b8d76b', '#270d0f'], ['Email', '#5b2ec4', '#fff'], ['Facebook', '#3d6fc8', '#fff'], ['Orgânico/Outros', '#bdbdbd', '#270d0f'], ['Outros CRM', '#ffd54a', '#270d0f'], ['Outros Growth', '#b23b3b', '#fff'], ['SEM_Branded', '#9a7cea', '#fff'], ['SEM_NonBranded', '#ee7a50', '#270d0f'], ['Shopping', '#6fd8d2', '#270d0f'], ['SMS', '#f8ab4e', '#270d0f'], ['WhatsApp', '#8fd0e6', '#270d0f']];
const grupoCanal = (c) => (['Afiliados', 'AppPush', 'Criteo', 'Email', 'Facebook', 'SEM_Branded', 'SEM_NonBranded', 'Shopping', 'SMS', 'WhatsApp'].includes(c) ? c
  : ['WebPush'].includes(c) ? 'Outros CRM' : ['Bing', 'DemandGen', 'Tiktok', 'TikTok', 'Display', 'Mailer'].includes(c) ? 'Outros Growth' : 'Orgânico/Outros');

dash.calc('canal_hora', {
  title: 'Receita por hora e canal (Hoje)',
  description: 'Receita (produto + frete, boleto a 65% e PIX a 75%) dos pedidos de hoje pela hora do pedido, nos 13 grupos de canal de último clique do share (pedido sem clique entra em Orgânico/Outros). Uma linha por hora × grupo, da meia-noite até a hora do pedido mais recente.',
  inputs: ['pedidos_lc'],
  fn: (pedidos_lc) => {
    const ok = pedidos_lc.filter((r) => r.hora != null);
    if (!ok.length) return [];
    const ate = Math.max(...ok.map((r) => r.hora));
    const M = {}; ok.forEach((r) => { const k = r.hora + '|' + grupoCanal(r.canal); M[k] = (M[k] || 0) + r.rec + r.frete; });
    const rows = [];
    for (let h = 0; h <= ate; h++) CANAL_GR.forEach(([g, cor, txt], i) => rows.push({ hora: h, canal: g, ordem: i, receita: M[h + '|' + g] || 0, cor, txt }));
    return rows;
  },
});

dash.calc('share_canais', {
  title: 'Share de receita por canal',
  description: 'Receita last click ÷ receita total em 13 grupos: Afiliados, AppPush, Criteo, Email, Facebook, Orgânico/Outros (Outros e pedidos sem clique), Outros CRM (Web Push), Outros Growth (Bing, Demand Gen, TikTok, Display, Mailer), SEM_Branded, SEM_NonBranded, Shopping, SMS e WhatsApp. Em Hoje e Ontem, pelos pedidos com último clique; no mês, pela planilha de canais.',
  inputs: ['pedidos_lc', 'canais_todos'],
  fn: (pedidos_lc, canais_todos) => {
    /* [grupo, cor, texto sobre a cor] na ordem da legenda */
    const GR = CANAL_GR;
    const DIRETO = ['Afiliados', 'AppPush', 'Criteo', 'Email', 'Facebook', 'SEM_Branded', 'SEM_NonBranded', 'Shopping', 'SMS', 'WhatsApp'];
    const CRM = ['WebPush'], GROWTH = ['Bing', 'DemandGen', 'Tiktok', 'TikTok', 'Display', 'Mailer'];
    const grupo = (c) => (DIRETO.includes(c) ? c : CRM.includes(c) ? 'Outros CRM' : GROWTH.includes(c) ? 'Outros Growth' : 'Orgânico/Outros');
    const R = {}, INC = {};
    const add = (canal, v) => { if (!v) return; const g = grupo(canal); R[g] = (R[g] || 0) + v; if (g !== canal) { const o = INC[g] || (INC[g] = {}); const k = canal || 'Sem clique'; o[k] = (o[k] || 0) + v; } };
    if (pedidos_lc.length) pedidos_lc.forEach((r) => add(r.canal, r.rec + r.frete));
    else canais_todos.filter((r) => r.nivel === 'canal' || (r.nivel === 'grupo' && r.grupo === 'Outros')).forEach((r) => add(r.canal, r.rec));
    const tot = Object.values(R).reduce((s, v) => s + v, 0);
    if (!tot) return [];
    return GR.map(([g, cor, txt], i) => { const o = INC[g]; return { canal: g, ordem: i, receita: R[g] || 0, share: (R[g] || 0) / tot, cor, txt, inclui: o ? 'Inclui: ' + Object.keys(o).sort((a, b) => o[b] - o[a]).join(', ') : null }; });
  },
});

dash.calc('criativos_estoque', {
  title: 'Criativos × estoque',
  description: 'Os 15 anúncios de e-commerce com mais gasto: receita, ROAS e pedidos last click do anúncio, o kit que ele mais vende, estoque disponível desse kit e dias de cobertura no ritmo de venda do kit (todos os canais) no período.',
  inputs: ['meta_ads', 'pedidos_lc', 'lc_agg', 'kits', 'vendas'],
  fn: (meta_ads, pedidos_lc, lc_agg, kits, vendas) => {
    if (!pedidos_lc.length && !lc_agg.length) return [];
    const A = {}; meta_ads.filter((r) => !/clube|install/i.test(r.campanha || '')).forEach((r) => { A[r.anuncio] = (A[r.anuncio] || 0) + r.gasto; });
    const base = fbBase(pedidos_lc, lc_agg);
    /* kits vendidos por dia de cada kit em todos os canais: no dia, dos pedidos; no mês, do ranking de kits ÷ dias do período */
    const vendDia = {};
    if (pedidos_lc.length) pedidos_lc.forEach((r) => { if (r.kit && r.is_bottle === 1 && r.kit_garrafas) vendDia[r.kit] = (vendDia[r.kit] || 0) + r.qtd / r.kit_garrafas; });
    else {
      const dias = vendas.length ? Math.round((Date.parse(vendas[0].fim) - Date.parse(vendas[0].ini)) / 864e5) + 1 : 1;
      kits.forEach((r) => { if (r.kit && r.kit_garrafas) vendDia[r.kit] = r.garrafas / r.kit_garrafas / dias; });
    }
    const totG = Object.values(A).reduce((s, g) => s + g, 0);
    const totR = Object.keys(A).reduce((s, a) => s + (base.ad[a] ? base.ad[a].receita : 0), 0);
    const ref = totG ? totR / totG : null;
    return Object.keys(A).sort((a, b) => A[b] - A[a]).slice(0, 15).map((ad) => {
      const o = base.ad[ad], rec = o ? o.receita : 0;
      const k = base.adKit[ad] || {};
      const top = Object.keys(k).sort((a, b) => k[b].kits - k[a].kits)[0];
      const i = top ? base.kitInfo[top] : null;
      const vend = top && vendDia[top] ? vendDia[top] : null;
      const cob = i && i.estoque_kits != null && vend ? i.estoque_kits / vend : null;
      const alerta = !i ? null : i.estoque_kits != null && i.estoque_kits <= 0 ? 'Esgotado' : cob == null ? null : cob <= 3 ? 'Crítico' : cob < 7 ? 'Atenção' : 'OK';
      return { anuncio: ad, tipo: /^VID/i.test(ad) ? 'Vídeo' : /^EST/i.test(ad) ? 'Estático' : /^CAT/i.test(ad) ? 'Catálogo' : 'Outro', influ: /influ/i.test(ad), gasto: A[ad], receita: rec, roas: A[ad] ? rec / A[ad] : null, roas_ref: ref, cm2_pct: o && rec ? o.cm2 / rec : null, pedidos: o ? o.pedidos : 0, kit: top || null, kit_nome: i ? i.kit_nome : o ? 'Só avulsos' : 'Sem pedidos LC', kits_vendidos: vend, estoque_kits: i ? i.estoque_kits : null, cobertura_dias: cob, alerta };
    });
  },
});

dash.calc('camp_email', {
  title: 'Top 5 campanhas de email',
  description: 'Pedidos e receita (produto + frete) dos pedidos pagos com último clique em Email, por utm_campaign, com o id da campanha no Insider (pelo nome); as 5 de maior receita.',
  inputs: ['pedidos_lc', 'email_lista', 'lc_agg'],
  fn: (pedidos_lc, email_lista, lc_agg) => {
    const ID = new Map(email_lista.map((c) => [String(c.nome).toLowerCase(), c.id]));
    const C = lcBase(pedidos_lc, lc_agg, 'Email').camp;
    return Object.keys(C).map((k) => ({ campanha: k, campaign_id: ID.get(k.toLowerCase()) || null, pedidos: C[k].pedidos, receita: C[k].receita, cm2_pct: C[k].receita ? C[k].cm2 / C[k].receita : null })).sort((a, b) => b.receita - a.receita).slice(0, 5);
  },
});
dash.calc('camp_whats', {
  title: 'Top 5 disparos de WhatsApp',
  description: 'Pedidos e receita (produto + frete) dos pedidos pagos com último clique em WhatsApp, por utm_campaign; entregues do disparo no Insider (pelo nome) e ROAS = receita ÷ (entregues × R$ 0,3991); os 5 de maior receita.',
  inputs: ['pedidos_lc', 'whats_insider', 'lc_agg'],
  fn: (pedidos_lc, whats_insider, lc_agg) => {
    const E = new Map(whats_insider.map((c) => [String(c.campanha).toLowerCase(), c.entregues]));
    const C = lcBase(pedidos_lc, lc_agg, 'WhatsApp').camp;
    return Object.keys(C).map((k) => { const ent = E.get(k.toLowerCase()); const inv = ent ? ent * 0.3991 : null; return { campanha: k, entregues: ent == null ? null : ent, pedidos: C[k].pedidos, receita: C[k].receita, roas: inv ? C[k].receita / inv : null, cm2_pct: C[k].receita ? C[k].cm2 / C[k].receita : null }; }).sort((a, b) => b.receita - a.receita).slice(0, 5);
  },
});

dash.calc('camp_email_full', {
  title: 'Top 5 campanhas de email com envios',
  description: 'As 5 campanhas de email de maior receita last click com entregues e open rate de cada uma no Insider e CTOR = pedidos last click ÷ emails abertos (aberturas do Insider; sem elas, entregues × open rate).',
  inputs: ['camp_email', 'email_c1', 'email_c2', 'email_c3', 'email_c4', 'email_c5'],
  fn: (camp_email, email_c1, email_c2, email_c3, email_c4, email_c5) => {
    const S = new Map([].concat(email_c1, email_c2, email_c3, email_c4, email_c5).map((r) => [String(r.id), r]));
    return camp_email.map((r) => {
      const st = S.get(String(r.campaign_id));
      const ent = st ? (st.entregues != null ? st.entregues : st.enviados) : null, or = st ? st.open_rate : null;
      const ab = st && st.aberturas != null ? st.aberturas : ent != null && or != null ? ent * or : null;
      return { campanha: r.campanha, entregues: ent, open_rate: or, pedidos: r.pedidos, ctor: ab ? r.pedidos / ab : null, receita: r.receita, cm2_pct: r.cm2_pct };
    });
  },
});
dash.calc('whats_resumo', {
  title: 'WhatsApp no período (Insider)',
  description: 'Soma dos disparos de WhatsApp do Insider, com as réguas (mensagens das jornadas do Architect); investimento = entregues × R$ 0,3991 (mensagem que não entrega não é cobrada); entregues comparados com a média diária do mês até ontem.',
  inputs: ['whats_insider', 'whats_insider_mes'],
  fn: (whats_insider, whats_insider_mes) => {
    const CUSTO = 0.3991;
    const s = (rows, k) => rows.reduce((a, r) => a + r[k], 0);
    const env = s(whats_insider, 'enviados'), ent = s(whats_insider, 'entregues');
    const m = whats_insider_mes;
    const nd = m.length ? Math.round((new Date(m[0].fim) - new Date(m[0].ini)) / 864e5) + 1 : null;
    const media = nd ? s(m, 'entregues') / nd : null;
    return [{ enviados: env, entregues: ent, taxa_entrega: env ? ent / env : null, cliques: s(whats_insider, 'cliques'), taxa_clique: ent ? s(whats_insider, 'cliques') / ent : null, conversoes: s(whats_insider, 'conversoes'), investimento: ent * CUSTO, entregues_media_dia: media, var_entregues: media ? ent / media - 1 : null }];
  },
});

dash.calc('whats_roas_dia', {
  title: 'ROAS WhatsApp (dia)',
  description: 'Receita last click do WhatsApp nos pedidos pagos do dia ÷ investimento (entregues × R$ 0,3991).',
  inputs: ['canais_dia', 'whats_resumo'],
  fn: (canais_dia, whats_resumo) => {
    const w = canais_dia.find((r) => r.canal === 'WhatsApp'), r = whats_resumo[0];
    if (!r) return [];
    const rec = w ? w.receita : 0;
    return [{ receita: rec, investimento: r.investimento, roas: r.investimento ? rec / r.investimento : null }];
  },
});

dash.calc('whats_roas_mtd', {
  title: 'ROAS WhatsApp (mês)',
  description: 'Receita last click do WhatsApp no mês (planilha de canais) ÷ investimento (entregues × R$ 0,3991).',
  inputs: ['canais', 'whats_resumo'],
  fn: (canais, whats_resumo) => {
    const w = canais.find((r) => r.canal === 'WhatsApp'), r = whats_resumo[0];
    if (!r) return [];
    const rec = w ? w.receita : 0;
    return [{ receita: rec, investimento: r.investimento, roas: r.investimento ? rec / r.investimento : null }];
  },
});

dash.calc('email_resumo', {
  title: 'Email no período × mês (Insider)',
  description: 'Entregues, entrega, abertura e CTR do Insider no período; entregues contra a média diária do mês até ontem e abertura contra a abertura do mês, em pontos percentuais; CTOR = pedidos last click do Email ÷ emails abertos (entregues × abertura).',
  inputs: ['email_insider', 'email_insider_mes', 'canais'],
  fn: (email_insider, email_insider_mes, canais) => {
    const e = email_insider[0], m = email_insider_mes[0];
    if (!e) return [];
    const nd = m ? Math.round((new Date(m.fim) - new Date(m.ini)) / 864e5) + 1 : null;
    const media = m && nd ? m.entregues / nd : null;
    const ab = e.taxa_abertura == null ? null : e.taxa_abertura / 100, abm = m && m.taxa_abertura != null ? m.taxa_abertura / 100 : null;
    const abertos = ab != null ? e.entregues * ab : null;
    const em = canais.find((r) => r.canal === 'Email'), ped = em ? em.pedidos : null;
    return [{ enviados: e.enviados, entregues: e.entregues, taxa_entrega: e.taxa_entrega == null ? null : e.taxa_entrega / 100, taxa_abertura: ab, ctr: e.ctr == null ? null : e.ctr / 100, entregues_media_dia: media, var_entregues: media ? e.entregues / media - 1 : null, abertura_mes: abm, var_abertura: ab != null && abm != null ? ab - abm : null, abertos, pedidos: ped, ctor: abertos && ped != null ? ped / abertos : null }];
  },
});

dash.calc('push_resumo', {
  title: 'App Push no período × mês (Insider)',
  description: 'Entregues, entrega e abertura (aberturas ÷ entregues) dos pushes do Insider no período, sem os envios das jornadas do Architect; entregues contra a média diária do mês até ontem e abertura contra a abertura do mês, as duas em variação % (a abertura de push é baixa demais para comparar em pontos percentuais); CTOR = pedidos last click do App Push ÷ pushes abertos.',
  inputs: ['push_insider', 'push_insider_mes', 'canais'],
  fn: (push_insider, push_insider_mes, canais) => {
    const e = push_insider[0], m = push_insider_mes[0];
    if (!e) return [];
    const nd = m ? Math.round((new Date(m.fim) - new Date(m.ini)) / 864e5) + 1 : null;
    const media = m && nd ? m.entregues / nd : null;
    const ab = e.entregues ? e.aberturas / e.entregues : null, abm = m && m.entregues ? m.aberturas / m.entregues : null;
    const c = canais.find((r) => r.canal === 'App Push'), ped = c ? c.pedidos : null;
    return [{ enviados: e.enviados, entregues: e.entregues, taxa_entrega: e.enviados ? e.entregues / e.enviados : null, aberturas: e.aberturas, taxa_abertura: ab, entregues_media_dia: media, var_entregues: media ? e.entregues / media - 1 : null, abertura_mes: abm, var_abertura: ab != null && abm ? ab / abm - 1 : null, pedidos: ped, ctor: e.aberturas && ped != null ? ped / e.aberturas : null }];
  },
});

dash.calc('google_canais', {
  title: 'Google por tipo de campanha',
  description: 'Receita last click, meta, investimento e ROAS de Shopping, SEM Branded, SEM Non-Branded e Demand Gen no período, da planilha de canais; YoY nas mesmas datas do ano passado.',
  inputs: ['canais_diario', 'google_lc'],
  fn: (canais_diario, google_lc) => {
    if (!google_lc.length || !canais_diario.length) return [];
    const ini = google_lc[0].ini, fim = google_lc[0].fim;
    const ly = (s) => String(+s.slice(0, 4) - 1) + s.slice(4);
    const N = { Shopping: 'Shopping', SEM_Branded: 'SEM Branded', SEM_NonBranded: 'SEM Non-Branded', DemandGen: 'Demand Gen' };
    const A = {}, Y = {};
    canais_diario.forEach((r) => { if (!N[r.canal]) return; if (r.data >= ini && r.data <= fim) { const o = A[r.canal] || (A[r.canal] = { rec: 0, plan: 0, inv: 0, inv_plan: 0 }); o.rec += r.rec; o.plan += r.rec_plan; o.inv += r.inv; o.inv_plan += r.inv_plan; } if (r.data >= ly(ini) && r.data <= ly(fim)) Y[r.canal] = (Y[r.canal] || 0) + r.rec; });
    const mk = (canal, o, ry) => ({ canal, receita: o.rec, meta: o.plan, ating: o.plan ? o.rec / o.plan : null, invest: o.inv, invest_plan: o.inv_plan, roas: o.inv ? o.rec / o.inv : null, roas_plan: o.inv_plan ? o.plan / o.inv_plan : null, var_yoy: ry ? o.rec / ry - 1 : null });
    const z = { rec: 0, plan: 0, inv: 0, inv_plan: 0 };
    const rows = Object.keys(N).map((c) => mk(N[c], A[c] || z, Y[c] || 0));
    const t = Object.keys(N).reduce((s, c) => { const o = A[c] || z; return { rec: s.rec + o.rec, plan: s.plan + o.plan, inv: s.inv + o.inv, inv_plan: s.inv_plan + o.inv_plan }; }, { ...z });
    rows.push(mk('Total', t, Object.keys(N).reduce((s, c) => s + (Y[c] || 0), 0)));
    return rows;
  },
});

/* Top kits do Google: kits_google já vem somado por grupo (shopping = campanha com Pmax ou Shopping no nome;
   outras = as demais campanhas do Google) e kit. */
const topKitsGoogle = (kits_google, grupo) => kits_google.filter((r) => r.grupo === grupo && r.kit_garrafas)
  .map((r) => ({ kit: r.kit, kit_nome: r.kit_nome, kits: r.garrafas / r.kit_garrafas, pmv: r.garrafas ? r.rec_raw / r.garrafas : null, receita: r.rec + r.frete, cm2_pct: r.rec + r.frete ? (r.cm2 || 0) / (r.rec + r.frete) : null }))
  .sort((a, b) => b.receita - a.receita).slice(0, 5);
dash.calc('kits_gshop', {
  title: 'Top 5 kits em Google Shopping',
  description: 'Kits vendidos (garrafas ÷ garrafas por kit), PMV (receita sem frete ÷ garrafas) e receita em pedidos com último clique no Google em campanhas com Pmax ou Shopping no nome (ou do canal Shopping sem utm_campaign); os 5 de maior receita.',
  inputs: ['kits_google'],
  fn: (kits_google) => topKitsGoogle(kits_google, 'shopping'),
});
dash.calc('kits_goutras', {
  title: 'Top 5 kits nas outras campanhas do Google',
  description: 'Kits vendidos (garrafas ÷ garrafas por kit), PMV (receita sem frete ÷ garrafas) e receita em pedidos com último clique nas campanhas do Google sem Pmax nem Shopping no nome; os 5 de maior receita.',
  inputs: ['kits_google'],
  fn: (kits_google) => topKitsGoogle(kits_google, 'outras'),
});

/* Investimento, atingimento do investimento e ROAS de Ontem e do mês: investimento real e planejado só de Growth + Outros
   (sem CRM), da planilha de canais; YoY nas mesmas datas do ano passado. Em Ontem a receita do ROAS é a do último clique
   ao vivo (a mesma do bloco de receita); no mês, a da planilha. */
dash.calc('invest_resumo', {
  title: 'Investimento e ROAS (Growth + Outros)',
  description: 'Investimento real e planejado de Growth + Outros (sem CRM) da planilha de canais no período, atingimento do investimento (real ÷ planejado), ROAS = receita last click total ÷ esse investimento, ROAS planejado = meta de receita ÷ investimento planejado, e a variação de investimento e ROAS contra as mesmas datas do ano passado.',
  inputs: ['canais_todos', 'canais_dia', 'vendas'],
  fn: (canais_todos, canais_dia, vendas) => {
    if (!canais_todos.length || !vendas.length) return [];
    const umDia = vendas[0].ini === vendas[0].fim;
    const g = canais_todos.filter((r) => r.nivel === 'grupo' && (r.grupo === 'Growth' || r.grupo === 'Outros'));
    const tot = canais_todos.find((r) => r.nivel === 'total') || {};
    const s = (k) => g.reduce((a, r) => a + (r[k] || 0), 0);
    const inv = s('inv'), invp = s('inv_meta'), invy = s('inv_yoy');
    const vivo = umDia ? canais_dia.find((r) => r.canal === 'Total') : null;
    const rec = vivo ? vivo.receita : tot.rec || 0;
    const roas = inv ? rec / inv : null, roasy = invy && tot.rec_yoy ? tot.rec_yoy / invy : null;
    return [{ invest: inv, invest_plan: invp, ating_invest: invp ? inv / invp : null, invest_yoy: invy, var_invest_yoy: invy ? inv / invy - 1 : null, receita: rec, roas, roas_plan: invp ? (tot.rec_meta || 0) / invp : null, roas_yoy: roasy, var_roas_yoy: roas != null && roasy ? roas / roasy - 1 : null }];
  },
});

dash.calc('hora_resumo', {
  title: 'Atingimento até o pedido mais recente',
  description: 'Real e planejado acumulados até o minuto do pedido mais recente de hoje já carregado (planejado proporcional no bloco de 15 minutos em andamento), atingimento (real ÷ planejado) e a diferença em reais.',
  inputs: ['hora'],
  fn: (hora) => {
    const r = hora.filter((q) => q.real_acum != null).pop();
    if (!r) return [];
    return [{ hora: r.hora_real, ate: r.ate, real_acum: r.real_acum, plano_acum: r.plano_ate, ating_acum: r.ating_acum, gap: r.plano_ate != null ? r.real_acum - r.plano_ate : null }];
  },
});

/* Mês até agora (aba Hoje): receita last click e meta do dia 1 até ontem, da planilha de canais, mais o real e o
   planejado de hoje até o minuto do pedido mais recente (os mesmos do atingimento de hoje). */
dash.calc('mtd_agora', {
  title: 'Atingimento do mês até agora',
  description: 'Receita last click do mês até ontem (planilha de canais) + receita de hoje até o pedido mais recente (boleto condition), contra a meta do mês até ontem + o planejado de hoje até o mesmo minuto; atingimento, diferença em reais e meta do mês inteiro.',
  inputs: ['canais_diario', 'hora_resumo'],
  fn: (canais_diario, hora_resumo) => {
    const h = hora_resumo[0];
    if (!h || !canais_diario.length) return [];
    const p = dash.params(), hoje = p.hoje || p.ini, mes = String(hoje).slice(0, 7);
    let rec = 0, plan = 0, planMes = 0;
    canais_diario.forEach((r) => {
      if (r.canal === 'Total' || r.data.slice(0, 7) !== mes) return;
      planMes += r.rec_plan;
      if (r.data < hoje) { rec += r.rec; plan += r.rec_plan; }
    });
    const real = rec + h.real_acum, planejado = plan + (h.plano_acum || 0);
    return [{ ate: h.ate, real, planejado, ating: planejado ? real / planejado : null, gap: real - planejado, meta_mes: planMes, ating_mes: planMes ? real / planMes : null }];
  },
});

/* Faixas de preço: vendas por SKU + categoria do grupo de produto */
dash.loader('faixa_vendas', {
  description: 'Vendas solid do período por SKU × meio de pagamento (páginas de 1.000), somadas por SKU (em Hoje boleto condition: sem SAC/TV*/Vivino, boleto a 65% e PIX a 75%; rec_raw sem o fator) com faixa e grupo de vw_ev_grupo_de_produto e nome e SKU raiz de vw_ev_dim_product (chamadas extras em lotes de 200 SKUs); cada linha leva o período.',
  fn: async ({ answer, args, call }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    const ini = args.filters.find((f) => f.op === 'gte').value, fim = args.filters.find((f) => f.op === 'lte').value;
    const pages = async (first, a, max) => { const out = first.slice(); let last = first, off = 0; while (last.length === 1000 && off < max) { const offs = [1, 2, 3, 4].map((k) => off + 1000 * k).filter((o) => o <= max); off = offs[offs.length - 1]; const res = await Promise.all(offs.map((o) => call('query_dataset', Object.assign({}, a, { offset: o })).then(P))); for (const pg of res) { out.push(...pg); last = pg; if (pg.length < 1000) break; } } return { out, cut: last.length === 1000 }; };
    const pg0 = await pages(P(answer), args, 6000); const out = pg0.out, page = { length: pg0.cut ? 1000 : 0 };
    const skus = [...new Set(out.map((r) => r.sku).filter(Boolean))];
    const cat = new Map(), prod = new Map();
    const lotes = []; for (let i = 0; i < skus.length; i += 200) lotes.push('(' + skus.slice(i, i + 200).join(',') + ')');
    await Promise.all(lotes.map(async (lst) => {
      const [gs, ps] = await Promise.all([
        call('query_dataset', { dataset: 'vw_ev_grupo_de_produto', select: ['sku', 'categoria', 'grupo_de_produto'], filters: [{ column: 'sku', op: 'in', value: lst }], limit: 1000 }).then(P),
        call('query_dataset', { dataset: 'vw_ev_dim_product', select: ['sku', 'name', 'sku_root'], filters: [{ column: 'sku', op: 'in', value: lst }], limit: 1000 }).then(P),
      ]);
      gs.forEach((g) => cat.set(String(g.sku), g)); ps.forEach((p) => prod.set(String(p.sku), p));
    }));
    const BC = (args.filters || []).some((f) => f.column === 'is_paid' && f.value === '(0,1)'); const FT = (pm) => (!BC ? 1 : /boleto/i.test(pm || '') ? 0.65 : /pix/i.test(pm || '') ? 0.75 : 1); const EXC = (r) => BC && (String(r.payment_method || '') === 'sac' || /^TV/i.test(String(r.voucher_code || '')) || /^BRI/.test(String(r.order_increment_id || '')) || String(r.marketplace_provider || '') === 'vivino');
    const SA = {}; out.filter((r) => !EXC(r)).forEach((r) => { const f = FT(r.payment_method); const o = SA[r.sku] || (SA[r.sku] = { sku: r.sku, rec: 0, frete: 0, cm2: 0, qtd: 0, rec_raw: 0 }); o.rec += (+r.rec || 0) * f; o.frete += (+r.frete || 0) * f; o.cm2 += (+r.cm2 || 0) * f; o.qtd += +r.qtd || 0; o.rec_raw += +r.rec || 0; });
    return { columns: ['ini', 'fim', 'sku', 'nome', 'sku_root', 'categoria', 'grupo', 'rec', 'frete', 'cm2', 'qtd', 'rec_raw'], cut: page.length === 1000, boleto_condition: BC, rows: Object.values(SA).map((r) => { const g = cat.get(String(r.sku)) || {}, p = prod.get(String(r.sku)) || {}; return { ini, fim, sku: r.sku, nome: p.name || null, sku_root: p.sku_root || null, categoria: g.categoria || null, grupo: g.grupo_de_produto || null, rec: r.rec, frete: r.frete, cm2: r.cm2, qtd: r.qtd, rec_raw: r.rec_raw }; }) };
  },
});
dash.loader('plano_cat', {
  description: 'Aba Acompanhamento Categorias do Plano de Vendas do mês em linhas: SKU raiz (estratégicos), categoria, grupo, garrafas planejadas (PLANO FINAL) e receita planejada (RECEITA TARGET); números pt-BR viram números.',
  fn: ({ answer }) => {
    let t = answer; if (typeof t === 'string') t = JSON.parse(t); if (t && Array.isArray(t.content)) t = JSON.parse(t.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (t && t.error) throw new Error(JSON.stringify(t.error).slice(0, 300));
    const num = (x) => { const v = +String(x == null ? '' : x).replace(/R\$|\s/g, '').replace(/\./g, '').replace(',', '.'); return isFinite(v) ? v : 0; };
    return { columns: ['sku_root', 'categoria', 'grupo', 'garrafas_plano', 'receita_plano'], rows: ((t && t.values) || []).filter((r) => r[1] && r[3]).map((r) => ({ sku_root: String(r[0] || '').replace(/\D/g, '') || null, categoria: String(r[1]).trim(), grupo: String(r[3]).trim(), garrafas_plano: num(r[5]), receita_plano: num(r[7]) })) };
  },
});
dash.loader('plano_diario', {
  description: 'Aba 6. Diarização do Plano de Vendas do mês em linhas: data e participação acumulada da meta de receita.',
  fn: ({ answer }) => {
    let t = answer; if (typeof t === 'string') t = JSON.parse(t); if (t && Array.isArray(t.content)) t = JSON.parse(t.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (t && t.error) throw new Error(JSON.stringify(t.error).slice(0, 300));
    const pct = (x) => { const v = +String(x == null ? '' : x).replace('%', '').replace(/\./g, '').replace(',', '.'); return isFinite(v) ? v / 100 : null; };
    return { columns: ['data', 'share_acum'], rows: ((t && t.values) || []).map((r) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(r[0] || '').trim()); return m ? { data: m[3] + '-' + m[2] + '-' + m[1], share_acum: pct(r[3]) } : null; }).filter(Boolean) };
  },
});

dash.calc('faixas', {
  title: 'Faixas de preço: real × planejado',
  description: 'Receita (produto + frete) e garrafas do período por faixa contra o planejado do mês × participação da diarização no período (acumulada no fim menos a do dia anterior ao início); sem diarização do mês na planilha, usa a curva da meta last click diária da planilha de canais.',
  inputs: ['faixa_vendas', 'plano_cat', 'plano_diario', 'canais_diario'],
  fn: (faixa_vendas, plano_cat, plano_diario, canais_diario) => {
    if (!faixa_vendas.length || !plano_cat.length) return [];
    const ORD = ['0 - 30', '30 - 50', '50 - 100', 'Acima de 100', 'Outros'];
    const norm = (c) => { const k = String(c || '').trim().toLowerCase(); return ORD.find((o) => o.toLowerCase() === k) || 'Outros'; };
    const ini = faixa_vendas[0].ini, fim = faixa_vendas[0].fim, mes = fim.slice(0, 7);
    const sh = new Map(plano_diario.filter((r) => r.data.slice(0, 7) === mes).map((r) => [r.data, r.share_acum]));
    let share, linear = false;
    if (sh.size) {
      const prev = [...sh.keys()].filter((d) => d < ini).sort().pop();
      share = (sh.get(fim) || 0) - (prev ? sh.get(prev) : 0);
    } else {
      /* diarização do mês ainda não está na planilha: usa a curva da meta last click diária da planilha de canais */
      linear = true;
      const d = canais_diario.filter((r) => r.canal !== 'Total' && r.data.slice(0, 7) === mes);
      const tot = d.reduce((a, r) => a + r.rec_plan, 0), per = d.filter((r) => r.data >= ini && r.data <= fim).reduce((a, r) => a + r.rec_plan, 0);
      if (tot) share = per / tot;
      else { const [y, m] = mes.split('-').map(Number); share = (Math.round((new Date(fim) - new Date(ini)) / 864e5) + 1) / new Date(y, m, 0).getDate(); }
    }
    const R = {}, V = {}, PR = {}, PV = {};
    faixa_vendas.forEach((r) => { const f = norm(r.categoria); R[f] = (R[f] || 0) + r.rec + r.frete; V[f] = (V[f] || 0) + r.qtd; });
    plano_cat.forEach((r) => { const f = norm(r.categoria); PR[f] = (PR[f] || 0) + r.receita_plano * share; PV[f] = (PV[f] || 0) + r.garrafas_plano * share; });
    const mk = (faixa, r, v, pr, pv) => ({ faixa, receita: r, receita_plan: pr, ating: pr ? r / pr : null, gap: r - pr, volume: v, volume_plan: pv, ating_vol: pv ? v / pv : null, gap_vol: v - pv, share_plano: share, plano_linear: linear });
    const rows = ORD.map((f) => mk(f, R[f] || 0, V[f] || 0, PR[f] || 0, PV[f] || 0));
    rows.push(mk('Total', rows.reduce((s, r) => s + r.receita, 0), rows.reduce((s, r) => s + r.volume, 0), rows.reduce((s, r) => s + r.receita_plan, 0), rows.reduce((s, r) => s + r.volume_plan, 0)));
    return rows;
  },
});


dash.loader('email_lista', {
  description: 'Campanhas de email do Insider (duas páginas de 100, as mais recentes) em linhas: id, nome e início.',
  fn: async ({ answer, args, call }) => {
    const U = (x) => { if (typeof x === 'string') { try { return U(JSON.parse(x)); } catch (e) { return x; } } if (x && Array.isArray(x.content)) return U(x.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (x && x.structuredContent) return U(x.structuredContent); if (x && typeof x.result === 'string') return Object.assign({}, x, { result: U(x.result) }); return x; };
    const list = (a) => { const t = U(a); const r = (t && t.result) || t; if (r && r.error) throw new Error(JSON.stringify(r).slice(0, 300)); return (r && r.data) || []; };
    const all = list(answer).concat(list(await call('list_email_campaigns', Object.assign({}, args, { page: 2 }))));
    return { columns: ['id', 'nome', 'inicio'], rows: all.map((c) => ({ id: c.id, nome: c.name, inicio: c.startTime })) };
  },
});
[1, 2, 3, 4, 5].forEach((n) => dash.loader('email_c' + n, {
  description: 'Resumo de uma campanha de email do Insider (summary) em uma linha: enviados e open rate.',
  fn: ({ answer, args }) => {
    const U = (x) => { if (typeof x === 'string') { try { return U(JSON.parse(x)); } catch (e) { return x; } } if (x && Array.isArray(x.content)) return U(x.content.filter((b) => b.type === 'text').map((b) => b.text).join('')); if (x && x.structuredContent) return U(x.structuredContent); if (x && typeof x.result === 'string') return Object.assign({}, x, { result: U(x.result) }); return x; };
    const t = U(answer); const r = (t && t.result) || t;
    if (r && r.error) throw new Error(JSON.stringify(r).slice(0, 300));
    const s = r && r.data && r.data.summary;
    if (!s) return { columns: ['id', 'enviados', 'open_rate'], rows: [] };
    return { columns: ['id', 'enviados', 'open_rate'], rows: [{ id: String(args.campaign_id), enviados: +s.sent || 0, open_rate: s.openRate == null ? null : +s.openRate / 100 }] };
  },
}));

dash.calc('sku_top', {
  title: 'Top 5 SKUs por faixa de preço',
  description: 'Os 5 SKUs de maior receita (produto + frete) em cada faixa no período, com share na receita total, garrafas, PMV (receita sem frete ÷ garrafas), CM2 % (CM2 ÷ receita com frete), estoque vendável do SKU no Magento (dim stock, total Evino salable stock) e cobertura = estoque ÷ garrafas vendidas por dia no período (Esgotado com estoque zerado, Crítico até 3 dias, Atenção abaixo de 7).',
  inputs: ['faixa_vendas', 'estoque_sku'],
  fn: (faixa_vendas, estoque_sku) => {
    const EST = new Map(estoque_sku.map((r) => [String(r.sku).replace(/^0+/, ''), r.estoque]));
    const dias = faixa_vendas.length ? Math.round((Date.parse(faixa_vendas[0].fim) - Date.parse(faixa_vendas[0].ini)) / 864e5) + 1 : 1;
    const comEstoque = estoque_sku.length > 0;
    const ORD = ['0 - 30', '30 - 50', '50 - 100', 'Acima de 100', 'Outros'];
    const norm = (c) => { const k = String(c || '').trim().toLowerCase(); return ORD.find((o) => o.toLowerCase() === k) || 'Outros'; };
    const tot = faixa_vendas.reduce((s, r) => s + r.rec + r.frete, 0);
    const out = [];
    ORD.forEach((f) => {
      faixa_vendas.filter((r) => norm(r.categoria) === f).sort((a, b) => b.rec + b.frete - (a.rec + a.frete)).slice(0, 5).forEach((r, i) => {
        const rf = r.rec + r.frete;
        const est = comEstoque ? (EST.get(String(r.sku).replace(/^0+/, '')) || 0) : null;
        const porDia = r.qtd / dias, cob = est != null && porDia > 0 ? est / porDia : null;
        const alerta = est == null ? null : est <= 0 ? 'Esgotado' : cob == null ? 'OK' : cob <= 3 ? 'Crítico' : cob < 7 ? 'Atenção' : 'OK';
        out.push({ pos: i + 1, sku: r.sku, nome: r.nome || r.sku, faixa: f, receita: rf, share: tot ? rf / tot : null, garrafas: r.qtd, pmv: r.qtd ? (r.rec_raw != null ? r.rec_raw : r.rec) / r.qtd : null, cm2_pct: rf ? r.cm2 / rf : null, estoque: est, cobertura_dias: cob, alerta });
      });
    });
    return out;
  },
});

dash.calc('plano_gap', {
  title: 'Linhas do plano mais devendo',
  description: 'Real (produto + frete) e planejado do período por linha do Plano de Vendas: grupo de produto para os clusters e SKU raiz para os estratégicos; planejado = receita do mês × participação do período (a mesma das faixas). As 5 linhas com maior diferença negativa.',
  inputs: ['faixa_vendas', 'plano_cat', 'faixas'],
  fn: (faixa_vendas, plano_cat, faixas) => {
    if (!faixas.length || !plano_cat.length) return [];
    const share = faixas[0].share_plano;
    const n = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const R = {}, V = {};
    faixa_vendas.forEach((r) => { const k = /estrat/i.test(n(r.grupo)) ? 'R:' + String(r.sku_root || r.sku).replace(/\D/g, '') : 'G:' + n(r.grupo); R[k] = (R[k] || 0) + r.rec + r.frete; V[k] = (V[k] || 0) + r.qtd; });
    return plano_cat.filter((p) => p.receita_plano > 0).map((p) => {
      const k = p.sku_root ? 'R:' + p.sku_root : 'G:' + n(p.grupo);
      const pl = p.receita_plano * share, re = R[k] || 0;
      return { linha: p.grupo, faixa: p.categoria, tipo: p.sku_root ? 'Estratégico' : 'Cluster', receita: re, receita_plan: pl, ating: pl ? re / pl : null, gap: re - pl, garrafas: V[k] || 0, garrafas_plan: p.garrafas_plano * share };
    }).sort((a, b) => a.gap - b.gap).slice(0, 5);
  },
});

dash.calc('fb_campanhas', {
  title: 'Melhores campanhas do Facebook',
  description: 'Receita (produto + frete), pedidos e novos clientes dos pedidos pagos com último clique no Facebook por utm_campaign, com o gasto no Meta Ads do grupo de anúncios de mesmo nome (o utm_campaign dos links é o nome do conjunto; sem conjunto com esse nome, a campanha de mesmo nome) e ROAS = receita ÷ gasto; as 10 de maior receita. Nomes comparados sem maiúsculas, espaços e sinais. utm_campaign que vem com o id numérico do conjunto ou da campanha entra na linha do conjunto (ou da campanha, se ela tiver mais de um conjunto com gasto), sem repetir o gasto.',
  inputs: ['pedidos_lc', 'meta_ads', 'lc_agg'],
  fn: (pedidos_lc, meta_ads, lc_agg) => {
    const nk = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const GS = {}, GC = {}, NOME = {}, porId = {}, conjDaCamp = {};
    meta_ads.forEach((r) => {
      const s = nk(r.conjunto), c = nk(r.campanha);
      if (s) { GS[s] = (GS[s] || 0) + r.gasto; NOME[s] = r.conjunto; }
      if (c) { GC[c] = (GC[c] || 0) + r.gasto; NOME[c] = NOME[c] || r.campanha; }
      if (r.conjunto_id && r.conjunto) porId[r.conjunto_id] = r.conjunto;
      if (r.campanha_id && r.campanha) { const o = conjDaCamp[r.campanha_id] || (conjDaCamp[r.campanha_id] = { nome: r.campanha, conj: new Set() }); if (r.conjunto && r.gasto > 0) o.conj.add(r.conjunto); }
    });
    /* utm_campaign com id numérico: vira o nome do conjunto (ou da campanha; se a campanha tem um conjunto só com gasto, o dele) */
    const nomeDe = (k) => {
      if (!/^\d+$/.test(k)) return k;
      if (porId[k]) return porId[k];
      const c = conjDaCamp[k]; if (!c) return k;
      return c.conj.size === 1 ? [...c.conj][0] : c.nome;
    };
    const gasto = (k) => { const n = nk(k); return GS[n] != null ? GS[n] : GC[n] != null ? GC[n] : null; };
    const base = fbBase(pedidos_lc, lc_agg).camp, C = {};
    /* junta as linhas que caem no mesmo conjunto (o nome e o id dele), sem diferenciar maiúsculas */
    Object.keys(base).forEach((k) => {
      const nome = nomeDe(k), n = nk(nome) || nome, o = C[n] || (C[n] = { campanha: NOME[n] || nome, receita: 0, cm2: 0, pedidos: 0, novos: 0 });
      o.receita += base[k].receita; o.cm2 += base[k].cm2 || 0; o.pedidos += base[k].pedidos; o.novos += base[k].novos;
    });
    return Object.values(C).map((o) => { const g = gasto(o.campanha) || null; return { campanha: o.campanha, canal: 'Facebook', gasto: g, receita: o.receita, roas: g ? o.receita / g : null, cm2_pct: o.receita ? o.cm2 / o.receita : null, pedidos: o.pedidos, novos: o.novos }; }).sort((a, b) => b.receita - a.receita).slice(0, 10);
  },
});


/* Pedido × SKU com o canal de último clique: base do CM2 por canal e da pirâmide de faixas por grupo de canal */
dash.loader('canal_sku', {
  description: 'Pedidos lidos pedido × SKU × kit em cada dia do período (páginas de 1.000, até 6 chamadas ao mesmo tempo), cruzados com o último clique do mesmo dia (vw_ev_last_click_pedido) com a faixa do SKU (vw_ev_grupo_de_produto) e com nome e garrafas do kit (vw_ev_dim_product_bundle), em lotes de 200, somados por canal × SKU × kit. Ontem e mês: pedidos pagos. Hoje (is_paid em 0,1): boleto condition, sem SAC, televendas TV*, ItaúShop BRI* e Vivino, receita, frete e CM2 de boleto a 65% e PIX a 75%.',
  fn: async ({ answer, args, call }) => {
    const P = (a) => { let t = a; if (t && typeof t === 'object' && !Array.isArray(t)) { if (Array.isArray(t.content)) t = t.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'); else if (Array.isArray(t.rows)) return t.rows; } if (Array.isArray(t)) return t; t = String(t == null ? '' : t); if (/^\s*ERRO/.test(t)) throw new Error(t.slice(0, 400)); if (/INCOMPLETO/.test(t)) throw new Error(t.slice(0, 400)); const m = /(^|\n)\s*(\[\s*[\{\]])/.exec(t); if (!m) throw new Error('Resposta sem linhas: ' + t.slice(0, 300)); return JSON.parse(t.slice(m.index + m[1].length)); };
    const BC = (args.filters || []).some((f) => f.column === 'is_paid' && f.value === '(0,1)');
    const FT = (pm) => (!BC ? 1 : /boleto/i.test(pm || '') ? 0.65 : /pix/i.test(pm || '') ? 0.75 : 1);
    const EXC = (r) => BC && (String(r.payment_method || '') === 'sac' || /^TV/i.test(String(r.voucher_code || '')) || /^BRI/.test(String(r.order_increment_id || '')) || String(r.marketplace_provider || '') === 'vivino');
    const gte = args.filters.filter((f) => f.column === 'created_at_datetime' && f.op === 'gte').map((f) => f.value).sort();
    const ini = gte[0], fim = gte[gte.length - 1];
    const dias = []; for (let d = new Date(ini + 'T12:00:00Z'); d.toISOString().slice(0, 10) <= fim && dias.length < 62; d.setUTCDate(d.getUTCDate() + 1)) dias.push(d.toISOString().slice(0, 10));
    const tentar = async (fn) => { try { return await fn(); } catch (e) { await new Promise((ok) => setTimeout(ok, 1500)); return fn(); } };
    const dia = (a, d) => Object.assign({}, a, { filters: a.filters.filter((f) => f.column !== 'created_at_datetime').concat([{ column: 'created_at_datetime', op: 'gte', value: d }, { column: 'created_at_datetime', op: 'lte', value: d }]) });
    const todas = async (a, first) => { const out = []; let pg = first || (await tentar(async () => P(await call('query_dataset', a)))); out.push(...pg); let off = 0; while (pg.length === 1000 && off < 30000) { off += 1000; const o = off; pg = await tentar(async () => P(await call('query_dataset', Object.assign({}, a, { offset: o })))); out.push(...pg); } return out; };
    const pool = async (tarefas, n) => { const res = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < tarefas.length) { const t = tarefas[i++]; res.push(await t()); } })); return res; };
    const tarefas = [];
    dias.forEach((d) => {
      tarefas.push(async () => ({ tipo: 'f', rows: await todas(dia(args, d), d === fim ? P(answer) : null) }));
      tarefas.push(async () => ({ tipo: 'l', rows: await todas({ dataset: 'vw_ev_last_click_pedido', select: ['order_increment_id', 'channel'], filters: [{ column: 'created_at', op: 'gte', value: d }, { column: 'created_at', op: 'lte', value: d }], order: 'order_increment_id.asc', limit: 1000 }) }));
    });
    const res = await pool(tarefas, 6);
    const strip = (id) => { const m = /^(.+[0-9])R[0-9]+$/.exec(id || ''); return m ? m[1] : id; };
    const ch = new Map(); res.filter((x) => x.tipo === 'l').forEach((x) => x.rows.forEach((r) => ch.set(r.order_increment_id, r.channel)));
    const A = new Map(), ped = {};
    res.filter((x) => x.tipo === 'f').forEach((x) => x.rows.forEach((r) => {
      if (EXC(r)) return;
      const id = r.order_increment_id; const c = ch.get(id) || ch.get(strip(id)) || 'Sem canal'; const f = FT(r.payment_method);
      const k = c + '|' + r.sku + '|' + (r.fk_bundle_product || ''); let o = A.get(k); if (!o) { o = { canal: c, sku: r.sku, kit: r.fk_bundle_product || null, is_bottle: +r.is_bottle || 0, rec: 0, frete: 0, cm2: 0, qtd: 0 }; A.set(k, o); }
      o.rec += (+r.r || 0) * f; o.frete += (+r.s || 0) * f; o.cm2 += (+r.c || 0) * f; o.qtd += +r.q || 0;
    }));
    const skus = [...new Set([...A.values()].map((o) => o.sku).filter(Boolean))];
    const lotes = []; for (let i = 0; i < skus.length; i += 200) lotes.push('(' + skus.slice(i, i + 200).join(',') + ')');
    const cat = new Map();
    (await pool(lotes.map((l) => async () => tentar(async () => P(await call('query_dataset', { dataset: 'vw_ev_grupo_de_produto', select: ['sku', 'categoria'], filters: [{ column: 'sku', op: 'in', value: l }], limit: 1000 })))), 6)).forEach((rs) => rs.forEach((g) => cat.set(String(g.sku), g.categoria)));
    const kits = [...new Set([...A.values()].map((o) => o.kit).filter(Boolean))];
    const kl = []; for (let i = 0; i < kits.length; i += 200) kl.push('(' + kits.slice(i, i + 200).join(',') + ')');
    const KD = new Map();
    (await pool(kl.map((l) => async () => tentar(async () => P(await call('query_dataset', { dataset: 'vw_ev_dim_product_bundle', select: ['sku', 'name', 'number_bottles'], filters: [{ column: 'sku', op: 'in', value: l }], limit: 1000 })))), 6)).forEach((rs) => rs.forEach((k) => KD.set(String(k.sku), k)));
    return { columns: ['canal', 'sku', 'categoria', 'kit', 'kit_nome', 'kit_garrafas', 'is_bottle', 'rec', 'frete', 'cm2', 'qtd'], boleto_condition: BC, rows: [...A.values()].map((o) => { const k = KD.get(String(o.kit)) || {}; return Object.assign({ categoria: cat.get(String(o.sku)) || null, kit_nome: k.name ? String(k.name).replace(/[*\t]+/g, ' ').trim() : null, kit_garrafas: k.number_bottles == null ? null : +k.number_bottles }, o); }) };
  },
});

dash.calc('piramide', {
  title: 'Faixas de preço por grupo de canal',
  description: 'Receita (produto + frete) e garrafas por faixa de preço (categoria de vw_ev_grupo_de_produto) dentro de cada grupo de canal de último clique: Growth (mídia paga), CRM (App Push, Email, SMS, Web Push, WhatsApp) e Outros/Orgânico (o resto, inclusive sem clique); share = participação da faixa no grupo.',
  inputs: ['canal_sku'],
  fn: (canal_sku) => {
    if (!canal_sku.length) return [];
    const GROW = new Set(['Display', 'Mailer', 'Facebook', 'Criteo', 'Shopping', 'SEM_NonBranded', 'SEM_Branded', 'Afiliados', 'Bing', 'DemandGen', 'Tiktok']);
    const CRM = new Set(['AppPush', 'Email', 'SMS', 'WebPush', 'WhatsApp']);
    const grp = (c) => (GROW.has(c) ? 'Growth' : CRM.has(c) ? 'CRM' : 'Outros/Orgânico');
    const ORD = ['0 - 30', '30 - 50', '50 - 100', 'Acima de 100', 'Outros'];
    const norm = (c) => { const k = String(c || '').trim().toLowerCase(); return ORD.find((o) => o.toLowerCase() === k) || 'Outros'; };
    const M = {};
    canal_sku.forEach((r) => { const k = grp(r.canal) + '|' + norm(r.categoria); const o = M[k] || (M[k] = { receita: 0, volume: 0 }); o.receita += r.rec + r.frete; o.volume += r.qtd; });
    const rows = [];
    ['Growth', 'CRM', 'Outros/Orgânico'].forEach((g) => {
      const tr = ORD.reduce((s, f) => s + ((M[g + '|' + f] || {}).receita || 0), 0), tv = ORD.reduce((s, f) => s + ((M[g + '|' + f] || {}).volume || 0), 0);
      ORD.forEach((f) => { const o = M[g + '|' + f] || { receita: 0, volume: 0 }; rows.push({ grupo: g, faixa: f, receita: o.receita, volume: o.volume, share_receita: tr ? o.receita / tr : null, share_volume: tv ? o.volume / tv : null, receita_grupo: tr, volume_grupo: tv }); });
    });
    return rows;
  },
});

dash.calc('canais_todos', {
  title: 'Todos os canais',
  description: 'Como a tabela Todos os canais do Monitoramento de Canais: receita last click, meta, share da receita realizado e da meta (meta do canal ÷ meta total), investimento, meta de investimento e ROAS por canal e por grupo (Growth, CRM, Outros) somados da planilha nas datas do período; Receita e Invest YoY nas datas do ano anterior. pendente = algum dia do período com investimento real em branco e meta de investimento acima de zero.',
  inputs: ['canais_diario', 'vendas', 'vendas_yoy'],
  fn: (canais_diario, vendas, vendas_yoy) => {
    if (!canais_diario.length || !vendas.length) return [];
    const GR = [['Growth', ['Display', 'Mailer', 'Facebook', 'Criteo', 'Shopping', 'SEM_NonBranded', 'SEM_Branded', 'Afiliados', 'Bing', 'DemandGen', 'Tiktok']], ['CRM', ['AppPush', 'Email', 'SMS', 'WebPush', 'WhatsApp']], ['Outros', ['Outros']]];
    const SHOW = { Tiktok: 'TikTok' };
    const ini = vendas[0].ini, fim = vendas[0].fim, iy = vendas_yoy.length ? vendas_yoy[0].ini : null, fy = vendas_yoy.length ? vendas_yoy[0].fim : null;
    const A = {}, Y = {}, PEN = {};
    const z = () => ({ rec: 0, plan: 0, inv: 0, invp: 0 });
    canais_diario.forEach((r) => {
      if (r.canal === 'Total') return;
      if (r.data >= ini && r.data <= fim) { const o = A[r.canal] || (A[r.canal] = z()); o.rec += r.rec; o.plan += r.rec_plan; o.inv += r.inv; o.invp += r.inv_plan; if (r.inv_vazio && r.inv_plan > 0) PEN[r.canal] = true; }
      if (iy && r.data >= iy && r.data <= fy) { const o = Y[r.canal] || (Y[r.canal] = z()); o.rec += r.rec; o.inv += r.inv; }
    });
    const sum = (src, keys) => keys.reduce((a, k) => { const o = src[k] || z(); return { rec: a.rec + o.rec, plan: a.plan + o.plan, inv: a.inv + o.inv, invp: a.invp + o.invp }; }, z());
    const all = GR.flatMap((g) => g[1]);
    const T = sum(A, all);
    const mk = (nivel, grupo, canal, keys) => {
      const a = sum(A, keys), y = sum(Y, keys);
      return { nivel, grupo, canal, chaves: keys.join(','), rec: a.rec, rec_meta: a.plan, ating: a.plan ? a.rec / a.plan : null, share: T.rec ? a.rec / T.rec : null, share_meta: T.plan ? a.plan / T.plan : null, inv: a.inv, inv_meta: a.invp, inv_ating: a.invp ? a.inv / a.invp : null, roas: a.inv ? a.rec / a.inv : null, roas_meta: a.invp ? a.plan / a.invp : null, roas_pp: a.inv && a.invp ? a.rec / a.inv - a.plan / a.invp : null, rec_yoy: y.rec, var_yoy: y.rec ? a.rec / y.rec - 1 : null, inv_yoy: y.inv, var_inv_yoy: y.inv ? a.inv / y.inv - 1 : null, pendente: keys.length === 1 && !!PEN[keys[0]] };
    };
    const rows = [];
    GR.forEach(([g, kids]) => { rows.push(mk('grupo', g, g, kids)); if (g !== 'Outros') kids.forEach((k) => rows.push(mk('canal', g, SHOW[k] || k, [k]))); });
    rows.push(mk('total', 'Total', 'Total', all));
    return rows;
  },
});

dash.calc('kits_grupo', {
  title: 'Top 5 kits por grupo de canal',
  description: 'Os 5 kits com mais receita (produto + frete) em cada grupo de canal de último clique (Growth, CRM, Outros/Orgânico), com kits vendidos (garrafas ÷ garrafas por kit) e share na receita do grupo.',
  inputs: ['canal_sku'],
  fn: (canal_sku) => {
    if (!canal_sku.length) return [];
    const GROW = new Set(['Display', 'Mailer', 'Facebook', 'Criteo', 'Shopping', 'SEM_NonBranded', 'SEM_Branded', 'Afiliados', 'Bing', 'DemandGen', 'Tiktok']);
    const CRM = new Set(['AppPush', 'Email', 'SMS', 'WebPush', 'WhatsApp']);
    const grp = (c) => (GROW.has(c) ? 'Growth' : CRM.has(c) ? 'CRM' : 'Outros/Orgânico');
    const K = {}, T = {};
    canal_sku.forEach((r) => {
      const g = grp(r.canal); T[g] = (T[g] || 0) + r.rec + r.frete;
      if (!r.kit) return;
      const k = g + '|' + r.kit; const o = K[k] || (K[k] = { grupo: g, kit: r.kit, kit_nome: r.kit_nome, kit_garrafas: r.kit_garrafas, receita: 0, garrafas: 0 });
      o.receita += r.rec + r.frete; if (r.is_bottle === 1) o.garrafas += r.qtd;
    });
    const out = [];
    ['Growth', 'CRM', 'Outros/Orgânico'].forEach((g) => Object.values(K).filter((o) => o.grupo === g).sort((a, b) => b.receita - a.receita).slice(0, 5).forEach((o, i) => out.push({ grupo: g, pos: i + 1, kit: o.kit, kit_nome: o.kit_nome || o.kit, receita: o.receita, kits_vendidos: o.kit_garrafas ? o.garrafas / o.kit_garrafas : null, share: T[g] ? o.receita / T[g] : null })));
    return out;
  },
});

/* ---------- Cupons e regras de desconto ---------- */
/* dono da regra = prefixo entre colchetes do nome no Magento ([POC], [CRM], [PAR]…); sem regra = "Sem cupom" */
const donoRegra = (r) => { if (!r) return 'Sem cupom'; const m = /^\s*\[([A-Za-z]+)\]/.exec(r); return m ? m[1].toUpperCase() : 'Outros'; };
const DONO_NOME = { POC: 'POC (Promo/Comercial)', CRM: 'CRM', PAR: 'Parcerias', EXT: 'Influenciadores/Externo', SAC: 'SAC', BRD: 'Branding', CLU: 'Clube', RHU: 'RH', BIZDEV: 'BizDev', 'Sem cupom': 'Sem cupom', Outros: 'Outros' };
dash.calc('cupons_resumo', {
  title: 'Cupons no período',
  description: 'Receita (produto + frete) com e sem regra de desconto, share da receita com cupom, desconto concedido (discount_amount) e desconto médio = desconto ÷ (receita sem frete + desconto) nos pedidos com cupom, CM2 % com e sem cupom, ticket médio com e sem cupom (receita ÷ pedidos) e quantas regras foram usadas. Mesmo recorte de pedidos da receita (Hoje: boleto condition).',
  inputs: ['cupons'],
  fn: (cupons) => {
    if (!cupons.length) return [];
    const com = cupons.filter((r) => r.regra), sem = cupons.filter((r) => !r.regra);
    const s = (rows, k) => rows.reduce((a, r) => a + r[k], 0);
    const recCom = s(com, 'rec') + s(com, 'frete'), recSem = s(sem, 'rec') + s(sem, 'frete'), tot = recCom + recSem;
    const desc = s(com, 'desconto');
    return [{ receita_com: recCom, receita_sem: recSem, share_com: tot ? recCom / tot : null, desconto: desc, desconto_pct: s(com, 'rec') + desc ? desc / (s(com, 'rec') + desc) : null,
      cm2_com: recCom ? s(com, 'cm2') / recCom : null, cm2_sem: recSem ? s(sem, 'cm2') / recSem : null, pedidos_com: s(com, 'pedidos'), regras: com.length,
      ticket_com: s(com, 'pedidos') ? recCom / s(com, 'pedidos') : null, ticket_sem: s(sem, 'pedidos') ? recSem / s(sem, 'pedidos') : null }];
  },
});
dash.calc('cupons_dono', {
  title: 'Receita por dono da regra de desconto',
  description: 'Share da receita (produto + frete) por dono da regra, pelo prefixo do nome no Magento ([POC], [CRM], [PAR], [EXT], [SAC], [BRD]); pedidos sem regra = Sem cupom.',
  inputs: ['cupons'],
  fn: (cupons) => {
    const D = {}; cupons.forEach((r) => { const d = donoRegra(r.regra); const o = D[d] || (D[d] = { receita: 0, desconto: 0, pedidos: 0 }); o.receita += r.rec + r.frete; o.desconto += r.desconto; o.pedidos += r.pedidos; });
    const tot = Object.values(D).reduce((a, o) => a + o.receita, 0);
    if (!tot) return [];
    const ORD = ['Sem cupom', 'POC', 'CRM', 'PAR', 'EXT', 'SAC', 'BRD', 'CLU', 'RHU', 'BIZDEV', 'Outros'];
    return Object.keys(D).sort((a, b) => (ORD.indexOf(a) < 0 ? 99 : ORD.indexOf(a)) - (ORD.indexOf(b) < 0 ? 99 : ORD.indexOf(b))).map((d) => ({ dono: d, nome: DONO_NOME[d] || d, receita: D[d].receita, share: D[d].receita / tot, desconto: D[d].desconto, pedidos: D[d].pedidos }));
  },
});
dash.calc('cupons_top', {
  title: 'Top 10 regras de desconto',
  description: 'As 10 regras de desconto com mais receita (produto + frete) no período: dono, código mais usado (ou quantos códigos únicos), pedidos, receita, share da receita total, desconto médio = desconto ÷ (receita sem frete + desconto), CM2 % e ticket.',
  inputs: ['cupons'],
  fn: (cupons) => {
    const tot = cupons.reduce((a, r) => a + r.rec + r.frete, 0);
    return cupons.filter((r) => r.regra).map((r) => {
      const rf = r.rec + r.frete;
      return { regra: r.regra.replace(/^\s*\[[A-Za-z]+\]\s*/, ''), dono: donoRegra(r.regra), codigo: r.codigos > 3 ? r.codigos + ' códigos' : r.codigo_top, pedidos: r.pedidos, receita: rf, share: tot ? rf / tot : null,
        desconto_pct: r.rec + r.desconto ? r.desconto / (r.rec + r.desconto) : null, cm2_pct: rf ? r.cm2 / rf : null, ticket: r.pedidos ? rf / r.pedidos : null };
    }).sort((a, b) => b.receita - a.receita).slice(0, 15);
  },
});

/* ---------- Conversão e funil (Tannat) ---------- */
const PLAT_NOME = { app: 'App', 'web-mobile': 'Site mobile', web: 'Site desktop' };
const platNome = (r) => { const p = String(r.plataforma || '').toLowerCase(), l = String(r.loja || '').toUpperCase(); if (p === 'android' || (p === 'app' && l === 'ANDROID')) return 'App Android'; if (p === 'ios' || (p === 'app' && l === 'IOS')) return 'App iOS'; if (p === 'app') return 'App (outros)'; return PLAT_NOME[p] || 'Outros'; };
const PLAT_ORD = ['App Android', 'App iOS', 'App (outros)', 'Site mobile', 'Site desktop', 'Outros'];
const funilTotais = (rows) => { const t = { sessoes: 0, pdp: 0, carrinho: 0, pedido: 0, bounce: 0 }; rows.forEach((r) => { Object.keys(t).forEach((k) => { t[k] += r[k] || 0; }); }); return t; };
dash.calc('funil', {
  title: 'Funil do site e do app (Tannat)',
  description: 'Sessões Evino sem bots (Tannat, vw_tannat_sessao_dia_v2) no período: sessões, que viram produto (PDP), que adicionaram ao carrinho e com pedido; taxa de cada etapa sobre as sessões e sobre a etapa anterior. Conversão = sessões com pedido ÷ sessões. Em Hoje e Ontem, a conversão também contra o mês até ontem.',
  inputs: ['tannat_funil', 'tannat_funil_mes'],
  fn: (tannat_funil, tannat_funil_mes) => {
    if (!tannat_funil.length) return [];
    const t = funilTotais(tannat_funil), m = funilTotais(tannat_funil_mes);
    const conv = t.sessoes ? t.pedido / t.sessoes : null, convMes = m.sessoes ? m.pedido / m.sessoes : null;
    const passos = [['Sessões', t.sessoes], ['Viram produto', t.pdp], ['Adicionaram ao carrinho', t.carrinho], ['Fizeram pedido', t.pedido]];
    return passos.map(([etapa, n], i) => ({ etapa, sessoes: n, pct_total: t.sessoes ? n / t.sessoes : null, pct_anterior: i && passos[i - 1][1] ? n / passos[i - 1][1] : null, conversao: conv, conversao_mes: convMes, var_conversao_pp: conv != null && convMes != null ? conv - convMes : null, bounce: t.sessoes ? t.bounce / t.sessoes : null }));
  },
});
dash.calc('funil_plataforma', {
  title: 'Sessões, conversão e receita por plataforma',
  description: 'Por plataforma (app Android, app iOS, site mobile, site desktop) e total. Sessões, share das sessões, conversão (sessões com pedido ÷ sessões) e bounce vêm da Tannat (Evino, sem bots). Receita (produto + frete), share da receita, pedidos e ticket vêm do Magento pela plataforma do pedido, no mesmo recorte da receita do dash (Hoje: boleto condition). A conversão de cada plataforma é colorida contra a conversão total.',
  inputs: ['tannat_funil', 'receita_plataforma'],
  fn: (tannat_funil, receita_plataforma) => {
    const Z = () => ({ sessoes: 0, pdp: 0, carrinho: 0, pedido: 0, bounce: 0, rec: 0, pedidos: 0 });
    const P = {}, T = Z();
    const add = (r, ks) => { const k = platNome(r); const o = P[k] || (P[k] = Z()); ks.forEach(([dst, src]) => { const v = typeof src === 'function' ? src(r) : r[src] || 0; o[dst] += v; T[dst] += v; }); };
    tannat_funil.forEach((r) => add(r, [['sessoes', 'sessoes'], ['pdp', 'pdp'], ['carrinho', 'carrinho'], ['pedido', 'pedido'], ['bounce', 'bounce']]));
    receita_plataforma.forEach((r) => add(r, [['rec', (x) => (x.rec || 0) + (x.frete || 0)], ['pedidos', 'pedidos']]));
    if (!T.sessoes && !T.rec) return [];
    const convTot = T.sessoes ? T.pedido / T.sessoes : null;
    const linha = (nome, o) => ({ plataforma: nome, sessoes: o.sessoes, share: T.sessoes ? o.sessoes / T.sessoes : null, conversao: o.sessoes ? o.pedido / o.sessoes : null, conv_ref: convTot, bounce: o.sessoes ? o.bounce / o.sessoes : null,
      receita: o.rec, share_receita: T.rec ? o.rec / T.rec : null, pedidos: o.pedidos, ticket: o.pedidos ? o.rec / o.pedidos : null });
    const rows = Object.keys(P).sort((a, b) => PLAT_ORD.indexOf(a) - PLAT_ORD.indexOf(b)).map((k) => linha(k, P[k]));
    return rows.concat(Object.assign(linha('Total', T), { canal: 'Total', conv_ref: null }));
  },
});
