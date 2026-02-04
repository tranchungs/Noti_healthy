// lib/expertSchedule.ts
const SPREADSHEET_ID = "15ekf0MeyGrzlSBgNuldwNjjDR_X5h9ZVLPjLbhwqODY";
const SHEET_NAME = "ExpertSchedule";

const GVIZ_URL =
  `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?` +
  `tqx=out:json&sheet=${encodeURIComponent(SHEET_NAME)}`;

function parseGviz(text: string) {
  const jsonStr = text.substring(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return JSON.parse(jsonStr);
}

function cell(row: any, idx: number) {
  const v = row?.c?.[idx]?.v;
  return v === null || v === undefined ? "" : String(v).trim();
}
function num(row: any, idx: number) {
  const n = Number(cell(row, idx));
  return Number.isFinite(n) ? n : 0;
}
function bool(row: any, idx: number) {
  const t = cell(row, idx).toLowerCase();
  return t === "true" || t === "1" || t === "yes";
}

// Sheet cột:
// A planId, B planName, C planDesc, D hour, E minute, F exerciseId, G enabled
export type ExpertPlan = { planId: string; name: string; desc: string };
export type ExpertPlanItem = {
  planId: string;
  hour: number;
  minute: number;
  exerciseId: string;
  enabled: boolean;
};

export async function fetchExpertPlans(): Promise<ExpertPlan[]> {
  const res = await fetch(GVIZ_URL);
  if (!res.ok) throw new Error("Failed to fetch expert plans");
  const rawText = await res.text();
  const data = parseGviz(rawText);

  const rows: any[] = data?.table?.rows ?? [];
  const map = new Map<string, ExpertPlan>();

  for (const r of rows) {
    const planId = cell(r, 0);
    if (!planId) continue;
    if (!map.has(planId)) {
      map.set(planId, {
        planId,
        name: cell(r, 1) || planId,
        desc: cell(r, 2),
      });
    }
  }
  return [...map.values()];
}

export async function fetchExpertPlanItems(planId: string): Promise<ExpertPlanItem[]> {
  const res = await fetch(GVIZ_URL);
  if (!res.ok) throw new Error("Failed to fetch expert plan items");
  const rawText = await res.text();
  const data = parseGviz(rawText);

  const rows: any[] = data?.table?.rows ?? [];
  const out: ExpertPlanItem[] = [];

  for (const r of rows) {
    const pid = cell(r, 0);
    if (pid !== planId) continue;

    const hour = num(r, 3);
    const minute = num(r, 4);
    const exerciseId = cell(r, 5);
    const enabled = bool(r, 6);

    if (!exerciseId) continue;
    out.push({ planId: pid, hour, minute, exerciseId, enabled });
  }

  out.sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute));
  return out;
}