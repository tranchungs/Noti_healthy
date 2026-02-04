// app/(tabs)/index.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, FlatList, Pressable, Text, View } from "react-native";

import ProgressCircle from "@/components/ProgressCircle";
import { applyExpertPlanReplace } from "@/lib/applyExpertPlan";
import { fetchExercises, type Exercise } from "@/lib/exercises";
import {
  fetchExpertPlanItems,
  fetchExpertPlans,
  type ExpertPlan,
} from "@/lib/expertSchedule";
import { getTodayDoneScheduleIds, setDoneSchedule } from "@/lib/progress";

type ScheduleItem = {
  id: string; // scheduleId
  hour: number;
  minute: number;
  exerciseId: string;
  exerciseName: string;
  enabled: boolean;
  notificationId?: string | null;
};

const SCHEDULE_KEY = "workoutSchedules_v1";

function pad2(n: number) {
  return String(n).padStart(2, "0");
}
function fmtTime(h: number, m: number) {
  return `${pad2(h)}:${pad2(m)}`;
}
function toMinutes(h: number, m: number) {
  return h * 60 + m;
}

export default function HomeScreen() {
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [doneIds, setDoneIds] = useState<string[]>([]); // scheduleIds

  const [expertPlans, setExpertPlans] = useState<ExpertPlan[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);

  const reload = useCallback(async () => {
    // 1) load schedules
    const raw = await AsyncStorage.getItem(SCHEDULE_KEY);
    const all: ScheduleItem[] = raw ? JSON.parse(raw) : [];

    // 2) chỉ lịch đang bật mới tính hôm nay
    const enabledList = all
      .filter((x) => x.enabled)
      .sort((a, b) => toMinutes(a.hour, a.minute) - toMinutes(b.hour, b.minute));

    setItems(enabledList);

    // 3) doneIds hôm nay lọc theo enabled scheduleIds
    const done = await getTodayDoneScheduleIds();
    const todaySet = new Set(enabledList.map((x) => x.id));
    setDoneIds(done.filter((id) => todaySet.has(id)));
  }, []);

  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      (async () => {
        try {
          // load data cho Home
          await reload();

          // load exercises + expert plans (không block UI nếu fail)
          const [exList, plans] = await Promise.all([
            fetchExercises().catch(() => [] as Exercise[]),
            fetchExpertPlans().catch(() => [] as ExpertPlan[]),
          ]);

          if (!mounted) return;
          setExercises(exList);
          setExpertPlans(plans);
        } catch (e) {
          // ignore
        }
      })();

      return () => {
        mounted = false;
      };
    }, [reload])
  );

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const { prev, next } = useMemo(() => {
    const prevItem =
      [...items].reverse().find((x) => toMinutes(x.hour, x.minute) <= nowMin) ??
      null;
    const nextItem = items.find((x) => toMinutes(x.hour, x.minute) > nowMin) ?? null;
    return { prev: prevItem, next: nextItem };
  }, [items, nowMin]);

  const total = items.length;
  const completed = doneIds.length;
  const progress = total === 0 ? 0 : (completed / total) * 100;

  // ✅ toggle theo scheduleId
  const toggleDone = async (scheduleId: string) => {
    const isDone = doneIds.includes(scheduleId);
    const nextDone = await setDoneSchedule(scheduleId, !isDone);

    const todaySet = new Set(items.map((x) => x.id));
    setDoneIds(nextDone.filter((id) => todaySet.has(id)));
  };

  const openExpertPicker = () => {
    if (!expertPlans.length) {
      Alert.alert("Chưa có lịch chuyên gia", "Bạn chưa tải được danh sách lịch từ sheet.");
      return;
    }

    Alert.alert(
      "Chọn lịch chuyên gia",
      "Áp dụng sẽ thay thế lịch hiện tại (các lịch đang bật).",
      [
        ...expertPlans.map((p) => ({
          text: p.name || p.planId,
          onPress: () => confirmApplyPlan(p.planId, p.name),
        })),
        { text: "Hủy", style: "cancel" },
      ]
    );
  };

  const confirmApplyPlan = (planId: string, planName?: string) => {
    Alert.alert(
      "Áp dụng lịch?",
      `Thay thế lịch hiện tại bằng: ${planName ?? planId}`,
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Thay thế",
          style: "destructive",
          onPress: () => applyPlan(planId),
        },
      ]
    );
  };

  const applyPlan = async (planId: string) => {
    try {
      const planItems = await fetchExpertPlanItems(planId);
      if (!planItems.length) {
        Alert.alert("Rỗng", "Lịch chuyên gia này không có item nào.");
        return;
      }

      const exerciseNameById: Record<string, string> = Object.fromEntries(
        exercises.map((x) => [x.id, x.name])
      );

      // hiện tại Home chỉ giữ items=enabledList,
      // nhưng applyReplace cần cancel notif tất cả lịch cũ => load full from storage
      const raw = await AsyncStorage.getItem(SCHEDULE_KEY);
      const existingAll: ScheduleItem[] = raw ? JSON.parse(raw) : [];

      await applyExpertPlanReplace({
        planId,
        planItems,
        exerciseNameById,
        existingItems: existingAll,
      });

      await reload();
      Alert.alert("OK", "Đã áp dụng lịch chuyên gia ✅");
    } catch (e: any) {
      Alert.alert("Lỗi", e?.message ?? "Không áp dụng được lịch chuyên gia");
    }
  };

  const Card = ({
    title,
    item,
  }: {
    title: string;
    item: ScheduleItem | null;
  }) => (
    <View
      style={{
        borderWidth: 1,
        borderColor: "#00000018",
        borderRadius: 16,
        padding: 14,
        backgroundColor: "#fff",
        gap: 8,
      }}
    >
      <Text style={{ fontSize: 14, fontWeight: "800", opacity: 0.7 }}>
        {title}
      </Text>

      {item ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 18, fontWeight: "800" }}>
              {fmtTime(item.hour, item.minute)} • {item.exerciseName}
            </Text>
            <Text style={{ opacity: 0.6 }}>
              {doneIds.includes(item.id) ? "Đã hoàn thành ✅" : "Chưa hoàn thành"}
            </Text>
          </View>

          <Pressable
            onPress={() =>
              router.push({
                pathname: "/exercise/[id]",
                params: { id: item.exerciseId },
              })
            }
            style={{
              paddingVertical: 10,
              paddingHorizontal: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#00000018",
            }}
          >
            <Text style={{ fontWeight: "800" }}>Mở</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={{ opacity: 0.7 }}>Không có</Text>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, padding: 16, gap: 12, backgroundColor: "#fff" }}>
      {/* Header row */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 18, fontWeight: "800" }}>Hôm nay</Text>

        <Pressable
          onPress={openExpertPicker}
          style={{
            paddingVertical: 8,
            paddingHorizontal: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: "#00000018",
          }}
        >
          <Text style={{ fontWeight: "800" }}>Chuyên gia</Text>
        </Pressable>
      </View>

      {/* Progress */}
      <View style={{ alignItems: "center", gap: 8 }}>
        <ProgressCircle progress={progress} />
        <Text style={{ fontSize: 16, fontWeight: "700" }}>
          {completed}/{total} bài hôm nay
        </Text>
      </View>

      {/* Prev / Next */}
      <Card title="Bài vừa qua" item={prev} />
      <Card title="Bài sắp tới" item={next} />

      {/* List */}
      <View
        style={{
          flex: 1,
          borderWidth: 1,
          borderColor: "#00000018",
          borderRadius: 16,
          padding: 14,
          backgroundColor: "#fff",
          gap: 10,
        }}
      >
        <Text style={{ fontSize: 16, fontWeight: "800" }}>
          Danh sách hôm nay
        </Text>

        <FlatList
          data={items}
          keyExtractor={(x) => x.id}
          contentContainerStyle={{ gap: 10, paddingBottom: 10 }}
          renderItem={({ item }) => {
            const isDone = doneIds.includes(item.id);

            return (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: "#00000018",
                  borderRadius: 14,
                  padding: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                {/* Tick */}
                <Pressable onPress={() => toggleDone(item.id)} style={{ padding: 6 }}>
                  <Text style={{ fontSize: 22 }}>{isDone ? "✅" : "⬜️"}</Text>
                </Pressable>

                {/* Content */}
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/exercise/[id]",
                      params: { id: item.exerciseId },
                    })
                  }
                  style={{ flex: 1 }}
                >
                  <Text style={{ fontSize: 16, fontWeight: "800" }}>
                    {fmtTime(item.hour, item.minute)} • {item.exerciseName}
                  </Text>
                  <Text style={{ opacity: 0.6 }}>
                    {isDone ? "Đã hoàn thành" : "Nhấn ô để đánh dấu"}
                  </Text>
                </Pressable>

                {/* Open */}
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: "/exercise/[id]",
                      params: { id: item.exerciseId },
                    })
                  }
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: "#00000018",
                  }}
                >
                  <Text style={{ fontWeight: "800" }}>Mở</Text>
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={
            <Text style={{ opacity: 0.7 }}>
              Chưa có lịch nào (hoặc bạn đang tắt hết).
            </Text>
          }
        />
      </View>
    </View>
  );
}