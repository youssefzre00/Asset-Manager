import * as XLSX from "xlsx";

export async function parseExcel<T>(file: File): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const json = XLSX.utils.sheet_to_json<T>(worksheet, { defval: "" });
        resolve(json);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

const _norm = (s: string) =>
  s.toLowerCase().trim().replace(/[\s_\-]+/g, "");

export function getField(
  row: Record<string, unknown>,
  ...candidates: string[]
): unknown {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const cn = _norm(candidate);
    const match = keys.find((k) => _norm(k) === cn);
    if (match !== undefined && row[match] !== "" && row[match] !== undefined) {
      return row[match];
    }
  }
  return undefined;
}

export function exportExcel<T extends Record<string, unknown>>(
  data: T[],
  filename: string
) {
  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}
