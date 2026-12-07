const SDK_URL = "https://player.live-video.net/1.59.0/amazon-ivs-player.min.js";
let sdk;
let player;

function loadSdk() {
  if (window.IVSPlayer) return Promise.resolve(window.IVSPlayer);
  sdk ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => resolve(window.IVSPlayer);
    script.onerror = () => {
      script.remove();
      sdk = undefined;
      reject(new Error("AWS 재생 모듈을 불러오지 못했습니다."));
    };
    document.head.append(script);
  });
  return sdk;
}

export function streamMarkup(broadcast, esc, imageUrl) {
  const poster = imageUrl(broadcast.image, "/media/live.webp");
  const isIvs = broadcast.provider === "ivs";
  const watching = ["live", "vod"].includes(broadcast.state);
  const url =
    watching &&
    (isIvs
      ? broadcast.state === "vod"
        ? broadcast.vodUrl
        : broadcast.playbackUrl
      : imageUrl(broadcast.video, "/media/sample.mp4"));
  if (!url)
    return `<img src="${poster}" alt="${esc(broadcast.title)} 방송 예고">`;
  const hls = url.toLowerCase().endsWith(".m3u8");
  return `<video controls playsinline preload="metadata" poster="${poster}" ${hls ? 'data-hls="' : 'src="'}${esc(url)}"></video><p class="stream-feedback" role="status" hidden></p>`;
}

export function disposeStream() {
  if (player) player.delete();
  player = undefined;
}

export async function mountStream(video) {
  const source = video?.dataset.hls;
  if (!source) return;
  const message = video.nextElementSibling;
  const showError = () => {
    if (!video.isConnected) return;
    message.textContent =
      "재생 연결을 확인 중입니다. 잠시 뒤 새로고침해 주세요.";
    message.hidden = false;
  };
  video.addEventListener("playing", () => {
    message.hidden = true;
  });
  video.addEventListener("error", showError);
  try {
    const lib = await loadSdk();
    if (!video.isConnected) return;
    if (lib?.isPlayerSupported) {
      player = lib.create();
      player.attachHTMLVideoElement(video);
      if (video.autoplay) {
        player.setMuted(video.muted);
        player.setAutoplay(true);
      }
      player.addEventListener(lib.PlayerEventType.ERROR, showError);
      player.load(source);
      return;
    }
  } catch {
    if (!video.isConnected) return;
  }
  if (video.canPlayType("application/vnd.apple.mpegurl")) video.src = source;
  else showError();
}
