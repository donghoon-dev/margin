import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Margin — 읽고, 적고, 내 것으로",
    short_name: "Margin",
    description: "좋은 글을 독해·사고·3개 국어 작문과 자체 복습으로 바꾸는 개인 학습 앱",
    id: "/",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#faf7f2",
    theme_color: "#faf7f2",
    categories: ["education", "books", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "오늘의 읽기", short_name: "오늘", url: "/today" },
      { name: "오늘의 복습", short_name: "복습", url: "/review" },
    ],
    share_target: {
      action: "/ingest",
      method: "GET",
      params: {
        title: "title",
        text: "text",
        url: "url",
      },
    },
  };
}
