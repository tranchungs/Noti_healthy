// lib/applyExpertPlan.ts
import { ExpertPlanItem } from "@/lib/expertSchedule";
import { cancelScheduled, ensureNotificationPermission, scheduleDailyAtTime } from "@/lib/notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_KEY = "workoutSchedules_v1";

type ReminderItem = {
  id: string;
  hour: number;
  minute: number;
  exerciseId: string;
  exerciseName: string;
  enabled: boolean;
  notificationId?: string | null;
};

function makeId(planId: string, hour: number, minute: number, exerciseId: string) {
  return `${planId}_${String(hour).padStart(2,"0")}${String(minute).padStart(2,"0")}_${exerciseId}`;
}

function fmtTime(h: number, m: number) {
  return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`;
}

export async function applyExpertPlanReplace(args: {
  planId: string;
  planItems: ExpertPlanItem[];
  exerciseNameById: Record<string, string>;
  existingItems: ReminderItem[]; // để cancel notif
}) {
  await ensureNotificationPermission();

  // 1) huỷ notif cũ
  await Promise.all(args.existingItems.map((it) => cancelScheduled(it.notificationId)));

  // 2) tạo list mới + schedule notif
  const next: ReminderItem[] = [];
  for (const x of args.planItems) {
    const exerciseName = args.exerciseNameById[x.exerciseId] ?? "Bài tập";
    const base: ReminderItem = {
      id: makeId(args.planId, x.hour, x.minute, x.exerciseId),
      hour: x.hour,
      minute: x.minute,
      exerciseId: x.exerciseId,
      exerciseName,
      enabled: x.enabled,
      notificationId: null,
    };

    if (x.enabled) {
      const nid = await scheduleDailyAtTime({
        hour: x.hour,
        minute: x.minute,
        title: "Tới giờ luyện!",
        body: `${fmtTime(x.hour, x.minute)} • ${exerciseName}`,
        data: { screen: "exercise", exerciseId: x.exerciseId },
      });
      next.push({ ...base, notificationId: nid });
    } else {
      next.push(base);
    }
  }

  // 3) save
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}