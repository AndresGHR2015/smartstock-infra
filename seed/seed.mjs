// Carga de datos de demo para SmartStock en Kubernetes.
// Uso: node seed/seed.mjs [--dry-run]   (requiere kubectl apuntando al clúster y
//      port-forward de svc/web en GRAPHQL_URL, por defecto http://smartstock.local/graphql)
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { products, suppliers } from './catalog.mjs';

const NS = process.env.NAMESPACE || 'smartstock';
const GRAPHQL = process.env.GRAPHQL_URL || 'http://smartstock.local/graphql';
const DAYS = 30;
const DRY = process.argv.includes('--dry-run');

// RNG determinista para que la carga sea reproducible.
let seed = 20261130;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = (min, max) => min + Math.floor(rnd() * (max - min + 1));

function psql(deploy, user, db, sql) {
  return execFileSync('kubectl', ['-n', NS, 'exec', '-i', `deploy/${deploy}`, '--',
    'psql', '-v', 'ON_ERROR_STOP=1', '-q', '-t', '-A', '-U', user, '-d', db], { input: sql, encoding: 'utf8' });
}
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

// ---- 1. Plan de ventas (30 días, horario comercial, más venta fin de semana) ----
const now = new Date();
const sales = [];
// Estado final buscado: algunos productos críticos (bajo umbral), otros en atención y el resto sano.
const CRITICAL = new Set(['SKU-001','SKU-006','SKU-008','SKU-011','SKU-014','SKU-021','SKU-028']);
const ATTENTION = new Set(['SKU-002','SKU-015','SKU-018','SKU-026','SKU-029']);
const plan = products.map((p) => {
  const mine = [];
  for (let d = DAYS - 1; d >= 0; d--) {
    const day = new Date(now); day.setDate(now.getDate() - d);
    const weekend = [0, 5, 6].includes(day.getDay()) ? 1.35 : 0.9;
    let units = Math.round(p.daily * weekend * (0.5 + rnd()));
    while (units > 0) {
      const qty = Math.min(units, pick(1, Math.max(1, Math.ceil(p.daily))));
      units -= qty;
      const ts = new Date(day);
      const hourLimit = d === 0 ? Math.max(9, now.getHours() - 1) : 21;
      ts.setHours(pick(9, hourLimit), pick(0, 59), pick(0, 59), 0);
      if (ts > now) ts.setTime(now.getTime() - pick(60, 3600) * 1000);
      mine.push({ saleId: randomUUID(), sku: p.sku, quantity: qty, ts });
    }
  }
  const sold = mine.reduce((a, x) => a + x.quantity, 0);
  const final = CRITICAL.has(p.sku) ? Math.max(2, Math.round(p.threshold * (0.3 + rnd() * 0.4)))
    : ATTENTION.has(p.sku) ? Math.round(p.threshold * (1.1 + rnd() * 0.3))
    : Math.round(p.threshold * (2 + rnd() * 2));
  sales.push(...mine);
  p.stock = sold + final;   // stock inicial hace 30 días
  return { ...p, final, sold };
});
sales.sort((a, b) => a.ts - b.ts);

console.log('SKU      inicial vendido final umbral estado');
for (const p of plan) {
  const st = p.final <= p.threshold ? 'CRITICO' : p.final * 2 <= p.threshold * 3 ? 'atención' : 'ok';
  console.log(`${p.sku}  ${String(p.stock).padStart(5)} ${String(p.sold).padStart(7)} ${String(p.final).padStart(5)} ${String(p.threshold).padStart(6)}  ${st}`);
}
console.log(`Ventas a crear: ${sales.length}`);
if (DRY) process.exit(0);

// ---- 2. Inventario: catálogo ----
console.log('\n[1/5] Inventario: catálogo');
psql('inventory-db', 'inventory', 'inventory',
  `INSERT INTO products (sku,name,stock,threshold) VALUES\n` +
  products.map((p) => `(${q(p.sku)},${q(p.name)},${p.stock},${p.threshold})`).join(',\n') +
  `\nON CONFLICT (sku) DO UPDATE SET name=EXCLUDED.name, stock=EXCLUDED.stock, threshold=EXCLUDED.threshold;`);

// ---- 3. Compras: proveedores y cotizaciones (CLP) ----
console.log('[2/5] Compras: proveedores y cotizaciones');
const quotes = [];
for (const p of products) {
  // Cada producto lo cotizan 3 de los 4 proveedores.
  const skip = pick(0, suppliers.length - 1);
  suppliers.forEach((s, i) => {
    if (i === skip) return;
    const price = Math.round((p.price * s.priceFactor * (0.95 + rnd() * 0.1)) / 10) * 10;
    const min = Math.max(6, Math.round((p.threshold * s.minFactor) / 6) * 6);
    quotes.push(`(${q(`quote-${p.sku.toLowerCase()}-${s.id.slice(-1)}`)},${q(s.id)},${q(p.sku)},${price},'CLP',${s.lead + pick(0, 2)},${min})`);
  });
}
psql('compras-db', 'compras', 'compras', `
INSERT INTO suppliers (id,name) VALUES ${suppliers.map((s) => `(${q(s.id)},${q(s.name)})`).join(',')}
ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name;
DELETE FROM quotations WHERE id IN ('quote-a','quote-b','quote-c');
INSERT INTO quotations (id,supplier_id,sku,unit_price,currency,lead_time_days,minimum_quantity) VALUES
${quotes.join(',\n')}
ON CONFLICT (id) DO UPDATE SET unit_price=EXCLUDED.unit_price, currency=EXCLUDED.currency,
  lead_time_days=EXCLUDED.lead_time_days, minimum_quantity=EXCLUDED.minimum_quantity;`);

// ---- 4. Ventas por GraphQL (flujo real: Ventas -> gRPC Inventario -> Kafka -> Compras) ----
console.log(`[3/5] Ventas: creando ${sales.length} por GraphQL`);
const mutation = 'mutation($i: CreateSaleInput!){ createSale(input:$i){ outcome } }';
let done = 0, failed = 0;
// Secuencial por SKU para respetar el orden de descuento de stock; en paralelo entre SKUs.
const bySku = Object.groupBy(sales, (s) => s.sku);
await Promise.all(Object.values(bySku).map(async (list) => {
  for (const s of list) {
    const r = await fetch(GRAPHQL, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: mutation, variables: { i: { saleId: s.saleId, sku: s.sku, quantity: s.quantity } } }) });
    const j = await r.json();
    if (j.data?.createSale?.outcome !== 'ACCEPTED') failed++;
    if (++done % 100 === 0) console.log(`  ${done}/${sales.length}`);
    // Esperar a que la venta se procese antes de la siguiente del mismo SKU.
    for (let k = 0; k < 40; k++) {
      const st = await fetch(GRAPHQL, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: `{ sale(id:"${s.saleId}"){ status } }` }) }).then((x) => x.json());
      if (st.data?.sale?.status && st.data.sale.status !== 'PENDING') break;
      await new Promise((res) => setTimeout(res, 150));
    }
  }
}));
console.log(`  listas: ${done}, rechazadas al crear: ${failed}`);

// ---- 5. Fechas históricas en Ventas y en las necesidades de Compras ----
console.log('[4/5] Ventas: repartiendo fechas en los últimos 30 días');
const values = sales.map((s) => `(${q(s.saleId)},${q(s.ts.toISOString())}::timestamptz)`).join(',\n');
psql('sales-db', 'sales', 'sales', `UPDATE sales SET created_at=v.ts, last_attempt=v.ts
FROM (VALUES ${values}) v(id,ts) WHERE sales.sale_id = convert_to(v.id,'UTF8');`);

console.log('[5/5] Compras: fechando necesidades de reposición según su venta');
await new Promise((res) => setTimeout(res, 5000)); // dejar que Kafka entregue los últimos eventos
psql('compras-db', 'compras', 'compras', `UPDATE replenishment_needs n SET occurred_at=v.ts
FROM (VALUES ${values}) v(id,ts) WHERE n.sale_id = v.id;`);
console.log(psql('compras-db', 'compras', 'compras', 'SELECT count(*) || \' necesidades de reposición\' FROM replenishment_needs;').trim());
console.log('Listo.');
