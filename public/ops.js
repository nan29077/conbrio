import { requestKey } from "./request-key.js";
import { pickerTools, livePickerNote } from "./live-picker.js";
const sections = {
  home: ["대시보드", "grid"],
  members: ["회원 관리", "users"],
  products: ["상품 관리", "bag"],
  orders: ["주문 · 픽업", "receipt"],
  procurements: ["발주 · 입고", "box"],
  settlements: ["정산 관리", "wallet"],
  promos: ["쿠폰 · 추천 링크", "chart"],
  malls: ["콘브리오몰 관리", "store"],
  broadcasts: ["라이브커머스 관리", "live"],
  messages: ["메시지 · 문의", "mail"],
  talk: ["알림톡 관리", "mail"],
  leads: ["가맹 상담", "store"],
  site: ["사이트 관리", "sliders"],
  settings: ["운영 설정", "sliders"],
};
const navigation = [
  ["매장 운영", ["home", "orders", "procurements", "settlements"]],
  ["판매 · 홍보", ["products", "malls", "promos", "broadcasts"]],
  ["고객 관리", ["members", "messages", "talk"]],
  ["가맹 · 설정", ["leads", "site", "settings"]],
];
const headquartersSections = new Set(["broadcasts", "leads", "site"]);
const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  users:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/>',
  bag: '<path d="M5 8h14l1 13H4L5 8Zm3 1V6a4 4 0 0 1 8 0v3"/>',
  receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm4 5h6m-6 4h6"/>',
  box: '<path d="m3 7 9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10m-4-18 9 5"/>',
  wallet:
    '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h18m-5 6h2"/>',
  live: '<rect x="2" y="5" width="15" height="14" rx="2"/><path d="m17 10 5-3v10l-5-3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  sliders:
    '<path d="M4 7h6m4 0h6M4 17h10m4 0h2"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
  store:
    '<path d="m3 9 2-6h14l2 6M3 9c1 4 5 4 6 0 1 4 5 4 6 0 1 4 5 4 6 0M5 13v8h14v-8M9 21v-6h5v6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  date: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  chart: '<path d="M3 3v18h18M7 16l4-4 3 2 6-8"/>',
  logout:
    '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5m5 5H3"/>',
};
const states = {
  paid: "결제 완료",
  ready: "픽업 준비",
  picked: "수령 완료",
  missed: "미수령",
  refunded: "환불 완료",
  pending: "대기",
  approved: "승인",
  hold: "보류",
  ordered: "발주 완료",
  partial: "부분 입고",
  received: "입고 완료",
  scheduled: "방송 예정",
  live: "생방송",
  paused: "일시 중단",
  rehearsal: "리허설",
  ended: "방송 종료",
  vod: "다시보기",
  expected: "입고 예정",
  inspected: "검수 완료",
  damaged: "파손",
  missing: "누락",
  processing: "VOD 준비",
  vod_pending: "VOD 준비",
  vod_ready: "다시보기",
  simulated: "시연 발송 완료",
  sent: "시연 발송 완료",
  failed: "발송 실패",
  excluded: "제외",
  requested: "요청",
  promo: "상품 홍보",
  info: "주문 안내",
  kakao: "카카오 광고성 메시지",
  push: "앱 푸시",
  alimtalk: "정보성 알림톡",
  daily: "오늘의 공구",
  regular: "상시 상품",
  always: "상시 상품",
  group: "오늘의 공구",
};
const sourceNames = {
  direct: "직접 방문",
  storeqr: "점포 QR",
  bagqr: "픽업 봉투 QR",
  kakao: "카카오 채널",
  karrot: "당근 동네광고",
  partner: "지역 제휴",
  referral: "회원 추천",
  share: "공유 링크",
  push: "앱 푸시",
};
const messageTemplates = {
  order: [
    "주문 · 결제 확인",
    "주문하신 상품의 결제가 확인되었습니다. 픽업일과 수령점은 주문 내역에서 확인해 주세요.",
  ],
  delay: [
    "입고 지연",
    "주문하신 상품의 입고가 지연되었습니다. 수령 일정은 점포에 문의해 주세요.",
  ],
  ready: [
    "픽업 준비 완료",
    "주문하신 상품의 픽업 준비가 완료되었습니다. 수령번호를 지참해 방문해 주세요.",
  ],
  deadline: [
    "수령 기한 안내",
    "주문하신 상품의 수령 기한을 확인하고 픽업 시간에 방문해 주세요.",
  ],
};
// 결제 건 ID(order-<UUID>)는 화면에서 앞 8자리만 대문자로 보여 준다. 검색·CSV에는 전체 ID가 남는다.
const orderNo = (id) =>
  String(id ?? "").replace(/^order-([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, (_, head) => head.toUpperCase());
const text = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (key) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24">' +
  (paths[key] || "") +
  "</svg>";
const label = (value) => states[value] || value || "—";
const won = (n) => Number(n || 0).toLocaleString("ko-KR") + "원";
const count = (n) => Number(n || 0).toLocaleString("ko-KR");
const same = (a, b) => String(a) === String(b);
const find = (list, id) => list.find((x) => same(x.id, id));
const date = (value) => (value ? String(value).slice(0, 10) : "—");
const time = (value) =>
  value
    ? new Date(value).toLocaleString("ko-KR", {
        timeZone: "Asia/Seoul",
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "—";
const attr = (key, v) => " data-" + key + '="' + text(v) + '"';
const mark = (value, tone = "") =>
  '<span class="op-badge ' + tone + '">' + text(value) + "</span>";
const button = (action, caption, id = "", tone = "") =>
  '<button type="button" class="op-btn ' +
  tone +
  '"' +
  attr("do", action) +
  attr("id", id) +
  ">" +
  text(caption) +
  "</button>";
const nav = (key, caption) =>
  '<a class="op-btn" href="#ops/' +
  key +
  '">' +
  text(caption || sections[key][0]) +
  "</a>";
const blank = (message) => '<p class="op-empty">' + text(message) + "</p>";
const card = (title, body, actions = "") =>
  '<section class="op-card"><header class="op-cardhead"><h2>' +
  text(title) +
  "</h2>" +
  actions +
  "</header>" +
  body +
  "</section>";
const note = (value) => '<p class="op-notice">' + text(value) + "</p>";
const facts = (pairs) =>
  '<dl class="op-facts">' +
  pairs
    .map(([k, v]) => "<dt>" + text(k) + "</dt><dd>" + text(v ?? "—") + "</dd>")
    .join("") +
  "</dl>";
const options = (pairs, selected) =>
  pairs
    .map(
      ([v, l]) =>
        '<option value="' +
        text(v) +
        '"' +
        (same(v, selected) ? " selected" : "") +
        ">" +
        text(l) +
        "</option>",
    )
    .join("");
const field = (caption, control, wide = false) =>
  "<label" +
  (wide ? ' class="op-wide"' : "") +
  "><span>" +
  text(caption) +
  "</span>" +
  control +
  "</label>";
const input = (name, value = "", type = "text", rest = "required") =>
  '<input name="' +
  name +
  '" type="' +
  type +
  '" value="' +
  text(value) +
  '" ' +
  rest +
  ">";
const number = (name, value = 0, min = 0) =>
  input(name, value, "number", 'required min="' + min + '" step="1"');
const hidden = (name, value) =>
  '<input type="hidden" name="' + name + '" value="' + text(value) + '">';
const select = (name, pairs, selected = "") =>
  '<select name="' + name + '">' + options(pairs, selected) + "</select>";
const area = (name, value = "") =>
  '<textarea name="' +
  name +
  '" required maxlength="1500">' +
  text(value) +
  "</textarea>";
const form = (action, content, submit, extra = "") =>
  '<form data-form="' +
  action +
  '"><div class="op-fields">' +
  content +
  '</div><p class="op-feedback" role="alert"></p><div class="op-formfoot">' +
  extra +
  '<button class="op-btn primary" type="submit">' +
  text(submit) +
  "</button></div></form>";
const table = (headers, rows, empty) =>
  rows.length
    ? '<table class="op-table"><thead><tr>' +
      headers.map((h) => '<th scope="col">' + text(h) + "</th>").join("") +
      "</tr></thead><tbody>" +
      rows
        .map(
          (row) =>
            "<tr>" +
            row
              .map(
                (v, i) =>
                  '<td data-label="' + text(headers[i]) + '">' + v + "</td>",
              )
              .join("") +
            "</tr>",
        )
        .join("") +
      "</tbody></table>"
    : blank(empty || "표시할 내역이 없습니다.");
const cards = (list) => '<div class="op-grid">' + list.join("") + "</div>";
const metric = (entries) =>
  '<div class="op-kpis">' +
  entries
    .map(
      ([k, v]) =>
        '<section class="op-kpi"><small>' +
        text(k) +
        "</small><strong>" +
        text(v) +
        "</strong></section>",
    )
    .join("") +
  "</div>";
const sum = (arr, get) => arr.reduce((n, x) => n + Number(get(x) || 0), 0);
const grouped = (orders) =>
  [...new Set(orders.map((o) => String(o.groupId)))].length;
function safeImage(value, fallback) {
  try {
    const url = new URL(value || fallback, location.origin);
    if (
      url.origin === location.origin ||
      url.protocol === "https:" ||
      /^data:image\/(jpeg|png|webp);base64,/.test(value || "")
    )
      return text(url.href);
  } catch {}
  return text(fallback);
}
function profile(member) {
  return (
    '<img class="op-avatar" alt="" src="' +
    safeImage(
      member.profileImage,
      "/media/avatar-" + (Number(member.avatar) || 1) + ".webp",
    ) +
    '">'
  );
}
function phone(value) {
  return (
    String(value || "").replace(
      /^(\d{2,3})[- ]?(\d{3,4})[- ]?(\d{4})$/,
      "$1-****-$3",
    ) || "연락처 미등록"
  );
}
let active;
export async function renderOps(root, data, helpers) {
  active?.abort();
  active = new AbortController();
  const signal = active.signal;
  const u = data.user;
  if (!data.ops || !["admin", "owner"].includes(u?.role)) {
    root.innerHTML =
      '<div class="ops"><div class="op-inner">' +
      card(
        "운영 계정으로 로그인해 주세요.",
        '<a class="op-btn primary" href="#login">로그인</a>',
      ) +
      "</div></div>";
    return;
  }
  const admin = u.role === "admin";
  const {
    members = [],
    products = [],
    orders = [],
    procurements = [],
    settlements = [],
    tickets = [],
    messages = [],
    refunds = [],
    requests = [],
    settings = {},
    stats = {},
  } = data.ops;
  const stores = data.stores || [],
    shows = data.broadcasts || [];
  const approvedTemplates = (
    data.ops.templates ??
    Object.entries(messageTemplates).map(([key, [, body]]) => ({
      key,
      body,
      approved: true,
    }))
  ).filter((t) => t.approved && Object.hasOwn(messageTemplates, t.key));
  const own = find(stores, u.storeId);
  const storeName = (id) => find(stores, id)?.name || "전체 점포";
  const memberName = (id) => find(members, id)?.name || "회원";
  const netAmount = (o) =>
    o.status === "refunded"
      ? 0
      : Math.max(
          0,
          o.total -
            sum(
              refunds.filter(
                (r) => same(r.orderId, o.id) && r.status === "approved",
              ),
              (r) => r.amount,
            ),
        );
  const productName = (id) => find(products, id)?.name || "상품";
  const storeChoices = stores
    .filter((s) => admin || same(s.id, u.storeId))
    .map((s) => [s.id, s.name]);
  const [, section = "home", detail] = location.hash.slice(1).split("/");
  const sectionKey = section || "home";
  const canOpenSection = (key) => admin || !headquartersSections.has(key);
  const current =
    Object.hasOwn(sections, sectionKey) && canOpenSection(sectionKey)
      ? sectionKey
      : "home";
  const pendingRefunds = refunds.filter((r) => ["pending", "requested"].includes(r.status));
  const refundQueue = current === "orders" && detail === "refunds";
  // 권한 없는 메뉴 주소로 들어오면 화면과 주소를 대시보드로 맞춘다(서버 권한은 따로 검사한다).
  if (sectionKey !== current && location.hash.startsWith("#ops/"))
    history.replaceState(null, "", location.pathname + location.search + "#ops/home");
  const branch = admin ? "콘브리오 본사" : own?.name || "내 픽업점";
  const roleLabel = admin ? "최고관리자" : "가맹점주";
  const accountSummary = `<section class="op-sidebar-account" aria-label="로그인한 운영 계정">
    ${profile(u)}
    <div class="op-account-details"><span class="op-account-role">${roleLabel}</span>
      <strong>${text(u.name)}</strong><span class="op-account-id">${u.username ? "로그인 아이디" : "계정 ID"} · ${text(u.username || u.id)}</span>
    </div></section>`;
  const navItems = navigation.map(([heading, keys]) => {
    const links = keys.filter(canOpenSection).map((key) => {
      const [title, symbol] = sections[key];
      return `<button type="button" data-do="navigate" data-id="${key}"${key === current ? ' aria-current="page"' : ""}>${icon(symbol)}${text(title)}</button>`;
    }).join("");
    const title = admin && heading === "매장 운영" ? "운영 현황" : heading;
    return `<details class="op-nav-group"${keys.includes(current) ? " open" : ""}><summary>${text(title)}</summary><div class="op-nav">${links}</div></details>`;
  }).join("");
  root.innerHTML =
    '<div class="ops"><div class="op-layout"><button class="op-veil" type="button" data-do="drawer" aria-label="메뉴 닫기" tabindex="-1"></button><aside class="op-side" id="operations-navigation" aria-label="운영 메뉴"><div class="op-sidehead"><a class="op-brand" href="/" aria-label="콘브리오 홈"><img alt="콘브리오 CON BRIO" src="/media/wordmark.webp"></a><button type="button" class="op-side-close" data-do="drawer" aria-label="운영 메뉴 닫기" aria-controls="operations-navigation">' +
    icon("close") + '</button></div>' +
    accountSummary +
    '<nav class="op-menu" aria-label="운영 메뉴">' +
    navItems +
    '</nav><div class="op-sidefoot op-nav"><a href="/">' +
    icon("store") +
    '메인으로</a><button type="button" data-do="logout">' +
    icon("logout") +
    '로그아웃</button></div></aside><div class="op-body"><header class="op-top"><div><button class="op-hamb op-iconbtn" data-do="drawer" aria-label="운영 메뉴" aria-controls="operations-navigation" aria-expanded="false">' +
    icon("menu") +
    "</button>" +
    icon("store") +
    "<strong>" +
    text(branch) +
    '</strong></div></header><div class="op-inner"><header class="op-heading"><div><h1>' +
    text(
      current === "home"
        ? admin
          ? "본사 대시보드"
          : "점포 대시보드"
        : refundQueue ? "환불 대기" : sections[current][0],
    ) +
    "</h1><p>" +
    text(branch) +
    '</p></div><span class="op-date">' +
    icon("date") +
    text(
      new Date().toLocaleDateString("ko-KR", {
        timeZone: "Asia/Seoul",
        month: "long",
        day: "numeric",
        weekday: "short",
      }),
    ) +
    '</span></header><div class="op-view" data-section="' + current + '"></div><p class="op-feedback op-global-error" role="alert"></p></div></div></div><dialog class="op-dialog" aria-labelledby="ops-dialog-title"></dialog></div>';
  const scope = root.querySelector(".ops");
  const view = scope.querySelector(".op-view"),
    dlg = scope.querySelector("dialog");
  const side = scope.querySelector(".op-side");
  const menuButton = scope.querySelector(".op-hamb");
  const closeMenu = side.querySelector(".op-side-close");
  const mobileMenu = matchMedia("(max-width: 820px)");
  function open(title, html) {
    dlg.innerHTML =
      '<header class="op-cardhead"><h2 id="ops-dialog-title">' +
      text(title) +
      '</h2><button class="op-iconbtn" type="button" data-do="close" aria-label="닫기">' +
      icon("close") +
      "</button></header>" +
      html;
    if (!dlg.open) dlg.showModal();
  }
  function mallShortcut(storeId) {
    const published = (data.mallStores || []).includes(storeId);
    const url = "/?" + new URLSearchParams({
      mall: storeId,
      ...(published ? {} : { preview: "1" }),
    });
    // 공개 전에는 점주 전용 미리보기로 열리므로 버튼 이름도 미리보기로 맞춘다.
    return `<a class="op-btn primary" href="${text(url)}" target="_blank" rel="noopener">내 콘브리오몰 ${published ? "바로가기" : "미리보기"}</a>`;
  }
  function drawHome() {
    const paidOrders = orders.filter((o) => o.status !== "refunded");
    const openSettles = settlements.filter((s) => s.status !== "paid");
    const uninspected = sum(procurements, (p) =>
      Math.max(0, p.ordered - p.received - p.damaged - p.missing),
    );
    const replacements = sum(procurements, (p) => p.damaged + p.missing);
    const intake = [
      ["미검수 수량", count(uninspected) + "개"],
      ["파손 · 누락 수량", count(replacements) + "개"],
    ];
    const figures = admin
      ? [
          ["전체 주문", count(orders.length) + "건"],
          ["결제 순액", won(sum(paidOrders, netAmount))],
          ...intake,
          ["정산 예정", won(sum(openSettles, (s) => s.total))],
        ]
      : [
          ...intake,
          [
            "준비할 픽업",
            count(grouped(orders.filter((o) => o.status === "paid"))) + "건",
          ],
          [
            "픽업 대기",
            count(grouped(orders.filter((o) => o.status === "ready"))) + "건",
          ],
          ["미지급 정산", won(sum(openSettles, (s) => s.total))],
        ];
    const quick =
      '<div class="op-actions">' +
      nav("procurements", "입고 확인") +
      nav("orders", "픽업 확인") +
      nav("members", "회원 검색") +
      (!admin && own ? mallShortcut(own.id) : "") +
      "</div>";
    const flow = storeChoices.map(([id, name]) => {
      const list = orders.filter((o) => same(o.storeId, id));
      return [
        text(name),
        ...["paid", "ready", "picked", "missed"].map(
          (status) =>
            text(grouped(list.filter((o) => o.status === status))) + "건",
        ),
      ];
    });
    const attention = [
      ["답변 대기 문의", tickets.filter((t) => !t.reply).length, "messages"],
      [
        "환불 요청",
        pendingRefunds.length,
        "orders/refunds",
      ],
      [
        "미수령 묶음",
        grouped(orders.filter((o) => o.status === "missed")),
        "orders",
      ],
      [
        "발송 실패",
        messages.filter((m) => m.status === "failed").length,
        "messages",
      ],
      ...(admin
        ? [
            [
              "신규 가맹 상담",
              (data.ops.leads || []).filter((l) => l.status === "new").length,
              "leads",
            ],
          ]
        : []),
    ]
      .map(
        ([title, n, tab]) =>
          '<div class="op-row"><strong>' +
          text(title) +
          "</strong>" +
          '<a class="op-btn" href="#ops/' + tab + '" aria-label="' +
          text(title + " " + n + "건 보기") + '">' + n + "건 보기</a>" +
          "</div>",
      )
      .join("");
    const recent = orders
      .slice()
      .sort((a, b) => String(b.created).localeCompare(String(a.created)))
      .slice(0, 5);
    let html =
      metric(figures) +
      card("자주 쓰는 작업", quick) +
      card(
        "점포별 수령 현황",
        table(["픽업점", "준비 중", "수령 대기", "수령 완료", "미수령"], flow),
      );
    html +=
      '<div class="op-split">' +
      card("확인할 일", attention) +
      card(
        "최근 주문",
        recent.length
          ? recent
              .map(
                (o) =>
                  '<div class="op-row"><div><strong>' +
                  text(o.customer) +
                  "</strong><small>" +
                  text(storeName(o.storeId)) +
                  " · " +
                  text(date(o.date)) +
                  "</small></div>" +
                  button("order", won(o.total), o.id) +
                  "</div>",
              )
              .join("")
          : blank("아직 주문이 없습니다."),
      ) +
      "</div>";
    if (admin)
      html +=
        card(
          "유입 · 구매 전환",
          table(
            ["측정 항목", "누적"],
            [
              ["링크 방문", stats.visits],
              ["초대 등록", stats.invites],
              ["첫 결제 회원", stats.firstPayments],
              ["첫 수령 회원", stats.firstPickups],
              ["재구매 회원", stats.repeatBuyers],
            ].map(([k, v]) => [text(k), text(count(v))]),
          ),
        ) +
        card("본사 방송", broadcastList(false), nav("broadcasts", "방송 관리"));
    if (admin && data.ops.analytics) {
      const a = data.ops.analytics;
      const rate = (part, total) =>
        total
          ? new Intl.NumberFormat("ko-KR", {
              style: "percent",
              maximumFractionDigits: 1,
            }).format(part / total)
          : "집계 대기";
      const traffic = (a.bySource || []).map((r) => [
        text(sourceNames[r.source] || r.source),
        text(count(r.visits)),
        text(count(r.invites)),
        text(count(r.firstPayments)),
        text(count(r.firstPickups)),
        text(count(r.repeatBuyers)),
      ]);
      const misses = (a.byStore || []).map((r) => [
        text(storeName(r.storeId)),
        text(count(r.missed)),
        text(count(r.eligible)),
        text(rate(r.missed, r.eligible)),
      ]);
      html +=
        card(
          "유입 경로별 전환",
          table(
            ["유입 경로", "방문", "초대 등록", "첫 결제", "첫 수령", "재구매"],
            traffic,
          ),
        ) +
        card(
          "점포별 미수령률",
          table(["점포", "미수령 묶음", "집계 대상 묶음", "미수령률"], misses),
        ) +
        card(
          "라이브 · 비방송 상품 동시 구매",
          facts([
            ["혼합 주문", count(a.mixedOrders) + "건"],
            ["집계 주문", count(a.totalOrders) + "건"],
            ["동시 구매율", rate(a.mixedOrders, a.totalOrders)],
          ]),
        );
    }
    return html;
  }
  function memberView() {
    const filters = [
      field(
        "회원 검색",
        input(
          "memberSearch",
          "",
          "search",
          'placeholder="이름 또는 연락처 뒤 네 자리" autocomplete="off"',
        ),
      ),
      field("점포", select("storeSearch", [["", "전체"], ...storeChoices])),
      field(
        "회원가 자격",
        select("inviteSearch", [
          ["", "전체"],
          ["yes", "초대 회원"],
          ["no", "일반 회원"],
        ]),
      ),
      field(
        "홍보 수신",
        select("consentSearch", [
          ["", "전체"],
          ["yes", "동의"],
          ["no", "미동의"],
        ]),
      ),
      field(
        "유입 경로",
        select("sourceSearch", [["", "전체"], ...Object.entries(sourceNames)]),
      ),
    ];
    return (
      card(
        "회원 찾기",
        '<div class="op-search">' +
          filters.join("") +
          '</div><p class="op-muted" id="op-member-count"></p>',
      ) + '<div id="op-members"></div>'
    );
  }
  function drawMembers() {
    const q = view
        .querySelector('[name="memberSearch"]')
        .value.trim()
        .toLowerCase(),
      store = view.querySelector('[name="storeSearch"]').value,
      invited = view.querySelector('[name="inviteSearch"]').value,
      consent = view.querySelector('[name="consentSearch"]').value;
    const source = view.querySelector('[name="sourceSearch"]').value;
    const list = members.filter(
      (m) =>
        (!q ||
          [m.name, phone(m.phone)].some((v) =>
            String(v || "")
              .toLowerCase()
              .includes(q),
          )) &&
        (!store ||
          same(m.storeId, store) ||
          orders.some((o) => same(o.userId, m.id) && same(o.storeId, store))) &&
        (!invited || Boolean(m.invited) === (invited === "yes")) &&
        (!consent || Boolean(m.marketing) === (consent === "yes")) &&
        (!source || source === (m.source || "direct")),
    );
    view.querySelector("#op-member-count").textContent =
      "조회된 회원 " + list.length + "명";
    view.querySelector("#op-members").innerHTML = list.length
      ? cards(
          list.map(
            (m) =>
              '<article class="op-record"><div class="op-line"><div class="op-inline">' +
              profile(m) +
              "<div><h3>" +
              text(m.name) +
              "</h3><small>" +
              text(phone(m.phone)) +
              "</small></div></div>" +
              mark(m.invited ? "초대 회원" : "일반 회원") +
              "</div>" +
              facts([
                [
                  "점포 관계",
                  !admin && !same(m.favoriteStore, u.storeId)
                    ? "이용 · 추천 회원"
                    : storeName(m.favoriteStore || m.storeId) + " 단골",
                ],
                ["최근 수령일", date(m.lastPickup)],
                ["홍보 수신", m.marketing ? "동의" : "미동의"],
              ]) +
              '<div class="op-actions">' +
              button("member", "회원 상세", m.id) +
              button("compose", "메시지 보내기", m.id) +
              "</div></article>",
          ),
        )
      : blank("조건에 맞는 회원이 없습니다.");
  }
  function productsView() {
    const entries = products.map(
      (p) =>
        '<article class="op-record"><div class="op-inline"><img class="op-product" loading="lazy" alt="" src="' +
        safeImage(p.image, "/media/product-1.webp") +
        '"><div><h3>' +
        text(p.name) +
        "</h3><small>" +
        text(p.unit) +
        " · " +
        text(p.supplier) +
        "</small></div></div>" +
        facts([
          ["일반가", won(p.regular)],
          ["회원가", p.member != null ? won(p.member) : "—"],
          ["공구 마감", time(p.deadline)],
        ]) +
        p.allocations
          .filter((a) => admin || same(a.storeId, u.storeId))
          .map(
            (a) =>
              '<div class="op-row"><div><strong>' +
              text(storeName(a.storeId)) +
              "</strong><small>" +
              text(date(a.date)) +
              " · 잔여 " +
              text(count(a.stock)) +
              "개</small></div>" +
              button(
                "allocation",
                a.closed ? "공구 마감" : a.enabled ? "판매 중" : "판매 중지",
                p.id + "|" + a.storeId + "|" + a.date,
              ) +
              "</div>",
          )
          .join("") +
        '<div class="op-actions">' +
        (admin ? button("product", "상품 수정", p.id) : "") +
        button("supplyRequest", "부족 · 재공구 요청", p.id) +
        "</div></article>",
    );
    return (
      card(
        "배정 상품 " + products.length + "개",
        entries.length ? cards(entries) : blank("배정한 상품이 없습니다."),
        admin ? button("product", "상품 등록", "", "primary") : "",
      ) +
      card(
        "점포 요청",
        table(
          ["점포", "상품", "요청 내용"],
          requests.map((r) => [
            text(r.storeId ? storeName(r.storeId) : "점포 미기록"),
            text(productName(r.productId)),
            text(r.body),
          ]),
        ),
      )
    );
  }
  function orderTable(list) {
    return table(
      [
        "결제 번호",
        "구매 회원",
        "픽업점 · 수령일",
        "품목",
        "결제액",
        "상태",
        "상세",
      ],
      list.map((o) => [
        '<span title="' + text(o.id) + '">' + text(orderNo(o.id)) + "</span>",
        text(o.customer),
        text(storeName(o.storeId)) + "<br>" + text(date(o.date)),
        text((o.items || []).map((i) => i.name + " ×" + i.quantity).join(", ")),
        text(won(o.total)),
        mark(label(o.status), o.status === "missed" ? "warn" : ""),
        button("order", "상세", o.id),
      ]),
      "주문이 없습니다.",
    );
  }
  function ordersView() {
    const pickup = form(
      "pickup",
      field(
        "픽업점",
        select("storeId", storeChoices, u.storeId || data.storeId),
      ) +
        field(
          "수령번호 · QR 내용",
          input(
            "code",
            "",
            "text",
            'required placeholder="고객의 수령번호" autocomplete="off"',
          ),
        ),
      "수령 확인",
    );
    const refundTable = table(
      ["주문", "상품", "수량", "사유", "처리 상태", "작업"],
      (refundQueue ? pendingRefunds : refunds)
        .slice()
        .sort((a, b) => (a.status === "pending" ? -1 : 0) - (b.status === "pending" ? -1 : 0))
        .map((r) => [
          '<span title="' + text(r.orderId) + '">' + text(orderNo(r.orderId)) + "</span>",
          text(productName(r.productId)),
          text(r.quantity),
          text(r.reason || "—") + (r.answer ? "<br><small>답변 · " + text(r.answer) + "</small>" : ""),
          mark(r.status === "rejected" ? "반려" : label(r.status), r.status === "pending" ? "warn" : ""),
          admin && ["pending", "requested"].includes(r.status)
            ? '<div class="op-actions">' +
              button("refund", "환불 승인", r.id, "primary") +
              button("refundReject", "반려", r.id) +
              "</div>"
            : "—",
        ]),
      refundQueue ? "처리 대기 중인 환불 요청이 없습니다." : "환불 처리 내역이 없습니다.",
    );
    if (refundQueue) {
      return card("처리 대기 요청", refundTable, nav("orders", "전체 주문 · 환불 보기"));
    }
    return (
      card("픽업 확인", pickup) +
      card(
        "주문 목록",
        '<div class="op-search">' +
          field(
            "주문 검색",
            input(
              "orderSearch",
              "",
              "search",
              'placeholder="구매자 · 결제 번호 · 수령번호"',
            ),
          ) +
          field(
            "진행 상태",
            select("orderState", [
              ["", "전체"],
              ...["paid", "ready", "picked", "missed", "refunded"].map((k) => [
                k,
                label(k),
              ]),
            ]),
          ) +
          '</div><div id="op-orders"></div>',
        '<a class="op-btn" id="op-orders-csv" href="/api/orders.csv" download>주문 CSV</a>',
      ) +
      card("환불 처리", refundTable)
    );
  }
  function drawOrders() {
    const q = view.querySelector('[name="orderSearch"]').value.trim(),
      s = view.querySelector('[name="orderState"]').value;
    const csvLink = view.querySelector("#op-orders-csv");
    if (csvLink) csvLink.href = "/api/orders.csv?" + new URLSearchParams({ q, status: s });
    view.querySelector("#op-orders").innerHTML = orderTable(
      orders
        .filter(
          (o) =>
            (!s || o.status === s) &&
            (!q ||
              [o.id, o.customer, o.code, storeName(o.storeId)].some((v) =>
                String(v ?? "").toLowerCase().includes(q.toLowerCase()),
              )),
        )
        .slice()
        .sort((a, b) => String(b.created).localeCompare(String(a.created))),
    );
  }
  function procurementView() {
    const rows = procurements.map((p) => [
      text(p.supplier),
      text(p.name),
      text(storeName(p.storeId)) + "<br>" + text(date(p.date)),
      text(count(p.ordered)),
      text(count(p.received)),
      text(count(p.damaged)) + " / " + text(count(p.missing)),
      mark(label(p.status)),
      button("receive", "검수 기록", p.id),
    ]);
    return (
      (admin
        ? card(
            "공급사 발주 확정",
            note("점포를 선택하면 새로 발주할 품목과 수량을 확인할 수 있습니다.") +
              form(
                "procureConfirm",
                field(
                  "발주할 점포",
                  select("storeId", [["", "전체 점포"], ...storeChoices]),
                  true,
                ),
                "공구 마감 · 발주 확인",
              ),
          )
        : "") +
      card(
        "입고 대조",
        table(
          [
            "공급사",
            "품목",
            "픽업점 · 일자",
            "발주",
            "실입고",
            "파손 / 누락",
            "상태",
            "작업",
          ],
          rows,
          "발주 확정 후 입고할 품목이 표시됩니다.",
        ),
      ) +
      card(
        "부족 · 추가 요청",
        table(
          ["픽업점", "품목", "요청"],
          requests.map((r) => [
            text(r.storeId ? storeName(r.storeId) : "점포 미기록"),
            text(productName(r.productId)),
            text(r.body),
          ]),
        ),
        nav("products", "상품에서 요청"),
      )
    );
  }
  function settlementView() {
    const totals = ["pending", "approved", "hold", "paid"].map((k) => [
      k === "paid" ? "지급 완료" : label(k),
      won(
        sum(
          settlements.filter((s) => s.status === k),
          (s) => s.total,
        ),
      ),
    ]);
    const fields =
      field("조회 시작", input("settleStart", "", "date", "")) +
      field("조회 종료", input("settleEnd", "", "date", "")) +
      field("점포", select("settleStore", [["", "전체"], ...storeChoices]));
    return (
      metric(totals) +
      card(
        "픽업 묶음별 정산",
        '<div class="op-search">' +
          fields +
          '</div><div id="op-settlement-results"></div>',
        ' <a class="op-btn" id="op-settle-csv" href="/api/settlements.csv" download>조회 내역 CSV</a>',
      ) +
      (admin
        ? card(
            "공급사 정산",
            '<div id="op-supplier-results"></div>',
            '<a class="op-btn" id="op-supplier-csv" href="/api/settlements.csv?kind=supplier" download>공급사 내역 CSV</a>',
          )
        : "")
    );
  }
  function drawSettlements() {
    const start = view.querySelector('[name="settleStart"]').value,
      end = view.querySelector('[name="settleEnd"]').value,
      store = view.querySelector('[name="settleStore"]').value;
    const range = Object.fromEntries(
      Object.entries({ start, end, store }).filter(([, v]) => v),
    );
    view.querySelector("#op-settle-csv").href =
      "/api/settlements.csv?" + new URLSearchParams(range);
    const supplierCsv = view.querySelector("#op-supplier-csv");
    if (supplierCsv)
      supplierCsv.href =
        "/api/settlements.csv?" + new URLSearchParams({ ...range, kind: "supplier" });
    const rows = settlements
      .filter(
        (s) =>
          (!start || s.date >= start) &&
          (!end || s.date <= end) &&
          (!store || same(s.storeId, store)),
      )
      .map((s) => [
        text(storeName(s.storeId)),
        text(date(s.date)),
        text(s.groupId),
        text(won(s.total)),
        mark(s.status === "paid" ? "지급 완료" : label(s.status)),
        button("settleDetail", "근거 · 처리", s.id),
      ]);
    view.querySelector("#op-settlement-results").innerHTML = table(
      ["픽업점", "정산일", "수령 묶음", "정산액", "상태", "상세"],
      rows,
    );
    if (admin) {
      const suppliers = (data.ops.supplierSettlements || []).filter(
        (s) =>
          (!start || s.date >= start) &&
          (!end || s.date <= end) &&
          (!store || same(s.storeId, store)),
      );
      const supplierRows = suppliers.map((s) => [
        text(s.supplier),
        text(s.name),
        text(storeName(s.storeId)) + "<br>" + text(date(s.date)),
        text(count(s.quantity)),
        s.unitCost == null ? "미정" : text(won(s.unitCost)),
        s.total == null ? "미정" : text(won(s.total)),
        mark(s.status === "paid" ? "지급 완료" : label(s.status)),
        s.unitCost != null && s.status !== "paid"
          ? button("supplierDetail", "정산 처리", s.id)
          : "—",
      ]);
      view.querySelector("#op-supplier-results").innerHTML = table(
        [
          "공급사",
          "상품",
          "입고점 · 일자",
          "검수 수량",
          "공급 단가",
          "정산액",
          "상태",
          "작업",
        ],
        supplierRows,
      );
    }
  }
  // 편성 점검: 방송일이 지난 예정 회차(고객 화면에서 숨김)와 오래 켜 둔 생방송을 본사에 알린다.
  function showAlert(show) {
    const start = Date.parse(show.start);
    if (!Number.isFinite(start)) return "";
    const kstDay = (t) => new Date(t + 9 * 3600000).toISOString().slice(0, 10);
    if (["scheduled", "rehearsal"].includes(show.state) && kstDay(start) < kstDay(Date.now()))
      return mark("방송일 지남 · 고객 화면 숨김", "warn");
    const hours = Math.floor((Date.now() - start) / 3600000);
    if (["scheduled", "rehearsal"].includes(show.state) && hours >= 6)
      return mark("예정 시각 6시간 지남 · 고객 화면 숨김", "warn");
    if (["scheduled", "rehearsal"].includes(show.state) && Date.now() >= start)
      return mark("예정 시각 지남 · 고객에게 '곧 시작' 표시", "warn");
    if (["live", "paused"].includes(show.state) && hours >= 6)
      return mark((hours >= 48 ? Math.floor(hours / 24) + "일" : hours + "시간") + "째 방송 중 · 종료 확인", "warn");
    return "";
  }
  function broadcastList(actions) {
    return table(
      [
        "방송명",
        "편성 시각",
        "회차 상품",
        "참여 점포",
        "방송 상태",
        ...(actions ? ["작업"] : []),
      ],
      shows.map((b) => [
        text(b.title),
        text(time(b.start)),
        text((b.productIds || []).map(productName).join(", ")),
        text((b.storeIds || []).map(storeName).join(", ")),
        mark(label(b.state), b.state === "live" ? "warn" : "") + showAlert(b),
        ...(actions ? [button("show", "방송 관리", b.id)] : []),
      ]),
    );
  }
  function broadcastStudio() {
    const studioCard = (show) => {
      const thumbnail = /^\/media\/[\w.-]+$/.test(show.image || "") ? show.image : "/media/live.webp";
      const href = "/?broadcast=" + encodeURIComponent(show.id);
      return `<article class="op-studio-record ${show.state === "live" ? "is-live" : ""}">
        <div class="op-studio-head"><img src="${text(thumbnail)}" alt="" loading="lazy">
          <div>${mark(label(show.state), show.state === "live" ? "warn" : "")}${showAlert(show)}<h3>${text(show.title)}</h3><p>${text(time(show.start))} · ${show.provider === "ivs" ? "AWS IVS" : "시연 영상"}</p></div>
        </div>
        <ul>${(show.productIds || []).map((id) => {
          const offer = (show.offers || []).find((row) => same(row.productId, id));
          return `<li><span>${text(productName(id))} ${same(show.featuredProduct, id) ? mark("지금 소개") : ""}</span><strong>${text(won(offer?.price ?? find(products, id)?.live))}</strong></li>`;
        }).join("")}</ul>
        <div class="op-actions">${button("show", "방송 상세·상품·채팅", show.id, "primary")}<a class="op-btn" href="${text(href)}">시청 페이지</a></div>
      </article>`;
    };
    const ongoing = shows.filter((show) => !["ended", "processing", "vod"].includes(show.state));
    const ended = shows.filter((show) => ["ended", "processing", "vod"].includes(show.state));
    return card("라이브·편성 " + ongoing.length + "개", ongoing.map(studioCard).join("") || blank("진행 중이거나 편성된 방송이 없습니다."), button("newShow", "새 라이브", "", "primary")) +
      card("지난 방송 " + ended.length + "개", ended.map(studioCard).join("") || blank("지난 방송이 없습니다."));
  }
  function talkView() {
    const kindName={branch:"지점 공동구매",head:"본사 공동구매",ready:"픽업 알림톡"};
    const statusName={demo:"시연 완료",queued:"발송 대기",accepted:"대행사 접수",checking:"접수 확인 필요",rejected:"접수 거절 · 건수 복원",excluded:"대상 제외 · 건수 복원"};
    return data.ops.talk.map(wallet=>{
      const sid=wallet.storeId;
      const enabled=data.mallStores.includes(sid);
      const branchLink="/?mall="+encodeURIComponent(sid)+"&amp;source=kakao";
      const topups=wallet.topups.map(item=>[text(time(item.created)),count(item.quantity)+"건",item.approved?"승인 완료":admin?form("talkApprove",hidden("id",item.id)+hidden("storeId",sid),"입금 확인·승인"):"승인 대기"]);
      const batches=wallet.batches.map(row=>[text(time(row.created)),text(kindName[row.kind]),text(statusName[row.status]),count(row.quantity)+"건"]);
      const readyOrders=orders.filter(o=>o.storeId===sid && o.status==="ready");
      const campaign=(kind,content,label)=>form("talkPreview",hidden("kind",kind)+hidden("storeId",sid)+content,label);
      return card(storeName(sid)+" · 잔여 "+count(wallet.balance)+"건",
        note(data.demo?"시연 환경에서는 실제 요금과 카카오톡 발송 없이 흐름을 확인합니다.":"수신자 한 명당 발송권 1건을 사용합니다.")+
        '<div class="op-talk-tools"><section><h3>발송권 충전</h3>'+form("talkTopup",hidden("storeId",sid)+hidden("key",requestKey())+field("충전 요청 건수",number("quantity",100,1)),"충전 요청")+
        note("본사에서 입금을 확인하고 승인하면 잔여 건수에 반영됩니다.")+'</section><section><h3>공동구매 소식</h3>'+
        note("이 지점을 단골로 선택하고 카카오 광고 수신에 동의한 구매자에게 보냅니다.")+
        (enabled?'<a class="op-btn" target="_blank" rel="noopener" href="'+branchLink+'">지점 공동구매 보기</a>':note("콘브리오몰 관리에서 이 지점을 먼저 공개해 주세요."))+
        (wallet.promoReady && enabled?campaign("branch","","지점 발송 대상 확인"):"")+
        (admin && data.mallStores.length?'<a class="op-btn" href="/?source=kakao&amp;catalog=mall-stores" target="_blank" rel="noopener">본사 지점 선택 화면 보기</a>'+
          (wallet.promoReady?campaign("head","","본사 링크 발송 대상 확인"):""):"")+
        (!wallet.promoReady?note("공동구매 브랜드 메시지 채널 연결이 필요합니다."):"")+
        '</section><section><h3>픽업 준비 알림톡</h3>'+
        (!wallet.pickupReady?note("픽업 알림톡 템플릿 연결이 필요합니다."):readyOrders.length?
          campaign("ready",field("준비 완료 주문",select("orderId",readyOrders.map(o=>[o.id,o.customer+" · "+orderNo(o.id)]))),"픽업 안내 대상 확인"):note("픽업 준비가 완료된 주문이 없습니다."))+
        '</section></div>')+card("충전 내역",table(["신청일","충전 건수","처리 상태"],topups))+
        card("발송 내역",table(["접수 시각","발송 내용","상태","건수"],batches))+
        (wallet.uncertain.length ? card("대행사 접수 확인", wallet.uncertain.map(d=>form("talkReconcile",
          hidden("storeId",sid)+hidden("batchId",d.batchId)+hidden("userId",d.userId)+
          note(time(d.created)+" · "+d.name)+field("대행사 확인 결과",select("result",[["accepted","접수 확인"],["rejected","미접수 확인 · 발송권 복원"]]))+
          field("대행사 접수·문의 번호",input("reference","","text",'required maxlength="120"')),"확인 결과 저장")).join("")) : "");
    }).join("") || blank("등록된 가맹점이 없습니다.");
  }
  function messageView() {
    const logs = messages
      .slice()
      .sort((a, b) => String(b.created).localeCompare(String(a.created)))
      .map((m) => [
        text(time(m.created)),
        text(memberName(m.userId)),
        text(label(m.channel)),
        text(m.body),
        mark(
          m.status === "scheduled" ? "발송 예약" : label(m.status),
          m.status === "failed" ? "warn" : "",
        ),
        text(m.reason || "—"),
        '<div class="op-actions">' +
          button(
            "messageHistory",
            "이력 " + count(m.attempts || 1) + "회",
            m.id,
          ) +
          (m.status === "failed" ? button("retry", "다시 시도", m.id) : "") +
          "</div>",
      ]);
    return (
      card(
        "메시지 발송",
        note("시뮬레이션 · 실제 발송 없음") +
          '<div class="op-actions">' +
          button("compose", "메시지 작성", "", "primary") +
          "</div>",
      ) +
      card(
        "접수된 문의",
        tickets.length
          ? cards(
              tickets.map(
                (t) =>
                  '<article class="op-record"><div class="op-line"><h3>' +
                  text(t.subject) +
                  "</h3>" +
                  mark(
                    t.reply ? "답변 완료" : "답변 대기",
                    t.reply ? "" : "warn",
                  ) +
                  "</div>" +
                  facts([
                    ["작성 회원", memberName(t.userId)],
                    ["문의 내용", t.body],
                    ["결제 번호", orderNo(t.orderId) || "—"],
                    ["답변", t.reply || "—"],
                  ]) +
                  button("reply", "답변 작성", t.id) +
                  "</article>",
              ),
            )
          : blank("접수된 문의가 없습니다."),
      ) +
      card(
        "시연 발송 이력",
        table(["시각", "회원", "채널", "내용", "결과", "사유", "작업"], logs),
      )
    );
  }
  function settingsView() {
    const shops = card(
      "픽업점 설정",
      cards(
        stores
          .filter((s) => admin || same(s.id, u.storeId))
          .map(
            (s) =>
              '<article class="op-record"><div class="op-line"><h3>' +
              text(s.name) +
              "</h3>" +
              mark(s.region) +
              "</div>" +
              facts([
                ["주소", s.address],
                ["영업 · 픽업 시간", s.hours],
                ["연락처", s.phone],
                ["운영 형태", s.type],
              ]) +
              button("store", "점포 설정", s.id) +
              button("storeShare", "공구 링크 · QR", s.id) +
              "</article>",
          ),
      ),
      admin ? button("store", "점포 추가") : "",
    );
    if (!admin) return shops;
    const settingsForm = form(
      "settings",
      field("수령 묶음 기본 보상 (원)", number("handling", settings.handling)) +
        field("추가 취급비 (원)", number("extra", settings.extra)) +
        field("최초 유입 보상 (원)", number("reward", settings.reward)) +
        field("정산 주기", input("cycle", settings.cycle)),
      "정산 정책 저장",
    );
    const supplierDetails =
      data.ops.supplierDetails ||
      (data.ops.suppliers || []).map((name) => ({ name, contact: "" }));
    const suppliers = supplierDetails.map((s) => [
      text(s.name),
      text(s.contact || "미등록"),
      button("supplier", "수정", s.name),
    ]);
    const templates = (data.ops.templates || []).map((t) => [
      text(messageTemplates[t.key]?.[0] || t.key),
      text(t.body),
      mark(t.approved ? "시연 승인" : "승인 대기", t.approved ? "" : "warn"),
      button("template", "수정", t.key),
    ]);
    return (
      shops +
      card("정산 정책", settingsForm) +
      card(
        "쿠폰 · 추천 링크",
        note("쿠폰 발급과 폐쇄몰 추천 링크는 별도 메뉴로 옮겼습니다.") +
          nav("promos", "쿠폰 · 추천 링크 열기"),
      ) +
      card(
        "공급사",
        table(["공급사", "발주 연락처", "작업"], suppliers),
        button("supplier", "공급사 등록"),
      ) +
      card(
        "정보성 알림톡 템플릿",
        table(["목적", "본문", "승인 상태", "작업"], templates),
        button("template", "템플릿 설정"),
      )
    );
  }
  const leadStage = {
    new: "신규 접수",
    contacted: "연락 완료",
    meeting: "방문 상담",
    contracted: "계약 진행",
    closed: "종료",
  };
  function leadsView() {
    const leads = data.ops.leads || [];
    const counts = Object.entries(leadStage).map(([k, v]) => [
      v,
      count(leads.filter((l) => l.status === k).length) + "건",
    ]);
    return (
      metric(counts) +
      card(
        "가맹 상담 접수",
        '<div class="op-search">' +
          field(
            "상담 단계",
            select("leadState", [["", "전체"], ...Object.entries(leadStage)]),
          ) +
          field(
            "검색",
            input("leadSearch", "", "search", 'placeholder="이름 · 지역 · 연락처"'),
          ) +
          '</div><div id="op-leads"></div>',
      )
    );
  }
  function drawLeads() {
    const s = view.querySelector('[name="leadState"]').value,
      q = view.querySelector('[name="leadSearch"]').value.trim();
    const list = (data.ops.leads || []).filter(
      (l) =>
        (!s || l.status === s) &&
        (!q ||
          [l.name, l.region, l.phone].some((v) => String(v || "").includes(q))),
    );
    view.querySelector("#op-leads").innerHTML = list.length
      ? cards(
          list.map(
            (l) =>
              '<article class="op-record"><div class="op-line"><h3>' +
              text(l.name) +
              " · " +
              text(l.region) +
              "</h3>" +
              mark(leadStage[l.status] || l.status, l.status === "new" ? "warn" : "") +
              "</div>" +
              facts([
                ["연락처", l.phone],
                ["희망 형태", l.storeType],
                ["접수", time(l.created)],
                ["회원 계정", l.userId ? "연결됨" : "비회원"],
                ["문의", l.body],
                ["상담 메모", l.memo || "—"],
              ]) +
              button("lead", "단계 · 메모 변경", l.id) +
              "</article>",
          ),
        )
      : blank("조건에 맞는 가맹 상담이 없습니다.");
  }
  function promosView() {
    const list = data.ops.coupons || [];
    const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    const status = (c) =>
      !c.enabled
        ? mark("사용 중지", "warn")
        : c.expires && c.expires < today
          ? mark("기간 만료", "warn")
          : mark("사용 가능");
    const issue = (kind, caption) =>
      '<button type="button" class="op-btn primary"' +
      attr("do", "coupon") +
      attr("kind", kind) +
      ">" +
      text(caption) +
      "</button>";
    const scope = (c) => text(c.storeId ? storeName(c.storeId) : "전체 점포");
    const invites = list
      .filter((c) => c.kind === "invite")
      .map((c) => [
        "<strong>" + text(c.code) + "</strong><br><small>" + text(c.label || "—") + "</small>",
        ...(admin ? [scope(c)] : []),
        text(sourceNames[c.source] || "—"),
        text(count(c.joined)) + "명",
        text(c.expires || "기한 없음"),
        status(c),
        '<div class="op-actions">' +
          button("inviteLink", "링크 · QR", c.code, "primary") +
          button("coupon", "수정", c.code) +
          "</div>",
      ]);
    const discounts = list
      .filter((c) => c.kind === "discount")
      .map((c) => [
        "<strong>" + text(c.code) + "</strong><br><small>" + text(c.label || "—") + "</small>",
        text(won(c.amount)),
        ...(admin ? [scope(c)] : []),
        text(count(c.used)) + "건",
        text(c.expires || "기한 없음"),
        status(c),
        '<div class="op-actions">' +
          (c.storeId || !admin ? button("inviteLink", "할인가 링크 · QR", c.code, "primary") : "") +
          button("coupon", "수정", c.code) + "</div>",
      ]);
    const joined = sum(
      list.filter((c) => c.kind === "invite"),
      (c) => c.joined,
    );
    return (
      metric([
        ["추천 링크", count(invites.length) + "개"],
        ["추천 가입 회원", count(joined) + "명"],
        ["할인 쿠폰", count(discounts.length) + "개"],
        [
          "쿠폰 사용 주문",
          count(sum(list.filter((c) => c.kind === "discount"), (c) => c.used)) + "건",
        ],
      ]) +
      card(
        "폐쇄몰 추천 링크",
        note(
          "초대 링크로 들어온 고객만 회원 공구가를 볼 수 있는 폐쇄몰로 연결됩니다. 링크·QR을 카카오 채널, 매장 POP, 픽업 봉투에 붙여 단골을 모으세요.",
        ) +
          table(
            ["초대 코드", ...(admin ? ["점포"] : []), "유입 경로", "가입", "만료", "상태", "작업"],
            invites,
            "발급한 추천 링크가 없습니다.",
          ),
        issue("invite", "추천 링크 발급"),
      ) +
      card(
        "할인 쿠폰",
        table(
          ["쿠폰 코드", "할인액", ...(admin ? ["사용 점포"] : []), "사용 주문", "만료", "상태", "작업"],
          discounts,
          "발급한 할인 쿠폰이 없습니다.",
        ),
        issue("discount", "쿠폰 발급"),
      )
    );
  }
  const gallery = (assets, prefix) => `<div class="op-photo-library">${assets.map((path, index) => `<figure><img alt="${prefix} ${index + 1}" src="${text(path)}" loading="lazy"><figcaption>${prefix} ${index + 1}</figcaption></figure>`).join("")}</div>`;
  const photoOptions = (assets, prefix) => assets.map((path, index) => [path, prefix + " " + (index + 1)]);

  function mallView() {
    const banners = data.ops.banners || [];
    const managed = admin ? stores : stores.filter((store) => same(store.id, u.storeId));
    return managed.map((store) => {
      const m = (data.ops.malls || []).find((row) => same(row.storeId, store.id));
      const path = "/?" + new URLSearchParams({ mall: store.id });
      const links = m?.enabled
        ? `<div class="op-row">${admin ? `<a class="op-btn" href="${text(path)}">공개 전단 보기</a>` : ""}${nav("promos", "쿠폰·추천 링크 관리")}</div>`
        : "";
      return card(store.name + " 콘브리오몰", note("본사 상품 중 이 점포에 배정된 오늘의 공구와 지난 공구가 자동으로 표시됩니다. 배너와 전단 테마를 선택하고 공개하면 주소를 공유할 수 있습니다.") +
        form("mallSave",
          hidden("storeId", store.id) +
          field("몰 이름", input("title", m?.title || store.name + " 콘브리오몰", "text", 'required maxlength="60"')) +
          field("전단 소개", input("description", m?.description || "우리 동네에서 만나는 오늘의 공동구매", "text", 'required maxlength="240"')) +
          field("전단 테마", select("theme", [["market", "싱그러운 그린"], ["sunny", "햇살 옐로"], ["berry", "베리 핑크"]], m?.theme || "market")) +
          field("전단 배너", select("banner", [["/media/hero.webp", "기본 배너"], ...photoOptions(banners, "배너")], m?.banner || "/media/hero.webp")) +
          field("공개 상태", select("enabled", [["no", "비공개 초안"], ["yes", "공개"]], m?.enabled ? "yes" : "no")),
          m ? "변경 저장" : "콘브리오몰 만들기",
        ) + links, admin ? "" : mallShortcut(store.id));
    }).join("") + card("전단 배너 이미지", gallery(banners, "배너"));
  }
  function siteView() {
    const selected = data.appearance || {};
    const fonts = data.ops.fonts || [];
    const currentFont = fonts.find((font) => font.id === selected.font);
    const fontControl = card("폰트 관리", form("siteAppearance",
      hidden("scope", "font") +
      field("앱 전체 글꼴", select("font", fonts.map((font) => [font.id, font.title]), selected.font), true) +
      `<p class="op-font-sample" style="font-family:'${text(currentFont?.family || "Gowun Batang")}',serif">함께 담고,<br>동네에서 만나요.</p>`,
      "앱 전체 글꼴 저장",
    ));
    const designs = (data.ops.buildingStyles || []).map(style => {
      const path = "/media/building/" + (style.id === "classic" ? "" : style.id + "/");
      return `<label class="op-building-choice"><span class="op-building-pair"><img src="${path}house.webp" alt="${text(style.name)} PC 전경" loading="lazy"><img src="${path}house-mobile.webp" alt="${text(style.name)} 모바일 전경" loading="lazy"></span><span><input type="radio" name="buildingStyle" required value="${text(style.id)}" ${style.id === selected.buildingStyle ? "checked" : ""}> <strong>${text(style.name)}</strong></span><small>${text(style.detail)}</small>${style.type ? `<small class="op-building-style-note">${text(style.type)}</small>` : ""}</label>`;
    }).join("");
    const designControl = card("콘브리오 빌딩 디자인", form("siteAppearance",
      hidden("scope","building") + note("건물을 선택하면 PC·모바일 전경, 층별 장면과 사이트 색상이 함께 바뀝니다.") + `<div class="op-building-options">${designs}</div>`, "건물 디자인 적용"),
      '<a class="op-btn" href="#entry">빌딩 메인 보기</a>');
    const marginChoices = (data.ops.marginStyles || []).map(style => {
      const active = style.id === selected.marginStyle;
      return `<label class="op-building-choice op-margin-choice"><img src="/media/margins/${text(style.id)}-preview.webp" alt="" loading="lazy" width="600" height="200"><span><input type="radio" name="marginStyle" value="${text(style.id)}" required ${active ? "checked" : ""}> <strong>${text(style.name)}</strong></span><small>${text(style.type)}${active ? " · 적용 중" : ""}</small></label>`;
    }).join("");
    const marginControl = card("여백 이미지 관리", form("siteAppearance",
      hidden("scope","margins") + note("선택한 풍경이 PC 메인의 슬로건과 플레이어 뒤에서 건물 오른쪽까지 한 장으로 이어집니다.") +
      `<div class="op-building-options" role="radiogroup" aria-label="PC 여백 이미지 시안">${marginChoices}</div>`, "여백 이미지 적용"),
      '<a class="op-btn" href="#entry">PC 메인 보기</a>');
    const copy = [
      ["entrance","사이트 슬로건",[["slogan","사이트 슬로건",90]],"사이트 설정 저장"],
      ["franchise","가맹점 안내 문구",[["franchiseHeadline","가맹 안내 제목",95],["franchiseIntro","첫 장 소개 문구",270]],"가맹점 안내 저장"],
      ["buyer","구매자 홈 문구",[["buyerHeadline","대표 제목",90],["buyerIntro","대표 소개 문구",200]],"구매자 홈 저장"],
    ];
    return marginControl + designControl + fontControl + copy.map(([scope,title,fields,submit])=>card(title,form("siteAppearance",hidden("scope",scope) + fields.map(([key,label,max])=>field(label,input(key,selected[key],"text",`maxlength="${max}" placeholder="기본 문구 사용"`),true)).join(""),submit))).join("");
  }
  function shareSettings() {
    const percentage = (rate) => rate == null ? "" : rate / 100;
    const rateField = (rate, required) => field("점주 배분률 (%)", input("rate", percentage(rate), "number", `min="0" max="100" step="0.01" ${required ? "required" : 'placeholder="공통 배분률 사용"'}`));
    const overrides = data.ops.shareRates || [];
    return card("가맹점 수익 배분률", note("수령 완료한 주문의 실결제액에 적용합니다. 점포별 배분률이 공통값보다 우선합니다. 점포 배분률을 비워 저장하면 공통값으로 돌아갑니다.") +
      form("shareRate", rateField(settings.shareRate ?? 0, true), "공통 배분률 저장") +
      stores.map((store) => `<div class="op-record"><h3>${text(store.name)}</h3>${form("shareRate",
        hidden("storeId", store.id) + rateField(overrides.find((row) => same(row.storeId, store.id))?.rate, false), "점포 배분률 저장",
      )}</div>`).join(""));
  }
  const panels = {
    malls: mallView,
    site: siteView,
    promos: promosView,
    leads: leadsView,
    home: drawHome,
    members: memberView,
    products: productsView,
    orders: ordersView,
    procurements: procurementView,
    settlements: settlementView,
    broadcasts: broadcastStudio,
    messages: messageView,
    talk: talkView,
    settings: () => settingsView() + (admin ? shareSettings() : ""),
  };
  view.innerHTML = panels[current]();
  if (current === "members") drawMembers();
  if (current === "orders" && !refundQueue) drawOrders();
  if (current === "settlements") drawSettlements();
  if (current === "leads") drawLeads();
  const fixedKst = (iso) =>
    iso
      ? new Date(new Date(iso).valueOf() + 9 * 3600000)
          .toISOString()
          .slice(0, 16)
      : "";
  const isoKst = (local) =>
    local ? new Date(local + ":00+09:00").toISOString() : "";
  const checks = (name, pairs, values) =>
    '<div class="op-actions">' +
    pairs
      .map(
        ([id, title]) =>
          '<label class="op-check"><input type="checkbox" name="' +
          name +
          '" value="' +
          text(id) +
          '"' +
          (values.some((v) => same(id, v)) ? " checked" : "") +
          ">" +
          text(title) +
          "</label>",
      )
      .join("") +
    "</div>";
  const checkField = (caption, name, pairs, values) =>
    '<fieldset class="op-options op-wide"><legend>' +
    text(caption) +
    "</legend>" +
    checks(name, pairs, values) +
    "</fieldset>";
  const post = (action, body = {}) =>
    helpers.post("/api/action", { ...body, action });
  async function finish(action, body, message) {
    await post(action, body);
    await helpers.refresh();
    if (dlg.open) dlg.close();
    helpers.toast(message);
  }
  function memberDetail(id) {
    const m = find(members, id);
    const related = orders.filter((o) => same(o.userId, id));
    const history = messages.filter((msg) => same(msg.userId, id));
    open(
      m.name + " 회원",
      '<div class="op-inline">' +
        profile(m) +
        "<strong>" +
        text(m.name) +
        "</strong>" +
        mark(m.invited ? "초대 회원" : "일반 회원") +
        "</div>" +
        facts([
          ["연락처", phone(m.phone)],
          ["단골 점포", storeName(m.favoriteStore || m.storeId)],
          ["초대 경로", m.source || "직접 방문"],
          ["광고 수신", m.marketing ? "동의" : "미동의"],
          ["카카오 수신", m.kakao ? "동의" : "미동의"],
          ["앱 푸시", m.push && m.device ? "가능" : "미설정"],
        ]) +
        button("compose", "메시지 보내기", id) +
        card("주문 · 수령", orderTable(related)) +
        card(
          "메시지 이력",
          table(
            ["시각", "목적", "결과"],
            history.map((msg) => [
              text(time(msg.created)),
              text(label(msg.purpose)),
              text(
                msg.status === "scheduled" ? "발송 예약" : label(msg.status),
              ),
            ]),
          ),
        ) +
        (admin
          ? card(
              "회원 자격",
              form(
                "member",
                hidden("userId", id) +
                  field(
                    "초대 자격",
                    select(
                      "invited",
                      [
                        ["yes", "회원가 허용"],
                        ["no", "일반가"],
                      ],
                      m.invited ? "yes" : "no",
                    ),
                  ) +
                  field(
                    "계정 상태",
                    select(
                      "disabled",
                      [
                        ["no", "이용 가능"],
                        ["yes", "이용 정지"],
                      ],
                      m.disabled ? "yes" : "no",
                    ),
                  ),
                "회원 자격 저장",
              ),
            )
          : ""),
    );
  }
  function orderDetail(id) {
    const o = find(orders, id);
    const list = orders.filter((x) => same(x.groupId, o.groupId));
    const hasPaid = list.some((x) => x.status === "paid");
    const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    const eligibleMissed =
      o.date < today && list.some((x) => ["paid", "ready"].includes(x.status));
    const totals = netAmount(o);
    const itemRows = o.items.map((i) => [
      text(i.name),
      text(i.quantity),
      text(won(i.price)),
      text(i.refunded || 0),
    ]);
    const groupedOrders = list
      .map(
        (x) =>
          '<div class="op-row"><div>결제 ' +
          text(orderNo(x.id)) +
          " · " +
          text(won(x.total)) +
          "<small>" +
          text(time(x.created)) +
          "</small></div>" +
          mark(label(x.status)) +
          "</div>",
      )
      .join("");
    const refundBtn =
      (o.items || [])
        .filter((i) => i.quantity > (i.refunded || 0))
        .map((i) => [i.productId, i.name]).length &&
      !["refunded"].includes(o.status)
        ? button("requestRefund", "환불 요청", o.id)
        : "";
    open(
      "결제 " + orderNo(o.id),
      facts([
        ["구매 회원", o.customer],
        ["픽업점", storeName(o.storeId)],
        ["수령 예정", date(o.date)],
        ["수령번호", o.code],
        ["현재 상태", label(o.status)],
        ["최초 결제액", won(o.total)],
        ["환불 후 금액", won(totals)],
      ]) +
        table(["상품", "수량", "결제 단가", "환불 수량"], itemRows) +
        card("같은 수령 묶음", groupedOrders) +
        '<div class="op-actions">' +
        (hasPaid
          ? button("prepare", "묶음 준비 완료", o.groupId, "primary")
          : "") +
        (eligibleMissed
          ? button("missed", "미수령 처리", o.groupId, "danger")
          : "") +
        refundBtn +
        button("orderMessage", "주문 안내 작성", o.id) +
        "</div>",
    );
  }
  function productForm(id) {
    const p = find(products, id),
      alloc = p?.allocations[0];
    const comparison = p?.comparison || null;
    const tomorrow = fixedKst(Date.now() + 86400000).slice(0, 10);
    const optionFields =
      field(
        "옵션 그룹명 (선택)",
        input(
          "family",
          p?.family,
          "text",
          'maxlength="80" placeholder="예: 설향 딸기"',
        ),
      ) +
      field(
        "옵션명 (선택)",
        input(
          "optionName",
          p?.optionName,
          "text",
          'maxlength="80" placeholder="예: 500g 1팩"',
        ),
      ) +
      field(
        "개당 공급가 (원 · 선택)",
        input(
          "unitCost",
          p?.unitCost ?? "",
          "number",
          'min="0" step="1" placeholder="미정"',
        ),
      );
    const compareFields =
      '<label class="op-check op-wide"><input type="checkbox" name="useComparison"' +
      (comparison ? " checked" : "") +
      ">동일 구성의 외부 비교가 등록</label>" +
      '<fieldset class="op-options op-wide op-fields" data-comparison-fields' +
      (comparison ? "" : " hidden disabled") +
      "><legend>가격 비교 근거 · 시연</legend>" +
      field(
        "비교 출처",
        select(
          "compSource",
          [
            ["네이버", "네이버"],
            ["쿠팡", "쿠팡"],
          ],
          comparison?.source,
        ),
      ) +
      field(
        "출처 페이지",
        input(
          "compUrl",
          comparison?.url,
          "url",
          'required placeholder="https://…"',
        ),
      ) +
      field("상품가 (원)", number("compPrice", comparison?.price ?? 0, 1)) +
      field("배송비 (원)", number("compShipping", comparison?.shipping ?? 0)) +
      field(
        "비교 구성 · 중량",
        input("compUnit", comparison?.unit || p?.unit || ""),
      ) +
      field(
        "가격 확인 시각 (한국시간)",
        input(
          "compCheckedAt",
          fixedKst(comparison?.checkedAt || new Date().toISOString()),
          "datetime-local",
        ),
      ) +
      field(
        "배송 · 쿠폰 적용 조건",
        input("compConditions", comparison?.conditions || ""),
        true,
      ) +
      '<label class="op-check op-wide"><input type="checkbox" name="compVerified"' +
      (comparison?.verified ? " checked" : "") +
      ">동일 구성 및 적용 조건 검증 완료</label></fieldset>";
    const fields =
      (id ? hidden("id", id) : "") +
      field("상품명", input("name", p?.name)) +
      field("구성 · 단위", input("unit", p?.unit || "1팩")) +
      field("상품 설명", area("description", p?.description), true) +
      field("공급사", input("supplier", p?.supplier)) +
      field(
        "상품 유형",
        select(
          "category",
          [
            ["daily", "오늘의 공구"],
            ["regular", "상시 상품"],
          ],
          p?.category,
        ),
      ) +
      field(
        "카테고리",
        select(
          "kind",
          (data.kinds || ["기타"]).map((k) => [k, k]),
          p?.kind || "과일",
        ),
      ) +
      optionFields +
      field("일반가 (원)", number("regular", p?.regular ?? 10000, 1)) +
      field("초대 회원가 (원)", number("member", p?.member ?? 9000, 1)) +
      field("방송 특가 (원)", number("live", p?.live ?? 8000, 1)) +
      field(
        "상품 사진",
        input(
          "image",
          p?.image || "/media/product-1.webp",
          "text",
          'required list="op-product-images"',
        ) +
          '<datalist id="op-product-images">' +
          [1, 2, 3, 4, 5, 6]
            .map((n) => '<option value="/media/product-' + n + '.webp">')
            .join("") +
          '<option value="/media/hero.webp"><option value="/media/live.webp"></datalist>',
      ) +
      field(
        "판매 시작일 (한국시간)",
        input(
          "saleStart",
          p?.saleStart || fixedKst(new Date().toISOString()).slice(0, 10),
          "date",
        ),
      ) +
      field(
        "공구 마감 (한국시간)",
        input(
          "deadline",
          fixedKst(
            p?.deadline || new Date(Date.now() + 43200000).toISOString(),
          ),
          "datetime-local",
        ),
      ) +
      compareFields +
      (p
        ? '<label class="op-check op-wide"><input type="checkbox" name="editAllocations">지정일의 점포 배정과 재고도 설정</label>'
        : "") +
      '<div class="op-wide op-fields" data-allocation-fields' +
      (p ? " hidden" : "") +
      ">" +
      field("점포별 배정 재고", number("stock", alloc?.stock ?? 20)) +
      field("픽업일", input("date", alloc?.date || tomorrow, "date")) +
      checkField(
        "판매할 픽업점",
        "storeIds",
        storeChoices,
        p
          ? p.allocations.filter((a) => a.enabled).map((a) => a.storeId)
          : storeChoices.map(([v]) => v),
      ) +
      "</div>";
    open(
      id ? "상품 수정" : "상품 등록",
      form("product", fields, id ? "변경 저장" : "상품 등록"),
    );
  }
  function allocationForm(id) {
    const [pid, sid, pickupDate] = id.split("|"),
      p = find(products, pid),
      a = p.allocations.find(
        (item) => same(item.storeId, sid) && item.date === pickupDate,
      );
    const total = sum(p.allocations.filter((item) => same(item.storeId, sid)), (item) => item.stock);
    open(
      "점포 배정 · " + p.name,
      note("주문이나 발주 마감 기록이 있는 회차는 픽업일을 옮길 수 없습니다. 필요한 경우 새 회차를 추가하세요.") +
      form(
        "allocation",
        hidden("productId", pid) +
          hidden("storeId", sid) +
          hidden("originalDate", a.date) +
          hidden("originalStock", a.stock) +
          hidden("currentTotal", total) +
          field("작업", select("addRound", [["no", "기존 배정 수정"], ["yes", "새 픽업 회차 추가"]])) +
          field(
            "판매 가능 상태",
            select(
              "enabled",
              [
                ["yes", "판매 중"],
                ["no", "판매 중지"],
              ],
              a.enabled ? "yes" : "no",
            ),
          ) +
          field("잔여 재고", number("stock", a.stock)) +
          field("픽업일", input("date", a.date, "date")) +
          `<p class="op-wide op-notice" data-allocation-summary aria-live="polite"></p>`,
        "점포 배정 저장",
      ),
    );
    drawAllocationSummary(dlg.querySelector('form[data-form="allocation"]'));
  }
  function drawAllocationSummary(frm) {
    const fields = frm.elements;
    const currentTotal = Number(fields.currentTotal.value);
    const original = Number(fields.originalStock.value);
    const stock = Number(fields.stock.value);
    const add = fields.addRound.value === "yes";
    const moving = fields.date.value && fields.date.value !== fields.originalDate.value;
    const updated = currentTotal + stock - (add ? 0 : original);
    const change = add ? "기존 픽업일을 유지하고 새 회차를 추가합니다."
      : moving ? "기존 픽업일의 배정을 새 날짜로 옮깁니다." : "선택한 픽업일의 배정을 수정합니다.";
    frm.querySelector("[data-allocation-summary]").textContent =
      `${change} 점포 배정 잔여 합계는 ${count(currentTotal)}개에서 ${count(updated)}개로 바뀝니다.`;
  }
  function receiveForm(id) {
    const p = find(procurements, id);
    open(
      "입고 검수 · " + p.name,
      facts([
        ["공급사", p.supplier],
        ["픽업점", storeName(p.storeId)],
        ["발주 수량", p.ordered],
      ]) +
        note("양품·파손·누락 수량을 이번 발주의 누적 수량으로 입력하세요.") +
        form(
          "receive",
          hidden("id", id) +
            field("검수한 양품 누계", number("received", p.received)) +
            field("파손 누계", number("damaged", p.damaged)) +
            field("누락 누계", number("missing", p.missing)),
          "검수 기록 저장",
        ),
    );
  }
  function settlementDetail(id) {
    const s = find(settlements, id);
    const details = facts([
      ["픽업점", storeName(s.storeId)],
      ["수령 묶음", s.groupId],
      ["수령 보상", won(s.handling)],
      ["추가 취급비", won(s.extra)],
      ["유입 보상", won(s.reward)],
      ["배분률", (s.shareRate || 0) / 100 + "%"],
      ["배분 기준 실결제액", won(s.shareBase)],
      ["가맹점 수익 배분액", won(s.shareAmount)],
      ["조정 금액", won(s.adjustment)],
      ["정산액", won(s.total)],
      ["처리 상태", s.status === "paid" ? "지급 완료" : label(s.status)],
    ]);
    open(
      "정산 근거",
      details +
        (admin && s.status !== "paid" ? settlementForm("settle", s) : ""),
    );
  }
  function settlementForm(action, s) {
    const choices = {
      pending: [
        ["approved", "승인"],
        ["hold", "보류"],
      ],
      approved: [
        ["paid", "지급 완료"],
        ["hold", "보류"],
      ],
      hold: [
        ["approved", "승인"],
        ["pending", "대기로 변경"],
      ],
    };
    return choices[s.status]
      ? form(
          action,
          hidden("id", s.id) +
            field("정산 처리", select("status", choices[s.status]), true),
          "정산 반영",
        )
      : "";
  }
  function storeForm(id) {
    const s = find(stores, id);
    const types = ["유인점", "시간대 유인점", "무인점", "기존 매장 병행형"];
    if (s?.type && !types.includes(s.type)) types.unshift(s.type);
    const identity = admin
      ? field("점포명", input("name", s?.name)) +
        field("지역", input("region", s?.region || "파주 운정")) +
        field("주소", input("address", s?.address), true) +
        field("위도 (선택)", input("latitude", s?.latitude ?? "", "number", 'min="-90" max="90" step="any"')) +
        field("경도 (선택)", input("longitude", s?.longitude ?? "", "number", 'min="-180" max="180" step="any"')) +
        field(
          "운영 형태",
          select(
            "type",
            types.map((t) => [t, t]),
            s?.type,
          ),
        )
      : hidden("name", s.name) +
        hidden("region", s.region) +
        hidden("address", s.address) +
        hidden("type", s.type);
    open(
      id ? "픽업점 설정" : "픽업점 추가",
      form(
        "store",
        (id ? hidden("id", id) : "") +
          identity +
          field("영업 · 픽업 시간", input("hours", s?.hours || "10:00–19:00")) +
          field("점포 연락처", input("phone", s?.phone, "tel")),
        "점포 저장",
      ),
    );
  }
  function broadcastStreamFields(b = {}) {
    return field("송출 방식", select("provider", [["demo", "시연 영상"], ["ivs", "AWS IVS"]], b.provider || "demo")) +
      field("AWS IVS 재생 URL", input("playbackUrl", b.playbackUrl || "", "url", 'maxlength="700" placeholder="https://…playback.live-video.net/….m3u8"'), true) +
      field("다시보기 URL", input("vodUrl", b.vodUrl || "", "url", 'maxlength="700" placeholder="https://…/playlist.m3u8 또는 .mp4"'), true) +
      field("공개 라이브 미리보기 URL", input("previewUrl", b.previewUrl || "", "url", 'maxlength="700" placeholder="https://…/preview.m3u8"'), true) +
      note("로그인 전에 보여줄 별도의 공개 HLS·MP4 영상을 연결하세요. 방송 중 갱신되는 썸네일 주소도 사용할 수 있습니다.");
  }
  // 신청 마감이 지난 상품은 새 방송에 넣을 수 없다(서버 편성 규칙과 같음).
  const closedSale = (p) => !!p.deadline && Date.parse(p.deadline) < Date.now();
  function broadcastForm() {
    let start = new Date(Date.now() + 3600000);
    while (
      shows.filter(
        (b) => fixedKst(b.start).slice(0, 10) === fixedKst(start).slice(0, 10),
      ).length >= 1
    )
      start = new Date(start.valueOf() + 86400000);
    const offerInputs = products
      .map(
        (p, i) =>
          '<div class="op-offer' + (closedSale(p) ? " is-closed" : "") + '" data-offer="' +
          text(p.id) +
          '" data-pick-name="' +
          text((p.name + " " + (p.unit || "") + " " + (p.supplier || "")).toLowerCase()) +
          '" data-pick-kind="' +
          text(p.kind || "기타") +
          '"><label class="op-check"><input name="productIds" type="checkbox" value="' +
          text(p.id) +
          '"' + (closedSale(p) ? " disabled" : "") + '>' +
          text(p.name) + (closedSale(p) ? ' <span class="op-badge">판매 마감</span>' : "") +
          ' <small class="op-muted">' +
          text((p.kind || "기타") + " · " + (p.unit || "") + " · 특가 " + won(p.live)) +
          "</small></label>" +
          '<div class="op-fields" hidden>' +
          field(
            "회차 특가 (원 · 선택)",
            input(
              "offerPrice" + i,
              "",
              "number",
              'min="1" step="1" placeholder="' + text(won(p.live)) + '"',
            ),
          ) +
          field(
            "회차 판매 한도 (개 · 선택)",
            input(
              "offerLimit" + i,
              "",
              "number",
              'min="1" step="1" placeholder="배정 재고까지"',
            ),
          ) +
          "</div></div>",
      )
      .join("");
    open(
      "본사 방송 편성",
      form(
        "broadcast",
        note("방송 제목은 방송일의 날짜·요일로 자동 입력됩니다 (예: 12월 5일 토요일). 라이브는 하루 한 방송, 상품 20~30개를 소개합니다.") +
          field(
            "시작 예정 (한국시간)",
            input("start", fixedKst(start), "datetime-local"),
          ) +
          field("썸네일 파일", input("image", "/media/live.webp")) +
          broadcastStreamFields() +
          '<fieldset class="op-options op-wide op-live-picker" data-live-picker><legend>방송 상품 · 회차 특가</legend>' +
          pickerTools(data.kinds || []) +
          '<div class="op-pick-list">' +
          offerInputs +
          "</div></fieldset>" +
          livePickerNote(),
        "방송 편성",
      ),
    );
  }
  const sourceChoices = [
    ["storeqr", "점포 QR"],
    ["bagqr", "픽업 봉투 QR"],
    ["kakao", "카카오 채널"],
    ["karrot", "당근 동네광고"],
    ["partner", "지역 제휴"],
    ["referral", "회원 추천"],
  ];
  function couponForm(id, kind = "discount") {
    const c = (data.ops.coupons || []).find((c) => c.code === id);
    const type = c?.kind || kind;
    const invite = type === "invite";
    open(
      (id ? "수정 · " : "발급 · ") + (invite ? "폐쇄몰 추천 링크" : "할인 쿠폰"),
      (invite
        ? note(
            "추천 링크로 가입하거나 코드를 등록한 고객은 초대 회원가(폐쇄몰 가격)로 구매하고 " +
              (admin ? "지정한 픽업점" : storeName(u.storeId)) +
              " 고객으로 연결됩니다.",
          )
        : note(
            admin
              ? "점포를 지정하면 그 픽업점 주문에만 쓸 수 있습니다."
              : storeName(u.storeId) + " 주문에만 쓸 수 있는 쿠폰입니다. 점주 발급 한도는 5,000원입니다.",
          )) +
        form(
          "coupon",
          hidden("kind", type) +
            field(
              invite ? "초대 코드" : "쿠폰 코드",
              input(
                "code",
                id,
                "text",
                id
                  ? "readonly"
                  : 'maxlength="32" pattern="[a-zA-Z0-9\\-]{3,32}" placeholder="비우면 자동 생성"',
              ),
            ) +
            field(
              "이름 (관리용)",
              input(
                "label",
                c?.label || "",
                "text",
                'maxlength="40" placeholder="' +
                  (invite ? "예: 단골 손님 초대" : "예: 주말 픽업 감사") +
                  '"',
              ),
            ) +
            (invite
              ? hidden("amount", 0) +
                field("유입 경로", select("source", sourceChoices, c?.source || "storeqr"))
              : field(
                  "할인액 (원)",
                  input(
                    "amount",
                    c?.amount || 1000,
                    "number",
                    'required min="1" step="1" max="' + (admin ? 1000000 : 5000) + '"',
                  ),
                )) +
            (admin
              ? field(
                  "사용 점포",
                  select("storeId", [["", "전체 점포"], ...storeChoices], c?.storeId || ""),
                )
              : "") +
            field("만료일 (선택)", input("expires", c?.expires || "", "date", "")) +
            field(
              "사용 상태",
              select(
                "enabled",
                [
                  ["yes", "사용 가능"],
                  ["no", "사용 중지"],
                ],
                c && !c.enabled ? "no" : "yes",
              ),
            ),
          id ? "변경 저장" : invite ? "추천 링크 발급" : "쿠폰 발급",
        ),
    );
  }
  function inviteUrl(c, sid) {
    const url = new URL("/", location.origin);
    url.searchParams.set("store", sid);
    url.searchParams.set("source", c.source || "referral");
    const published = (data.mallStores || []).includes(sid);
    if (published) url.searchParams.set("mall", sid);
    url.searchParams.set(c.kind === "discount" ? "coupon" : "invite", c.code);
    if (!published) url.hash = "home";
    return url.href;
  }
  function inviteLink(code) {
    const c = (data.ops.coupons || []).find((x) => x.code === code);
    const sid = c.storeId || u.storeId || data.storeId;
    const href = inviteUrl(c, sid);
    const published = (data.mallStores || []).includes(sid);
    const discount = c.kind === "discount";
    const message = discount
      ? storeName(sid) +
        " 공동구매 할인가 링크입니다.\n이 링크로 들어오면 회원 공구가로 장보고 " +
        storeName(sid) +
        "에서 찾아가실 수 있어요. " +
        (published
          ? "몰 할인가가 자동 적용됩니다."
          : `결제 때 쿠폰 ${c.code}을 입력하면 최대 ${won(c.amount)} 더 할인됩니다(회원당 1회).`) + "\n" +
        href
      : storeName(sid) +
        (published ? " 콘브리오몰에 초대합니다.\n할인 접속 링크로 열어 장보고 " : " 회원 전용 공동구매에 초대합니다.\n아래 링크로 가입하면 회원 공구가로 장보고 ") +
        storeName(sid) +
        "에서 찾아가실 수 있어요.\n초대 코드 " +
        c.code +
        "\n" +
        href;
    open(
      (discount ? "할인가 링크 · " : "폐쇄몰 추천 링크 · ") + (c.label || c.code),
      note(
        discount
          ? "링크로 들어온 고객은 이 점포에서 할인가(회원 공구가)를 봅니다. 링크 없이 들어온 비회원·일반 회원은 정상가를 봅니다."
          : "링크로 가입하거나 코드를 등록한 고객은 이 점포의 초대 회원으로 연결돼 할인가로 구매합니다.",
      ) +
        '<div class="op-fields">' +
        field(discount ? "할인가 링크" : "추천 링크", '<input name="inviteUrl" readonly value="' + text(href) + '">', true) +
        field("안내문", '<textarea name="shareText" readonly>' + text(message) + "</textarea>", true) +
        '</div><div class="op-share"><img width="150" height="150" alt="' +
        (discount ? "할인가 링크 QR" : "추천 링크 QR") +
        '" src="/api/qr?' +
        text(
          new URLSearchParams({
            store: sid,
            source: c.source || "referral",
            invite: c.code,
            page: published ? "mall" : "shop",
          }).toString(),
        ) +
        '"><div><strong>' +
        text(c.code) +
        '</strong><p class="op-muted">' +
        (discount ? "사용 " + count(c.used) + "건" : "가입 " + count(c.joined) + "명") +
        " · " +
        (c.expires ? c.expires + "까지" : "기한 없음") +
        (c.enabled ? "" : " · 사용 중지") +
        "</p>" +
        button("copyShare", "안내문 · 링크 복사") +
        "</div></div>",
    );
  }
  function syncCoupon() {}
  function templateForm(key) {
    const templateKey = key || "order";
    const t = (data.ops.templates || []).find((x) => x.key === templateKey);
    open(
      "정보성 알림톡 템플릿",
      note("시연 승인 · 실제 운영에는 발송사의 템플릿 승인이 필요합니다.") +
        form(
          "template",
          field(
            "메시지 목적",
            select(
              "key",
              Object.entries(messageTemplates).map(([key, [name]]) => [
                key,
                name,
              ]),
              templateKey,
            ),
          ) +
            field(
              "시연 승인 상태",
              select(
                "approved",
                [
                  ["yes", "시연 승인"],
                  ["no", "승인 대기"],
                ],
                t?.approved ? "yes" : "no",
              ),
            ) +
            field(
              "안내 본문",
              area("body", t?.body || messageTemplates[templateKey][1]),
              true,
            ),
          "템플릿 저장",
        ),
    );
  }
  function shareForm(id) {
    const activeShows = shows.filter(
      (s) => s.storeIds.some((v) => same(v, id)) && s.state !== "rehearsal",
    );
    const validProducts = products.filter((p) =>
      p.allocations.some((a) => same(a.storeId, id) && a.enabled && !a.closed),
    );
    open(
      storeName(id) + " 공구 공유",
      hidden("shareStore", id) +
        '<div class="op-fields">' +
        field(
          "유입 경로",
          select("shareSource", [
            ["kakao", "카카오 채널"],
            ["karrot", "당근 동네광고"],
            ["partner", "지역 제휴"],
            ["storeqr", "점포 QR"],
            ["bagqr", "픽업 봉투 QR"],
            ["referral", "회원 추천"],
          ]),
        ) +
        field(
          "안내할 페이지",
          select("sharePage", [
            ["shop", "오늘의 공구"],
            ...activeShows.map((s) => ["live/" + s.id, s.title]),
            ...validProducts.map((p) => ["product/" + p.id, p.name]),
          ]),
        ) +
        field(
          "안내문",
          '<textarea name="shareText" readonly></textarea>',
          true,
        ) +
        '</div><div class="op-share"><img width="150" height="150" alt="점포 초대 QR" data-qr><div><strong>점포 초대 QR</strong><p class="op-muted">스캔하면 이 점포의 공동구매를 확인할 수 있어요.</p>' +
        button("copyShare", "안내문 · 링크 복사") +
        "</div></div>",
    );
    updateShare();
  }
  function updateShare() {
    const id = dlg.querySelector('[name="shareStore"]').value,
      source = dlg.querySelector('[name="shareSource"]').value;
    const page = dlg.querySelector('[name="sharePage"]'),
      url = new URL("/", location.origin);
    url.searchParams.set("store", id);
    url.searchParams.set("source", source);
    if (data.demoInvite) url.searchParams.set("invite", data.demoInvite);
    url.hash = page.value;
    const store = find(stores, id);
    dlg.querySelector('[name="shareText"]').value =
      store.name +
      "에서 함께해요. " +
      page.selectedOptions[0].textContent +
      "\n픽업 안내 " +
      store.hours +
      " · " +
      store.address +
      "\n" +
      url.href;
    dlg.querySelector("[data-qr]").src =
      "/api/qr?" + new URLSearchParams({ store: id, source, page: page.value });
  }
  async function copyShare() {
    const field = dlg.querySelector('[name="shareText"]');
    try {
      await navigator.clipboard.writeText(field.value);
      helpers.toast("안내문과 링크를 복사했습니다.");
    } catch {
      field.focus();
      field.select();
      helpers.toast("선택한 안내문을 복사해 주세요.");
    }
  }
  function broadcastDetail(id) {
    const b = find(shows, id);
    const next =
      {
        scheduled: ["rehearsal", "live"],
        rehearsal: ["live", "scheduled"],
        live: ["paused", "ended"],
        paused: ["live", "ended"],
        ended: ["processing", "vod"],
        processing: ["vod"],
        vod: [],
      }[b.state] || [];
    const content =
      note(b.provider === "ivs" ? "IVS 채널과 연결한 OBS에서 송출을 시작하세요. 여기서는 시청 페이지와 판매 상태를 관리합니다." : "시연 방송 · 예시 영상 재생") +
      facts([
        ["방송 상태", label(b.state)],
        ["편성 시각", time(b.start)],
        ["회차 상품", (b.productIds || []).map(productName).join(", ")],
        ["참여 점포", (b.storeIds || []).map(storeName).join(", ")],
      ]);
    const offers = Array.isArray(b.offers) ? b.offers : [];
    const prices = (b.productIds || []).map((pid) => {
      const offer = offers.find((o) => same(o.productId, pid)),
        p = find(products, pid);
      return [
        text(productName(pid)),
        text(won(offer?.price ?? p?.live)),
        offer?.limit == null
          ? "배정 재고까지"
          : text(count(offer.limit)) + "개",
      ];
    });
    open(
      b.title,
      content +
        table(["회차 상품", "특가", "판매 한도"], prices) +
        '<details class="op-more"><summary>송출·다시보기 설정</summary>' +
        form("broadcastStream", hidden("broadcastId", id) + broadcastStreamFields(b), "재생 주소 저장") + "</details>" +
        (["scheduled", "rehearsal", "live", "paused"].includes(b.state) ?
          '<section class="op-card op-feature-board" data-feature-board="' + text(id) + '"><header class="op-cardhead"><h2>상품 소개 진행</h2><span class="op-muted">누르는 즉시 시청 화면의 ‘지금 소개 중’ 상품이 바뀝니다.</span></header><ol class="op-feature-list">' +
            (b.productIds || []).map((pid, n) => '<li><span class="op-feature-no">' + (n + 1) + '</span><span class="op-feature-name">' + text(productName(pid)) + '</span><button type="button" class="op-btn' + (same(b.featuredProduct, pid) ? ' primary' : '') + '" data-do="feature" data-id="' + text(id) + '" data-product="' + text(pid) + '" aria-pressed="' + same(b.featuredProduct, pid) + '">' + (same(b.featuredProduct, pid) ? '소개 중' : '지금 소개') + '</button></li>').join("") +
            '</ol><button type="button" class="op-btn" data-do="feature" data-id="' + text(id) + '" data-product="">소개 해제</button></section>'
          : "") +
        (next.length
          ? form(
              "broadcastState",
              hidden("broadcastId", id) +
                field(
                  "방송 상태 변경",
                  select(
                    "state",
                    next.map((k) => [k, label(k)]),
                  ),
                  true,
                ),
              "상태 변경",
            )
          : "") +
        (b.state === "live"
          ? button("liveMessage", "방송 시작 알림 작성", id)
          : "") +
        (["scheduled", "rehearsal"].includes(b.state)
          ? button("deleteShow", "회차 삭제", id, "danger") +
            '<details class="op-more"><summary>편성 정보 수정</summary>' +
            form(
              "broadcastEdit",
              hidden("broadcastId", id) +
                note("방송 제목은 시작 예정일의 날짜·요일로 자동으로 바뀝니다.") +
                field(
                  "시작 예정 (한국시간)",
                  input("start", fixedKst(b.start), "datetime-local"),
                ) +
                field("썸네일 파일", input("image", b.image)) +
                '<fieldset class="op-options op-wide op-live-picker" data-live-picker><legend>방송 상품</legend>' +
                pickerTools(data.kinds || []) +
                '<div class="op-pick-list">' +
                products
                  .map(
                    (p) =>
                      '<div class="op-offer" data-pick-name="' +
                      text((p.name + " " + (p.unit || "")).toLowerCase()) +
                      '" data-pick-kind="' +
                      text(p.kind || "기타") +
                      '"><label class="op-check"><input name="productIds" type="checkbox" value="' +
                      text(p.id) +
                      '"' +
                      ((b.productIds || []).some((x) => same(x, p.id)) ? " checked" : "") +
                      (closedSale(p) && !(b.productIds || []).some((x) => same(x, p.id)) ? " disabled" : "") +
                      ">" +
                      text(p.name) + (closedSale(p) ? ' <span class="op-badge">판매 마감</span>' : "") +
                      ' <small class="op-muted">' +
                      text((p.kind || "기타") + " · " + (p.unit || "")) +
                      "</small></label></div>",
                  )
                  .join("") +
                "</div></fieldset>" +
                livePickerNote(),
              "편성 수정 저장",
            ) +
            "</details>"
          : "") +
        '<section class="op-card" data-chat-admin="' +
        text(id) +
        '"><header class="op-cardhead"><h2>라이브 채팅 관리</h2>' +
        '<a class="op-btn" href="#live/' +
        text(encodeURIComponent(id)) +
        '" target="_blank" rel="noopener">고객 화면</a></header>' +
        (["live", "paused", "scheduled", "rehearsal", "ended"].includes(b.state)
          ? form(
              "chatHost",
              hidden("broadcastId", id) +
                field(
                  "본사 채팅",
                  input("body", "", "text", 'required maxlength="150" placeholder="시청자에게 안내할 내용"'),
                  true,
                ) +
                '<label class="op-check op-wide"><input type="checkbox" name="pin">상단 공지로 고정</label>',
              "본사 이름으로 보내기",
            )
          : "") +
        '<div data-chat-rows><p class="op-muted">채팅을 불러오는 중입니다.</p></div></section>',
    );
    loadChats(id);
  }
  async function loadChats(id) {
    const box = dlg.querySelector('[data-chat-admin="' + CSS.escape(id) + '"] [data-chat-rows]');
    if (!box) return;
    try {
      const result = await helpers.api(
        "/api/chat?broadcast=" + encodeURIComponent(id),
      );
      box.innerHTML = table(
        ["시각", "작성자", "내용", "상태", "관리"],
        result.chats
          .slice()
          .reverse()
          .map((c) => [
            text(time(c.created)),
            text(c.name),
            text(c.body),
            c.hidden
              ? mark("숨김", "warn")
              : c.pinned
                ? mark("공지 고정")
                : mark("공개"),
            '<div class="op-actions">' +
              (c.hidden
                ? chatButton(c.id, "show", "다시 공개")
                : chatButton(c.id, "hide", "숨기기") +
                  chatButton(c.id, c.pinned ? "unpin" : "pin", c.pinned ? "고정 해제" : "공지 고정")) +
              "</div>",
          ]),
        "아직 채팅이 없습니다.",
      );
    } catch (err) {
      box.innerHTML = blank(err.message);
    }
  }
  const chatButton = (chatId, op, caption) =>
    '<button type="button" class="op-btn"' +
    attr("do", "chatMod") +
    attr("id", chatId) +
    attr("op", op) +
    ">" +
    text(caption) +
    "</button>";
  let messageDraft;
  function compose(memberId = "", orderId = "", broadcastId = "") {
    const order = find(orders, orderId),
      selected = order ? [order.userId] : memberId ? [memberId] : [];
    if (order && !approvedTemplates.length)
      return open(
        "주문 안내",
        note(
          "승인된 정보성 템플릿이 없습니다. 본사 운영 설정에서 템플릿을 확인해 주세요.",
        ),
      );
    const regionChoices = [
      ...new Set(stores.map((s) => s.region).filter(Boolean)),
    ].map((v) => [v, v]);
    const fields =
      field(
        "메시지 목적",
        select(
          "purpose",
          [
            ["promo", "광고 · 상품 홍보"],
            ...(admin ? [["live", "광고 · 방송 시작"]] : []),
            ...(approvedTemplates.length ? [["info", "정보 · 주문 안내"]] : []),
          ],
          order ? "info" : broadcastId ? "live" : "promo",
        ),
      ) +
      field(
        "채널",
        select(
          "channel",
          [
            ["kakao", "카카오 광고성 메시지"],
            ["push", "앱 푸시"],
            ["alimtalk", "정보성 알림톡"],
          ],
          order ? "alimtalk" : "kakao",
        ),
      ) +
      field(
        "대상 점포",
        select(
          "storeId",
          admin ? [["", "전체 점포"], ...storeChoices] : storeChoices,
          order?.storeId || (!admin ? u.storeId : ""),
        ),
      ) +
      (admin
        ? field(
            "대상 지역",
            select("region", [["", "전체 지역"], ...regionChoices]),
          )
        : "") +
      field(
        "방송 회차",
        select(
          "broadcastId",
          [["", "해당 없음"], ...shows.map((b) => [b.id, b.title])],
          broadcastId,
        ),
      ) +
      field(
        "관련 주문",
        select(
          "orderId",
          [
            ["", "해당 없음"],
            ...orders.map((o) => [o.id, o.customer + " · " + orderNo(o.id)]),
          ],
          orderId,
        ),
      ) +
      checkField(
        "선택 회원 (미선택 시 대상 전체)",
        "userIds",
        members.map((m) => [m.id, m.name]),
        selected,
      ) +
      '<div class="op-wide op-fields" data-template-fields hidden>' +
      field(
        "정보성 알림톡 템플릿",
        select(
          "template",
          approvedTemplates.map((t) => [t.key, messageTemplates[t.key][0]]),
        ),
        true,
      ) +
      "</div>" +
      field(
        "발송 내용",
        area(
          "body",
          order
            ? messageTemplates.order[1]
            : broadcastId
              ? "콘브리오 본사 라이브가 시작되었습니다."
              : "",
        ),
        true,
      ) +
      field(
        "시연 예약 시각 (선택 · 한국시간)",
        input("schedule", "", "datetime-local", ""),
        true,
      ) +
      (admin
        ? '<label class="op-check op-wide"><input name="subscribersOnly" type="checkbox">방송 시작 안내를 해당 회차 알림 신청자에게만 보내기</label>'
        : "") +
      '<label class="op-check op-wide"><input name="simulateFailure" type="checkbox">발송 실패 시나리오 테스트</label>';
    open(
      "메시지 작성",
      note("시뮬레이션 · 실제 발송 없음") +
        form("messagePreview", fields, "대상 · 내용 미리보기"),
    );
    syncTemplate();
  }
  function syncTemplate() {
    const form = dlg.querySelector("form"),
      info = form.elements.purpose.value === "info",
      body = form.elements.body,
      channel = form.elements.channel;
    form.querySelector("[data-template-fields]").hidden = !info;
    for (const opt of channel.options)
      opt.disabled = info ? opt.value !== "alimtalk" : opt.value === "alimtalk";
    if (info) {
      if (!body.readOnly) body.dataset.promoBody = body.value;
      body.readOnly = true;
      channel.value = "alimtalk";
      body.value =
        approvedTemplates.find((t) => t.key === form.elements.template.value)
          ?.body || "";
    } else {
      if (body.readOnly) body.value = body.dataset.promoBody || "";
      body.readOnly = false;
      if (channel.value === "alimtalk") channel.value = "kakao";
    }
  }
  function messageReview(draft, preview) {
    messageDraft = draft;
    const excluded =
      Object.entries(preview.excluded || {})
        .map(([k, v]) => k + " " + count(v) + "명")
        .join(", ") || "없음";
    open(
      "발송 미리보기",
      facts([
        ["선택 회원", count(preview.selected) + "명"],
        ["실제 발송 가능", count(preview.eligible) + "명"],
        ["제외 사유", excluded],
        ["발송 채널", label(draft.channel)],
        [
          "예상 비용",
          preview.cost == null ? "발송사 연결 후 계산" : won(preview.cost),
        ],
        ["예약", draft.schedule ? time(draft.schedule) : "즉시 시연"],
      ]) +
        note(draft.body) +
        '<div class="op-formfoot">' +
        button("close", "닫기") +
        (preview.eligible
          ? button("sendMessage", "시연 발송 확정", "", "primary")
          : "") +
        '</div><p class="op-feedback" role="alert"></p>',
    );
  }
  function confirmed(action, title, body, params, caption) {
    const inputs = Object.entries(params)
      .map(([k, v]) => hidden(k, v))
      .join("");
    open(
      title,
      note(body) + form(action, inputs, caption, button("close", "돌아가기")),
    );
  }
  function drawer(showing = !side.classList.contains("open")) {
    side.classList.toggle("open", showing);
    scope.querySelector(".op-veil").classList.toggle("open", showing);
    scope.querySelector(".op-body").inert = showing;
    menuButton.setAttribute("aria-expanded", String(showing));
    if (showing) {
      side.setAttribute("role", "dialog");
      side.setAttribute("aria-modal", "true");
      closeMenu.focus();
    } else {
      side.removeAttribute("role");
      side.removeAttribute("aria-modal");
      if (mobileMenu.matches) menuButton.focus();
    }
  }
  mobileMenu.addEventListener("change", ({ matches }) => {
    if (!matches && side.classList.contains("open")) drawer(false);
  }, { signal });
  function error(target, msg) {
    const status =
      target.querySelector(".op-feedback") ||
      scope.querySelector(".op-global-error");
    status.textContent = msg || "처리 중 문제가 발생했습니다.";
    helpers.toast(msg || "요청을 처리할 수 없습니다.");
  }
  scope.addEventListener(
    "click",
    async (event) => {
      const trigger = event.target.closest("[data-do]");
      if (!trigger || !scope.contains(trigger)) return;
      const { do: action, id } = trigger.dataset;
      if (action === "close") return dlg.close();
      if (action === "drawer") return drawer();
      if (action === "feature") {
        // 셀러브릭스 라이브처럼 방송 중 ‘지금 소개’를 눌러 시청 화면의 소개 상품을 바로 바꾼다.
        const productId = trigger.dataset.product || "";
        trigger.disabled = true;
        try {
          await post("broadcastFeature", { broadcastId: id, productId });
          const show = shows.find((s) => same(s.id, id));
          if (show) show.featuredProduct = productId;
          for (const b of dlg.querySelectorAll('[data-do="feature"][data-product]')) {
            if (!b.dataset.product) continue;
            const on = b.dataset.product === productId;
            b.classList.toggle("primary", on);
            b.setAttribute("aria-pressed", String(on));
            b.textContent = on ? "소개 중" : "지금 소개";
          }
          helpers.toast(productId ? "소개 상품을 바꿨습니다." : "소개 상품을 해제했습니다.");
        } catch (error) {
          helpers.toast(error.message);
        } finally {
          trigger.disabled = false;
        }
        return;
      }
      if (action === "logout") {
        trigger.disabled = true;
        try {
          await post("logout");
        } catch {
          trigger.disabled = false;
          error(trigger, "로그아웃을 확인하지 못했습니다. 다시 시도해 주세요.");
          return;
        }
        location.hash = "#entry"; // 구매자 로그아웃과 같이 메인(건물) 화면으로
        await helpers.refresh();
        helpers.toast("로그아웃했습니다.");
        return;
      }
      if (action === "navigate") {
        if (scope.querySelector(".op-side.open")) drawer();
        location.hash = "#ops/" + id;
        return;
      }
      try {
        switch (action) {
          case "member":
            return memberDetail(id);
          case "order":
            return orderDetail(id);
          case "product":
            return productForm(id);
          case "allocation":
            return allocationForm(id);
          case "receive":
            return receiveForm(id);
          case "settleDetail":
            return settlementDetail(id);
          case "supplierDetail": {
            const s = find(data.ops.supplierSettlements, id);
            return open(
              "공급사 정산",
              facts([
                ["공급사", s.supplier],
                ["상품", s.name],
                ["입고점", storeName(s.storeId)],
                ["검수 수량", s.quantity],
                ["개당 공급가", won(s.unitCost)],
                ["정산액", won(s.total)],
              ]) + settlementForm("settleSupplier", s),
            );
          }
          case "store":
            return storeForm(id);
          case "coupon":
            return couponForm(id, trigger.dataset.kind);
          case "inviteLink":
            return inviteLink(id);
          case "template":
            return templateForm(id);
          case "supplier": {
            const s = (data.ops.supplierDetails || []).find(
              (x) => x.name === id,
            );
            return open(
              id ? "공급사 수정" : "공급사 등록",
              form(
                "supplier",
                field(
                  "공급사명",
                  input(
                    "name",
                    id,
                    "text",
                    id ? "required readonly" : "required",
                  ),
                ) +
                  field(
                    "발주 연락처",
                    input("contact", s?.contact, "text", 'maxlength="120"'),
                  ),
                "공급사 저장",
              ),
            );
          }
          case "storeShare":
            return shareForm(id);
          case "copyShare":
            return await copyShare();
          case "newShow":
            return broadcastForm();
          case "deleteShow": {
            if (!confirm("방송 전 회차를 삭제할까요? 편성 상품과 알림 신청도 함께 지워집니다.")) return;
            trigger.disabled = true;
            await post("broadcastDelete", { broadcastId: id });
            dlg.close();
            await helpers.refresh();
            return helpers.toast("방송 회차를 삭제했습니다.");
          }
          case "show":
            return broadcastDetail(id);
          case "compose":
            return compose(id);
          case "messageHistory": {
            const m = find(messages, id),
              history = m.history?.length ? m.history : [m];
            return open(
              "발송 시도 이력",
              note(m.body) +
                table(
                  ["시각", "결과", "사유"],
                  history.map((a) => [
                    text(time(a.created)),
                    text(
                      a.status === "scheduled" ? "발송 예약" : label(a.status),
                    ),
                    text(a.reason || "—"),
                  ]),
                ),
            );
          }
          case "orderMessage":
            return compose("", id);
          case "liveMessage":
            return compose("", "", id);
          case "sendMessage":
            if (!messageDraft) return;
            trigger.disabled = true;
            return await finish(
              "message",
              messageDraft,
              "시연 메시지 결과를 기록했습니다.",
            );
          case "prepare":
            return confirmed(
              "prepare",
              "픽업 준비 완료",
              "같은 수령 묶음의 검수 완료 수량을 확인하고 준비 알림을 기록합니다.",
              { groupId: id },
              "준비 완료",
            );
          case "missed":
            return confirmed(
              "missed",
              "미수령 처리",
              "이 수령 묶음을 미수령으로 기록합니다.",
              { groupId: id },
              "미수령 확정",
            );
          case "retry":
            return confirmed(
              "retry",
              "시연 재발송",
              "실패한 시연 메시지의 발송 요건을 다시 확인합니다.",
              { id },
              "재시도",
            );
          case "refundReject":
            return open(
              "환불 반려",
              note("반려 사유는 고객 알림함과 주문 내역에 표시됩니다.") +
                form(
                  "refundReject",
                  hidden("id", id) +
                    field(
                      "반려 사유",
                      '<textarea name="answer" required maxlength="300">수령 완료 후 확인된 상품 상태로는 환불 기준에 해당하지 않습니다.</textarea>',
                      true,
                    ),
                  "반려 확정",
                ),
            );
          case "lead": {
            const l = (data.ops.leads || []).find((x) => same(x.id, id));
            return open(
              l.name + " 가맹 상담",
              note(l.body) +
                form(
                  "leadUpdate",
                  hidden("id", id) +
                    field(
                      "상담 단계",
                      select("status", Object.entries(leadStage), l.status),
                    ) +
                    field(
                      "상담 메모",
                      '<textarea name="memo" maxlength="1000">' +
                        text(l.memo) +
                        "</textarea>",
                      true,
                    ),
                  "상담 기록 저장",
                ),
            );
          }
          case "chatMod":
            await post("chatModerate", {
              id: Number(id),
              op: trigger.dataset.op,
            });
            helpers.toast("채팅 상태를 변경했습니다.");
            return loadChats(
              trigger.closest("[data-chat-admin]").dataset.chatAdmin,
            );
          case "refund":
            return confirmed(
              "refund",
              "환불 승인",
              "주문과 정산에 환불 금액을 반영합니다.",
              { id },
              "환불 승인",
            );
          case "reply": {
            const ticket = find(tickets, id);
            return open(
              "문의 답변",
              note(ticket.body) +
                form(
                  "reply",
                  hidden("id", id) +
                    field("답변", area("reply", ticket.reply), true),
                  "답변 저장",
                ),
            );
          }
          case "supplyRequest":
            return open(
              "점포 요청 · " + productName(id),
              form(
                "supplyRequest",
                hidden("productId", id) +
                  field(
                    "요청 점포",
                    select("storeId", storeChoices, u.storeId),
                  ) +
                  field("요청 내용", area("body"), true),
                "요청 등록",
              ),
            );
          case "requestRefund": {
            const order = find(orders, id);
            return open(
              "환불 요청",
              form(
                "refundRequest",
                hidden("orderId", id) +
                  field(
                    "상품",
                    select(
                      "productId",
                      order.items
                        .filter((i) => i.quantity > (i.refunded || 0))
                        .map((i) => [
                          i.productId,
                          i.name +
                            " · 잔여 " +
                            (i.quantity - (i.refunded || 0)) +
                            "개",
                        ]),
                    ),
                  ) +
                  field("요청 수량", number("quantity", 1, 1)),
                "환불 요청",
              ),
            );
          }
        }
      } catch (err) {
        trigger.disabled = false;
        error(dlg.open ? dlg : view, err.message);
      }
    },
    { signal },
  );
  scope.addEventListener(
    "submit",
    async (event) => {
      const frm = event.target.closest("form[data-form]");
      if (!frm) return;
      event.preventDefault();
      const submit = frm.querySelector('[type="submit"]');
      if (submit.disabled) return;
      submit.disabled = true;
      const payload = new FormData(frm),
        obj = Object.fromEntries(payload.entries()),
        action = frm.dataset.form;
      try {
        if (action === "talkPreview") {
          obj.key=requestKey();
          const result=await post(action,obj);
          const destination=obj.kind==="head" ? "본사 지점 선택 화면" : obj.kind==="branch" ? storeName(obj.storeId)+" 공동구매" : "주문·수령번호";
          const confirmBody=Object.entries(obj).map(([key,value])=>hidden(key,value)).join("")+hidden("expected",result.eligible);
          return open("발송 확인",facts([["연결 화면",destination],["수신 대상",count(result.eligible)+"명"],["연락처 제외·중복",count(result.excluded)+"명"],["잔여 발송권",count(result.balance)+"건"]])+
            (result.eligible && result.balance>=result.eligible ? form("talkSend",confirmBody,data.demo?"시연 발송":"발송 접수") : note(result.eligible?"발송권을 충전해 주세요.":"발송할 대상이 없습니다.")));
        }
        if (action === "shareRate") obj.rate = obj.rate === "" ? null : Math.round(Number(obj.rate) * 100);
        for (const k of [
          "handling",
          "extra",
          "reward",
          "regular",
          "member",
          "live",
          "stock",
          "received",
          "damaged",
          "missing",
          "quantity",
          "amount",
          "expected",
        ])
          if (k in obj) obj[k] = Number(obj[k]);
        for (const k of ["enabled", "invited", "disabled", "approved"])
          if (k in obj) obj[k] = obj[k] === "yes";
        if (action === "allocation") {
          obj.originalStock = Number(obj.originalStock);
          obj.addRound = obj.addRound === "yes";
          delete obj.currentTotal;
        }
        for (const k of ["deadline", "start", "schedule"])
          if (obj[k]) obj[k] = isoKst(obj[k]);
        if (action === "product") {
          obj.storeIds = payload.getAll("storeIds");
          obj.keepAllocations =
            action === "product" &&
            Boolean(obj.id) &&
            !payload.has("editAllocations");
          if (!obj.storeIds.length && !obj.keepAllocations)
            throw Error("참여할 픽업점을 선택하세요.");
        }
        if (action === "product") {
          obj.unitCost = obj.unitCost === "" ? null : Number(obj.unitCost);
          obj.comparison = payload.has("useComparison")
            ? {
                source: obj.compSource,
                url: obj.compUrl,
                price: Number(obj.compPrice),
                shipping: Number(obj.compShipping),
                unit: obj.compUnit,
                conditions: obj.compConditions,
                checkedAt: isoKst(obj.compCheckedAt),
                verified: payload.has("compVerified"),
              }
            : null;
          for (const name of Object.keys(obj))
            if (name.startsWith("comp") && name !== "comparison")
              delete obj[name];
          if (
            obj.comparison?.verified &&
            obj.comparison.unit.trim() !== obj.unit.trim()
          )
            throw Error(
              "검증한 비교 구성을 판매 상품의 구성 · 단위와 일치시켜 주세요.",
            );
        }
        if (action === "broadcast") {
          obj.productIds = payload.getAll("productIds");
          if (!obj.productIds.length) throw Error("방송 상품을 선택하세요.");
          obj.offers = [];
          for (const [index, p] of products.entries()) {
            if (!obj.productIds.includes(p.id)) continue;
            const price = payload.get("offerPrice" + index),
              limit = payload.get("offerLimit" + index);
            if (price || limit)
              obj.offers.push({
                productId: p.id,
                price: price ? Number(price) : p.live,
                limit: limit ? Number(limit) : null,
              });
          }
          for (const name of Object.keys(obj))
            if (/^offer(?:Price|Limit)\d+$/.test(name)) delete obj[name];
        }
        if (action === "procureConfirm") {
          const { demand, revision } = await post("procurePreview", obj);
          const total = sum(demand, (row) => row.ordered);
          return open(
            "공구 마감 · 발주 확정",
            facts([["선택한 점포", storeName(obj.storeId)], ["신규 발주 수량", count(total) + "개"]]) +
              table(
                ["점포", "공급사", "주문 품목", "수령일", "발주 수량"],
                demand.map((row) => [
                  text(storeName(row.storeId)), text(row.supplier), text(row.name),
                  text(date(row.date)), text(count(row.ordered)),
                ]),
                "새로 발주할 품목이 없습니다.",
              ) +
              (total ? form("procure", hidden("storeId", obj.storeId) + hidden("revision", revision), "마감 후 발주 확정") : ""),
          );
        }
        if (action === "procure") {
          obj.close = true;
          if (!obj.storeId) delete obj.storeId;
        }
        if (action === "messagePreview") {
          obj.userIds = payload.getAll("userIds");
          if (!obj.userIds.length) delete obj.userIds;
          obj.simulateFailure = payload.has("simulateFailure");
          obj.subscribersOnly =
            obj.purpose === "live" && payload.has("subscribersOnly");
          if (obj.purpose !== "info") delete obj.template;
          ["orderId", "broadcastId", "region", "storeId", "schedule"].forEach(
            (k) => {
              if (!obj[k]) delete obj[k];
            },
          );
          obj.key = requestKey();
          if (
            obj.purpose === "info" &&
            (!obj.orderId || obj.channel !== "alimtalk")
          )
            throw Error("주문 안내는 관련 주문과 정보성 알림톡을 선택하세요.");
          if (obj.purpose !== "info" && obj.channel === "alimtalk")
            throw Error("광고 안내는 광고성 메시지 또는 앱 푸시를 선택하세요.");
          if (obj.purpose === "live" && !obj.broadcastId)
            throw Error("진행 중인 방송 회차를 선택하세요.");
          return messageReview(obj, await post("messagePreview", obj));
        }
        if (action === "chatHost") {
          await post("chat", {
            broadcastId: obj.broadcastId,
            body: obj.body,
            pin: payload.has("pin"),
          });
          frm.reset();
          helpers.toast("본사 채팅을 보냈습니다.");
          return loadChats(obj.broadcastId);
        }
        if (action === "broadcastEdit") {
          obj.productIds = payload.getAll("productIds");
          if (!obj.productIds.length) throw Error("방송 상품을 선택하세요.");
        }
        if (action === "pickup") obj.code = String(obj.code).trim();
        const done = {
          talkTopup:"충전 요청을 등록했습니다.",
          talkApprove:"충전을 승인했습니다.",
          talkSend:data.demo?"시연 발송을 완료했습니다.":"발송을 접수했습니다.",
          mallSave: "콘브리오몰을 저장했습니다.",
          shareRate: "가맹점 배분률을 저장했습니다.",
          siteAppearance: {
            building: "빌딩 디자인을 적용했습니다.",
            margins: "PC 여백 이미지를 적용했습니다.",
            entrance: "사이트 설정을 저장했습니다.",
            franchise: "가맹점 안내를 저장했습니다.",
            buyer: "구매자 홈을 저장했습니다.",
            font: "앱 전체 글꼴을 바꿨습니다.",
          }[obj.scope],
          product: "상품을 저장했습니다.",
          allocation: "점포 배정을 저장했습니다.",
          procure: "발주를 확정했습니다.",
          receive: "입고 검수를 기록했습니다.",
          prepare: "픽업 준비를 완료했습니다.",
          pickup: "수령을 확인했습니다.",
          settle: "정산 상태를 저장했습니다.",
          reply: "답변을 저장했습니다.",
          settings: "정산 정책을 저장했습니다.",
          refundRequest: "환불을 요청했습니다.",
          refundReject: "환불 요청을 반려했습니다.",
          coupon: obj.kind === "invite" ? "추천 링크를 저장했습니다. ‘링크 · QR’에서 공유하세요." : "쿠폰을 저장했습니다.",
          leadUpdate: "가맹 상담 기록을 저장했습니다.",
          broadcastEdit: "방송 편성을 수정했습니다.",
          broadcastStream: "방송 재생 주소를 저장했습니다.",
          broadcastFeature: "소개 상품을 변경했습니다.",
          refund: "환불을 승인했습니다.",
        };
        await finish(action, obj, done[action] || "변경 사항을 반영했습니다.");
      } catch (err) {
        error(frm, err.message);
      } finally {
        submit.disabled = false;
      }
    },
    { signal },
  );
  scope.addEventListener(
    "input",
    (event) => {
      if (event.target.form?.dataset.form === "allocation")
        drawAllocationSummary(event.target.form);
      if (event.target.matches('select[name="font"]')) {
        const chosen = (data.ops.fonts || []).find((font) => font.id === event.target.value);
        const sample = event.target.form.querySelector(".op-font-sample");
        if (chosen && sample) sample.style.fontFamily = JSON.stringify(chosen.family);
      }
      if (
        [
          "memberSearch",
          "storeSearch",
          "inviteSearch",
          "consentSearch",
          "sourceSearch",
        ].includes(event.target.name)
      )
        drawMembers();
      if (["orderSearch", "orderState"].includes(event.target.name))
        drawOrders();
      if (["leadSearch", "leadState"].includes(event.target.name)) drawLeads();
      if (
        ["settleStart", "settleEnd", "settleStore"].includes(event.target.name)
      )
        drawSettlements();
      if (["shareSource", "sharePage"].includes(event.target.name))
        updateShare();
      if (event.target.name === "editAllocations")
        dlg.querySelector("[data-allocation-fields]").hidden =
          !event.target.checked;
      if (event.target.name === "useComparison") {
        const group = dlg.querySelector("[data-comparison-fields]");
        group.hidden = group.disabled = !event.target.checked;
      }
      if (["purpose", "template"].includes(event.target.name)) syncTemplate();
      if (
        event.target.name === "productIds" &&
        event.target.closest("[data-offer]")
      )
        event.target
          .closest("[data-offer]")
          .querySelector(".op-fields").hidden = !event.target.checked;
      if (
        event.target.name === "kind" &&
        event.target.closest('[data-form="coupon"]')
      )
        syncCoupon();
      if (
        event.target.name === "key" &&
        event.target.closest('[data-form="template"]')
      ) {
        const t = (data.ops.templates || []).find(
            (x) => x.key === event.target.value,
          ),
          f = event.target.form;
        f.elements.body.value =
          t?.body || messageTemplates[event.target.value][1];
        f.elements.approved.value = t?.approved ? "yes" : "no";
      }
    },
    { signal },
  );
  scope.addEventListener(
    "keydown",
    (event) => {
      if (dlg.open || !side.classList.contains("open")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        drawer(false);
      }
      if (event.key !== "Tab") return;
      const focusable = [...side.querySelectorAll('a[href], button:not(:disabled), summary')]
        .filter((el) => el.getClientRects().length && (el.matches("summary") || !el.closest("details:not([open])")));
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey ? event.target !== first : event.target !== last) return;
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    },
    { signal },
  );
}
