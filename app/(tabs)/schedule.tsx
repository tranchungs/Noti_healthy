// app/(tabs)/schedule.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Picker } from "@react-native-picker/picker";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  Switch,
  Text,
  View,
} from "react-native";

import { fetchExercises, type Exercise } from "@/lib/exercises";
import {
  cancelScheduled,
  ensureNotificationPermission,
  scheduleDailyAtTime,
} from "@/lib/notifications";

const STORAGE_KEY = "workoutSchedules_v1";



type ReminderItem = {
  id: string; // id nội bộ cho item
  hour: number;
  minute: number;
  exerciseId: string;
  exerciseName: string;
  enabled: boolean;
  notificationId?: string | null; // id của scheduleNotificationAsync để cancel đúng cái
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}
function fmtTime(h: number, m: number) {
  return `${pad2(h)}:${pad2(m)}`;
}
function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export default function ScheduleScreen() {
  const [items, setItems] = useState<ReminderItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  // panel add
  const [adding, setAdding] = useState(false);
  const [tempTime, setTempTime] = useState<Date>(new Date(2000, 0, 1, 7, 0, 0));
  const [showPicker, setShowPicker] = useState(false);
 const [exercises, setExercises] = useState<Exercise[]>([]);
const [selectedExerciseId, setSelectedExerciseId] = useState<string>("")

  const sorted = useMemo(() => {
    return [...items].sort(
      (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute)
    );
  }, [items]);

  async function save(next: ReminderItem[]) {
    setItems(next);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setItems(JSON.parse(raw));
      } finally {
        setLoaded(true);
      }
    })();
  }, []);
useEffect(() => {
  (async () => {
    try {
      const list = await fetchExercises();
      setExercises(list);
      if (!selectedExerciseId && list.length) setSelectedExerciseId(list[0].id);
    } catch (e) {
      Alert.alert("Lỗi", "Không tải được danh sách bài tập từ Google Sheet");
    }
  })();
}, []);
  async function enableItem(it: ReminderItem) {
    await ensureNotificationPermission();

    // huỷ notif cũ (tránh bị schedule trùng)
    await cancelScheduled(it.notificationId);

    const nid = await scheduleDailyAtTime({
      hour: it.hour,
      minute: it.minute,
      title: "Tới giờ luyện!",
      body: `${fmtTime(it.hour, it.minute)} • ${it.exerciseName}`,
      data: {
        screen: "exercise",
        exerciseId: it.exerciseId, // bạn muốn click notif mở bài nào thì dùng cái này
      },
    });

    return { ...it, enabled: true, notificationId: nid };
  }

  async function disableItem(it: ReminderItem) {
    await cancelScheduled(it.notificationId);
    return { ...it, enabled: false, notificationId: null };
  }

  const onToggle = async (id: string, nextEnabled: boolean) => {
    try {
      const idx = items.findIndex((x) => x.id === id);
      if (idx < 0) return;
      const it = items[idx];

      const updated = nextEnabled ? await enableItem(it) : await disableItem(it);
      const next = [...items];
      next[idx] = updated;
      await save(next);
    } catch (e: any) {
      Alert.alert("Lỗi", e?.message ?? "Không đổi được lịch");
    }
  };

  const onDelete = async (id: string) => {
    const it = items.find((x) => x.id === id);
    if (!it) return;

    Alert.alert("Xóa lịch?", `${fmtTime(it.hour, it.minute)} • ${it.exerciseName}`, [
      { text: "Hủy", style: "cancel" },
      {
        text: "Xóa",
        style: "destructive",
        onPress: async () => {
          await cancelScheduled(it.notificationId);
          await save(items.filter((x) => x.id !== id));
        },
      },
    ]);
  };

  const openAdd = () => {
    setTempTime(new Date(2000, 0, 1, 7, 0, 0));
    setSelectedExerciseId(exercises[0].id);
    setAdding(true);
  };

  const addNew = async () => {
    const h = tempTime.getHours();
    const m = tempTime.getMinutes();
    console.log(exercises)
    if (!exercises.length) {
    Alert.alert("Chưa có bài tập", "Danh sách bài tập chưa tải xong hoặc đang rỗng.");
    return;
  }
    const ex = exercises.find((x) => x.id === selectedExerciseId)!;

    // (tuỳ chọn) chống trùng giờ: uncomment nếu muốn
    // if (items.some((it) => it.hour === h && it.minute === m)) {
    //   Alert.alert("Trùng giờ", "Giờ này đã có một lịch rồi.");
    //   return;
    // }

    const newItem: ReminderItem = {
      id: uid(),
      hour: h,
      minute: m,
      exerciseId: ex.id,
      exerciseName: ex.name,
      enabled: true,
      notificationId: null,
    };

    try {
      const scheduled = await enableItem(newItem);
      await save([...items, scheduled]);
      setAdding(false);
      Alert.alert("OK", `Đã thêm ${fmtTime(h, m)} • ${ex.name}`);
    } catch (e: any) {
      Alert.alert("Lỗi", e?.message ?? "Không thêm được lịch");
    }
  };

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      {/* Header */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontSize: 20, fontWeight: "700" }}>Lịch nhắc tập</Text>

        <Pressable
          onPress={openAdd}
          style={{
            width: 42,
            height: 42,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: "#3333",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 22, fontWeight: "800" }}>＋</Text>
        </Pressable>
      </View>

      {/* List */}
      <FlatList
        data={sorted}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{ gap: 10, paddingBottom: 20 }}
        renderItem={({ item }) => (
          <View
            style={{
              padding: 14,
              borderWidth: 1,
              borderColor: "#3333",
              borderRadius: 14,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 18, fontWeight: "700" }}>
                  {fmtTime(item.hour, item.minute)}
                </Text>
                <Text style={{ fontSize: 15, opacity: 0.85 }}>{item.exerciseName}</Text>
              </View>

              <Switch value={item.enabled} onValueChange={(v) => onToggle(item.id, v)} />
            </View>

            <View style={{ flexDirection: "row", gap: 10 }}>
              <Pressable
                onPress={() => {
                  // bạn đổi route tùy app: hiện tại demo mở màn có sẵn
                   router.push({
      pathname: "/exercise/[id]",
      params: { id: item.exerciseId },
    });
                }}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#3333",
                  alignItems: "center",
                }}
              >
                <Text>Mở bài</Text>
              </Pressable>

              <Pressable
                onPress={() => onDelete(item.id)}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: "#3333",
                  alignItems: "center",
                }}
              >
                <Text>Xóa</Text>
              </Pressable>
            </View>
          </View>
        )}
        ListEmptyComponent={
          loaded ? (
            <View style={{ padding: 16, opacity: 0.7 }}>
              <Text>Chưa có lịch nào. Bấm ＋ để thêm.</Text>
            </View>
          ) : null
        }
      />

      {/* Add panel */}
      {adding && (
        <View
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            bottom: 16,
            padding: 14,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: "#3333",
            backgroundColor: "white",
            gap: 10,
          }}
        >
          <Text style={{ fontSize: 16, fontWeight: "700" }}>Thêm lịch mới</Text>

          {/* Click giờ -> bật picker luôn */}
          <Pressable
            onPress={() => setShowPicker(true)}
            style={{
              paddingVertical: 12,
              paddingHorizontal: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "#3333",
            }}
          >
            <Text>
              Giờ:{" "}
              <Text style={{ fontWeight: "800" }}>
                {fmtTime(tempTime.getHours(), tempTime.getMinutes())}
              </Text>
            </Text>
          </Pressable>

          {/* Không còn ô xám thừa */}
          {showPicker && (
            <DateTimePicker
              value={tempTime}
              mode="time"
           display={Platform.OS === "ios" ? "compact" : "default"}
              is24Hour
              onChange={(_, d) => {
                if (Platform.OS === "android") setShowPicker(false);
                if (d) setTempTime(d);
              }}
            />
          )}

          {/* Chọn bài tập có sẵn */}
         <View
  style={{
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3333",
    overflow: "hidden",
    backgroundColor: "white",        // ✅ quan trọng
  }}
>
  <Picker
    selectedValue={selectedExerciseId}
    onValueChange={(v) => setSelectedExerciseId(String(v))}
    style={{
      height: Platform.OS === "ios" ? 180 : 50,  // ✅ iOS cần height
      color: "black",                            // ✅ ép màu chữ
    }}
    itemStyle={{
      color: "black",                            // ✅ iOS: itemStyle mới là cái quyết định chữ
      fontSize: 18,
    }}
  >
    {exercises.map((x) => (
      <Picker.Item key={x.id} label={x.name} value={x.id} />
    ))}
  </Picker>
</View>

          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable
              onPress={() => setAdding(false)}
              style={{
                flex: 1,
                paddingVertical: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#3333",
                alignItems: "center",
              }}
            >
              <Text>Hủy</Text>
            </Pressable>

            <Pressable
              onPress={addNew}
              style={{
                flex: 1,
                paddingVertical: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "#3333",
                alignItems: "center",
              }}
            >
              <Text style={{ fontWeight: "700" }}>Thêm</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
