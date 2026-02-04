import { fetchExercises, type Exercise } from "@/lib/exercises";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";

function getHost(url: string) {
  try {
    return new URL(url).host.replace("www.", "");
  } catch {
    return url;
  }
}

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exerciseId = String(id ?? "");

  const [list, setList] = useState<Exercise[]>([]);
  const ex = useMemo(() => list.find((x) => x.id === exerciseId), [list, exerciseId]);

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchExercises();
        setList(data);
      } catch {
        Alert.alert("Lỗi", "Không tải được bài tập");
      }
    })();
  }, []);

  if (!ex) {
    return (
      <View style={styles.page}>
        <View style={[styles.card, { alignItems: "center" }]}>
          <Text style={styles.title}>Không tìm thấy bài tập</Text>
          <Text style={styles.muted}>id: {exerciseId}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {/* Title center */}
      <Text style={styles.headerTitle}>{ex.name}</Text>

      {/* Description first */}
      {ex.descript ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Mô tả</Text>
          <Text style={styles.bodyText}>{ex.descript}</Text>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.muted}>Không có mô tả.</Text>
        </View>
      )}

      {/* Video link */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Video hướng dẫn</Text>

        <Pressable
          onPress={() => Linking.openURL(ex.link)}
          style={({ pressed }) => [
            styles.videoButton,
            pressed && { opacity: 0.85 },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.videoButtonTitle}>Mở video</Text>
            <Text style={styles.videoButtonSub}>{getHost(ex.link)}</Text>
          </View>

          <Text style={styles.chevron}>›</Text>
        </Pressable>

        <Text style={[styles.muted, { marginTop: 8 }]} numberOfLines={2}>
          {ex.link}
        </Text>
      </View>
    </View>
  );
}

const styles = {
  page: {
    flex: 1,
    padding: 16,
    gap: 12,
    backgroundColor: "#fff",
  },

  headerTitle: {
    fontSize: 24,
    fontWeight: "800" as const,
    textAlign: "center" as const,
    marginTop: 8,
    marginBottom: 4,
  },

  card: {
    borderWidth: 1,
    borderColor: "#00000018",
    borderRadius: 16,
    padding: 14,
    gap: 8,
    backgroundColor: "#fff",
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: "800" as const,
  },

  title: {
    fontSize: 18,
    fontWeight: "800" as const,
  },

  bodyText: {
    fontSize: 15,
    lineHeight: 22,
  },

  muted: {
    opacity: 0.7,
    fontSize: 13,
  },

  videoButton: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#00000018",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 10,
  },

  videoButtonTitle: {
    fontSize: 15,
    fontWeight: "800" as const,
  },

  videoButtonSub: {
    marginTop: 2,
    opacity: 0.7,
    fontSize: 13,
  },

  chevron: {
    fontSize: 26,
    opacity: 0.35,
    marginLeft: 6,
  },
};
