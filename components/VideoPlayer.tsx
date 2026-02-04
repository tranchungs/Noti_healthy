import { ActivityIndicator, View } from "react-native";
import { WebView } from "react-native-webview";

function toEmbedUrl(url: string) {
  // YouTube watch → embed
  if (url.includes("youtube.com/watch")) {
    const id = new URL(url).searchParams.get("v");
    if (id) return `https://www.youtube.com/embed/${id}`;
  }

  // youtu.be → embed
  if (url.includes("youtu.be/")) {
    const id = url.split("youtu.be/")[1];
    return `https://www.youtube.com/embed/${id}`;
  }

  // mặc định trả nguyên link
  return url;
}

export default function VideoPlayer({ url }: { url: string }) {
  const embedUrl = toEmbedUrl(url);

  return (
    <View style={{ height: 220, borderRadius: 12, overflow: "hidden" }}>
      <WebView
        source={{ uri: embedUrl }}
        javaScriptEnabled
        domStorageEnabled
        allowsFullscreenVideo
        startInLoadingState
        renderLoading={() => (
          <ActivityIndicator style={{ flex: 1 }} />
        )}
      />
    </View>
  );
}
