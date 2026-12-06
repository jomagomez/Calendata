"use strict";
// Lectura de los paquetes anuales (AAAA.zip con bases SQLite) en el propio navegador.

const BASES = { "basefcc.db": "Tipo1", "baseurb.db": "Tipo2", "basemix.db": "Tipo3",
  "basecld.db": "Tipo4", "baseval.db": "Tipo5", "base60.db": "Tipo6" };

// --- ZIP ---
async function inflar(datos) {
  if (typeof DecompressionStream === "undefined") throw new Error("El navegador es demasiado antiguo para leer el paquete.");
  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

async function leerZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fin = bytes.length - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error("El archivo no es un ZIP válido.");
  const archivos = {};
  let p = v.getUint32(fin + 16, true);
  for (let n = v.getUint16(fin + 10, true); n > 0; n--) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("El ZIP está dañado.");
    const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), inicio = v.getUint32(p + 42, true);
    const largo = v.getUint16(p + 28, true);
    const nombre = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + largo)).split(/[\\/]/).pop().toLowerCase();
    p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!BASES[nombre]) continue;
    const desde = inicio + 30 + v.getUint16(inicio + 26, true) + v.getUint16(inicio + 28, true);
    const datos = bytes.subarray(desde, desde + tam);
    if (metodo !== 0 && metodo !== 8) throw new Error("Compresión del ZIP no admitida.");
    archivos[nombre] = metodo === 8 ? await inflar(datos) : datos;
  }
  return archivos;
}

// --- SQLite (solo lectura de tablas sencillas) ---
function abrirSqlite(bytes) {
  if (new TextDecoder().decode(bytes.subarray(0, 15)) !== "SQLite format 3") throw new Error("Base de datos no válida.");
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tamPagina = v.getUint16(16) === 1 ? 65536 : v.getUint16(16);
  const util = tamPagina - bytes[20];
  if (v.getUint32(56) > 1) throw new Error("Codificación de la base no admitida.");

  function varint(p) {
    let n = 0;
    for (let i = 0; i < 8; i++) {
      const b = bytes[p++];
      n = n * 128 + (b & 127);
      if (b < 128) return [n, p];
    }
    return [n * 256 + bytes[p++], p];
  }

  function valor(tipo, p) {
    if (tipo >= 12) {
      const largo = (tipo - 12) >> 1;
      return [tipo % 2 ? new TextDecoder().decode(bytes.subarray(p, p + largo)) : null, largo];
    }
    switch (tipo) {
      case 1: return [v.getInt8(p), 1];
      case 2: return [v.getInt16(p), 2];
      case 3: return [(v.getInt16(p) << 8) | bytes[p + 2], 3];
      case 4: return [v.getInt32(p), 4];
      case 5: return [v.getInt16(p) * 2 ** 32 + v.getUint32(p + 2), 6];
      case 6: return [Number(v.getBigInt64(p)), 8];
      case 7: return [v.getFloat64(p), 8];
      case 9: return [1, 0];
      case 8: return [0, 0];
      default: return [null, 0];
    }
  }

  function* filas(pagina, nivel = 0) {
    if (nivel > 20) throw new Error("Base de datos dañada.");
    const base = (pagina - 1) * tamPagina;
    const cab = base + (pagina === 1 ? 100 : 0);
    const tipo = bytes[cab], celdas = v.getUint16(cab + 3);
    if (tipo !== 5 && tipo !== 13) throw new Error("Base de datos dañada.");
    const punteros = cab + (tipo === 5 ? 12 : 8);
    for (let i = 0; i < celdas; i++) {
      let p = base + v.getUint16(punteros + 2 * i);
      if (tipo === 5) { yield* filas(v.getUint32(p), nivel + 1); continue; }
      let largo, finCab, t;
      [largo, p] = varint(p);
      let rowid;
      [rowid, p] = varint(p);
      if (largo > util - 35) throw new Error("Registro demasiado grande.");
      const inicio = p;
      [finCab, p] = varint(p);
      finCab += inicio;
      let d = finCab;
      const fila = [];
      fila.rowid = rowid;
      while (p < finCab) {
        [t, p] = varint(p);
        const [dato, ocupa] = valor(t, d);
        fila.push(dato);
        d += ocupa;
      }
      yield fila;
    }
    if (tipo === 5) yield* filas(v.getUint32(cab + 8), nivel + 1);
  }

  const tablas = {};
  for (const [tipo, nombre, , raiz, sql] of filas(1)) {
    if (tipo === "table") tablas[nombre] = { raiz, columnas: columnasDe(sql || "") };
  }
  // Cada fila como objeto { columna: valor }, con los nombres en minúsculas
  return nombre => {
    const t = tablas[nombre];
    if (!t) return [];
    return [...filas(t.raiz)].map(fila => {
      const obj = {};
      t.columnas.forEach(({ nombre: c, esRowid }, i) => { obj[c] = esRowid ? fila.rowid : fila[i] ?? null; });
      return obj;
    });
  };
}

// Nombres de columna de un CREATE TABLE, en su orden. Una columna "INTEGER PRIMARY KEY"
// no se guarda en la fila: su valor es el rowid.
function columnasDe(sql) {
  const cuerpo = sql.slice(sql.indexOf("(") + 1, sql.lastIndexOf(")"));
  const partes = [];
  let nivel = 0, actual = "", comilla = null;
  for (const c of cuerpo) {
    if (comilla) { if (c === comilla) comilla = null; }
    else if (`"'\`[`.includes(c)) comilla = c === "[" ? "]" : c;
    else if (c === "(") nivel++;
    else if (c === ")") nivel--;
    else if (c === "," && !nivel) { partes.push(actual); actual = ""; continue; }
    actual += c;
  }
  partes.push(actual);
  return partes.map(s => s.trim())
    .filter(s => s && !/^(constraint|primary|unique|check|foreign)\b/i.test(s))
    .map(s => {
      const m = /^("([^"]*)"|\[([^\]]*)\]|`([^`]*)`|'([^']*)'|(\S+))\s*(.*)$/s.exec(s);
      const nombre = (m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6]).toLowerCase();
      const resto = m[7];
      return { nombre, esRowid: /^integer\b/i.test(resto) && /\bprimary\s+key\b/i.test(resto) && !/\bdesc\b/i.test(resto) };
    });
}

// Devuelve { Tipo1: { 1: [12 listas de días] ... } ... }, igual que datos.js
async function leerPaquete(bytes, anio) {
  const archivos = await leerZip(bytes);
  const faltan = Object.keys(BASES).filter(b => !archivos[b]);
  if (faltan.length) throw new Error("El paquete no contiene todas las bases requeridas.\nFaltan: " + faltan.join(", "));
  const meses = MESES.map(m => m.toLowerCase());
  const resultado = {};
  for (const [archivo, id] of Object.entries(BASES)) {
    const tabla = abrirSqlite(archivos[archivo]);
    resultado[id] = {};
    for (let n = 1; n <= 7; n++) {
      const dias = meses.map(() => new Set());
      const filasTurno = tabla("Turno " + n);
      if (filasTurno.length && !["dia", "mes", "color"].every(c => c in filasTurno[0])) {
        throw new Error(`La tabla «Turno ${n}» de ${archivo} no tiene las columnas dia, mes y color.`);
      }
      for (const { dia, mes, color } of filasTurno) {
        const [nombre, a] = String(mes).trim().split(/\s+/);
        if (Number(color) === 1 && a === String(anio) && meses.includes(nombre)) dias[meses.indexOf(nombre)].add(Number(dia));
      }
      if (dias.some(s => s.size)) resultado[id][n] = dias.map(s => [...s].sort((x, y) => x - y));
    }
    if (!Object.keys(resultado[id]).length) throw new Error(`El paquete ${anio} no tiene datos en ${archivo}.`);
  }
  return resultado;
}
