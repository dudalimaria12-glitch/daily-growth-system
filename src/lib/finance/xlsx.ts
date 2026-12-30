/** Leitor mínimo de .xlsx para o navegador (um .xlsx é um zip de XML): devolve as células de cada aba como texto. */

const MAX_XML = 20_000_000;

async function unzip(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("zip inválido");
  const count = view.getUint16(end + 10, true);
  let p = view.getUint32(end + 16, true);
  const files = new Map<string, () => Promise<string>>();
  for (let i = 0; i < count && view.getUint32(p, true) === 0x02014b50; i++) {
    const method = view.getUint16(p + 10, true);
    const size = view.getUint32(p + 20, true);
    const full = view.getUint32(p + 24, true);
    const nameLen = view.getUint16(p + 28, true);
    const local = view.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
    files.set(name, async () => {
      if (full > MAX_XML) throw new Error("arquivo grande demais");
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const blob = new Blob([bytes.subarray(start, start + size)]);
      if (method === 0) return blob.text();
      return new Response(blob.stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    });
    p += 46 + nameLen + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return files;
}

const all = (node: Document | Element, tag: string) => [...node.getElementsByTagNameNS("*", tag)];

function columnIndex(ref: string) {
  let n = 0;
  for (const c of ref.replace(/\d/g, "")) n = n * 26 + c.charCodeAt(0) - 64;
  return n - 1;
}

export async function readXlsx(buffer: ArrayBuffer): Promise<string[][][]> {
  const files = await unzip(buffer);
  const parse = async (name: string) => new DOMParser().parseFromString((await files.get(name)?.()) ?? "<x/>", "application/xml");
  // Texto fonético (rPh) não faz parte do valor.
  const text = (el: Element) =>
    all(el, "t")
      .filter((t) => t.parentElement?.localName !== "rPh")
      .map((t) => t.textContent ?? "")
      .join("");
  const shared = all(await parse("xl/sharedStrings.xml"), "si").map(text);
  const names = [...files.keys()].filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const sheets: string[][][] = [];
  for (const name of names) {
    const rows: string[][] = [];
    for (const row of all(await parse(name), "row")) {
      const cells: string[] = [];
      for (const c of all(row, "c")) {
        const type = c.getAttribute("t");
        const v = all(c, "v")[0]?.textContent ?? "";
        const ref = c.getAttribute("r");
        const at = ref ? columnIndex(ref) : cells.length;
        if (at < 0 || at > 200) continue;
        while (cells.length < at) cells.push("");
        cells[at] = (type === "s" ? (shared[Number(v)] ?? "") : type === "inlineStr" ? text(c) : v).trim();
      }
      if (cells.some(Boolean)) rows.push(cells);
    }
    if (rows.length) sheets.push(rows);
  }
  return sheets;
}
