export type Exercise = {
  id: string;
  name: string;
  link: string;
  descript?: string;
};

const SPREADSHEET_ID = "15ekf0MeyGrzlSBgNuldwNjjDR_X5h9ZVLPjLbhwqODY";
const SHEET_NAME = "Exercise";

const GVIZ_URL =
  `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?` +
  `tqx=out:json&sheet=${encodeURIComponent(SHEET_NAME)}`;

function parseGviz(text: string) {
  const jsonStr = text.substring(
    text.indexOf("{"),
    text.lastIndexOf("}") + 1
  );
  return JSON.parse(jsonStr);
}

export async function fetchExercises(): Promise<Exercise[]> {
  const res = await fetch(GVIZ_URL);
  if (!res.ok) throw new Error("Failed to fetch exercises");

  const rawText = await res.text();
  const data = parseGviz(rawText);

  const rows: any[] = data.table.rows ?? [];

  // Parse rows -> Exercise (theo cột A,B,C,D)
  const parsed = rows
    .map((r: any): Exercise | null => {
      const cells = r.c ?? [];
      const id = (cells[0]?.v ?? "").toString().trim();
      const name = (cells[1]?.v ?? "").toString().trim();
      const link = (cells[2]?.v ?? "").toString().trim();
      const descriptRaw = (cells[3]?.v ?? "").toString().trim();

      if (!id && !name && !link && !descriptRaw) return null; // bỏ dòng trống
      return {
        id,
        name,
        link,
        descript: descriptRaw || undefined,
      };
    })
    .filter((x): x is Exercise => !!x);

  // ✅ Nếu dòng đầu là header (id/name/link/descript) thì bỏ nó
  const first = parsed[0];
  const looksLikeHeader =
    first &&
    first.id.toLowerCase() === "id" &&
    first.name.toLowerCase() === "name" &&
    first.link.toLowerCase() === "link";

  const out = (looksLikeHeader ? parsed.slice(1) : parsed).filter(
    (x) => x.id && x.name && x.link
  );

  return out;
}
