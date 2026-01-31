import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View style={{ flex: 1, padding: 16, justifyContent: "center" }}>
      <Text style={{ fontSize: 20, fontWeight: "600" }}>
        Bài tập: {id}
      </Text>
    </View>
  );
}
