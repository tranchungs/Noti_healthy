import AsyncStorage from "@react-native-async-storage/async-storage";

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
const keyToday = () => `doneSchedule-${todayKey()}`;

export async function getTodayDoneScheduleIds(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(keyToday());
  return raw ? JSON.parse(raw) : [];
}

export async function setDoneSchedule(scheduleId: string, done: boolean) {
  const list = await getTodayDoneScheduleIds();
  const has = list.includes(scheduleId);

  let next = list;
  if (done && !has) next = [...list, scheduleId];
  if (!done && has) next = list.filter((x) => x !== scheduleId);

  await AsyncStorage.setItem(keyToday(), JSON.stringify(next));
  return next;
}
