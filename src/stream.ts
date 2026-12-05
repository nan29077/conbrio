import { ensure, str } from "./model.ts";
import type { Row } from "./db.ts";

function publicMediaUrl(value: unknown, kind: "live" | "vod") {
  if (!value) return "";
  let url: URL | undefined;
  try {
    url = new URL(str(value, 700));
  } catch {
    // Every invalid value is reported as a playback input error below.
  }
  ensure(
    url &&
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.search &&
      !url.hash,
    "인증 정보가 없는 공개 HTTPS 재생 URL을 입력해 주세요.",
  );
  if (kind === "live") {
    ensure(
      /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.playback\.live-video\.net$/.test(
        url.hostname,
      ) && url.pathname.endsWith(".m3u8"),
      "AWS IVS 콘솔의 Playback URL(.m3u8)을 입력해 주세요.",
    );
  } else {
    ensure(
      /\.(m3u8|mp4)$/i.test(url.pathname),
      "다시보기는 공개 HLS 또는 MP4 주소를 입력해 주세요.",
    );
  }
  return url.href;
}

export function streamSettings(input: Row) {
  const provider = input.provider ?? "demo";
  ensure(["demo", "ivs"].includes(provider), "송출 방식을 선택해 주세요.");
  const playbackUrl = publicMediaUrl(input.playbackUrl, "live");
  const vodUrl = publicMediaUrl(input.vodUrl, "vod");
  ensure(
    provider !== "ivs" || playbackUrl,
    "AWS IVS 재생 URL을 입력해 주세요.",
  );
  return { provider, playbackUrl, vodUrl };
}
