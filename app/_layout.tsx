import * as Notifications from "expo-notifications";
import { Stack, router } from "expo-router";
import { useEffect } from "react";

export default function RootLayout() {
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((res) => {
      const data = res.notification.request.content.data as any;

      if (data?.screen === "exercise") {
        // bạn có thể dùng exerciseId để mở bài cụ thể
       router.push({
  pathname: "/exercise/[id]",
  params: { id: String(data?.exerciseId ?? "today") },
});
      }
    });

    return () => sub.remove();
  }, []);

  return <Stack />;
}
