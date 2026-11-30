// Catálogo de demo: almacén / distribuidora de barrio en Chile.
// stock = stock inicial, threshold = umbral de reposición, daily = venta diaria promedio (unidades),
// price = precio de referencia en CLP para las cotizaciones de proveedores.
export const products = [
  { sku: 'SKU-001', name: 'Arroz grado 1 Tucapel 1 kg',          stock: 160, threshold: 40, daily: 4.5, price: 1290 },
  { sku: 'SKU-002', name: 'Aceite maravilla Belmont 1 L',         stock: 90,  threshold: 30, daily: 2.6, price: 2490 },
  { sku: 'SKU-003', name: 'Azúcar Iansa 1 kg',                    stock: 140, threshold: 35, daily: 3.0, price: 1190 },
  { sku: 'SKU-004', name: 'Fideos spaghetti Carozzi 400 g',       stock: 220, threshold: 50, daily: 4.0, price: 890 },
  { sku: 'SKU-005', name: 'Harina sin polvos Selecta 1 kg',       stock: 70,  threshold: 25, daily: 2.4, price: 1090 },
  { sku: 'SKU-006', name: 'Leche entera Colún 1 L',               stock: 150, threshold: 60, daily: 6.0, price: 1150 },
  { sku: 'SKU-007', name: 'Té Supremo 100 bolsitas',              stock: 45,  threshold: 15, daily: 1.0, price: 2990 },
  { sku: 'SKU-008', name: 'Café instantáneo Nescafé Tradición 170 g', stock: 38, threshold: 12, daily: 1.1, price: 5990 },
  { sku: 'SKU-009', name: 'Atún lomitos en aceite Van Camps 160 g', stock: 120, threshold: 30, daily: 2.2, price: 1690 },
  { sku: 'SKU-010', name: 'Porotos tórtola Wasil 1 kg',           stock: 55,  threshold: 15, daily: 0.8, price: 2590 },
  { sku: 'SKU-011', name: 'Bebida Coca-Cola 3 L',                 stock: 110, threshold: 40, daily: 5.2, price: 2890 },
  { sku: 'SKU-012', name: 'Agua mineral Cachantun 1,6 L',         stock: 130, threshold: 36, daily: 3.0, price: 990 },
  { sku: 'SKU-013', name: 'Jugo en polvo Zuko naranja 20 g',      stock: 300, threshold: 80, daily: 6.5, price: 290 },
  { sku: 'SKU-014', name: 'Cerveza Cristal lata 470 cc',          stock: 240, threshold: 72, daily: 9.0, price: 990 },
  { sku: 'SKU-015', name: 'Galletas Tritón vainilla 126 g',       stock: 95,  threshold: 30, daily: 3.6, price: 790 },
  { sku: 'SKU-016', name: 'Papas fritas Lay\'s clásicas 250 g',   stock: 60,  threshold: 20, daily: 1.6, price: 2690 },
  { sku: 'SKU-017', name: 'Chocolate Sahne-Nuss 160 g',           stock: 48,  threshold: 15, daily: 1.0, price: 2990 },
  { sku: 'SKU-018', name: 'Detergente líquido Omo 3 L',           stock: 36,  threshold: 12, daily: 1.0, price: 8990 },
  { sku: 'SKU-019', name: 'Cloro Clorinda 2 L',                   stock: 70,  threshold: 20, daily: 1.3, price: 1490 },
  { sku: 'SKU-020', name: 'Lavalozas Quix limón 750 ml',          stock: 80,  threshold: 24, daily: 2.4, price: 1890 },
  { sku: 'SKU-021', name: 'Papel higiénico Confort 12 rollos',    stock: 50,  threshold: 18, daily: 1.4, price: 6490 },
  { sku: 'SKU-022', name: 'Toalla de papel Nova 2 rollos',        stock: 75,  threshold: 20, daily: 1.1, price: 2290 },
  { sku: 'SKU-023', name: 'Shampoo Ballerina 750 ml',             stock: 40,  threshold: 10, daily: 0.6, price: 3490 },
  { sku: 'SKU-024', name: 'Jabón Lux 3 unidades',                 stock: 65,  threshold: 18, daily: 1.0, price: 1990 },
  { sku: 'SKU-025', name: 'Pasta dental Colgate Total 12 90 g',   stock: 58,  threshold: 15, daily: 0.9, price: 2590 },
  { sku: 'SKU-026', name: 'Pan de molde Ideal blanco 750 g',      stock: 60,  threshold: 25, daily: 2.5, price: 2790 },
  { sku: 'SKU-027', name: 'Mantequilla Soprole 250 g',            stock: 45,  threshold: 15, daily: 1.4, price: 2690 },
  { sku: 'SKU-028', name: 'Huevos blancos bandeja 30 un.',        stock: 40,  threshold: 12, daily: 1.6, price: 6990 },
  { sku: 'SKU-029', name: 'Comida perro Master Dog adulto 3 kg',  stock: 30,  threshold: 8,  daily: 0.5, price: 9990 },
  { sku: 'SKU-030', name: 'Pilas Duracell AA 4 un.',              stock: 35,  threshold: 10, daily: 0.4, price: 4990 },
];

// Proveedores ficticios.
export const suppliers = [
  { id: 'supplier-a', name: 'Distribuidora Andina Ltda.',      priceFactor: 0.78, lead: 2,  minFactor: 0.4 },
  { id: 'supplier-b', name: 'Comercial del Pacífico SpA',     priceFactor: 0.70, lead: 5,  minFactor: 1.0 },
  { id: 'supplier-c', name: 'Mayorista Los Robles S.A.',      priceFactor: 0.64, lead: 10, minFactor: 2.5 },
  { id: 'supplier-d', name: 'Importadora Austral Ltda.',      priceFactor: 0.73, lead: 4,  minFactor: 0.8 },
];
