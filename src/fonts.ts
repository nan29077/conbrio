export const appFonts = [
  {
    id: "gowunbatang",
    title: "고운바탕",
    family: "Gowun Batang",
    file: "gowunbatang-regular.woff2",
  },
  {
    id: "nanummyeongjo",
    title: "나눔명조",
    family: "Nanum Myeongjo",
    file: "nanummyeongjo-regular.woff2",
  },
  {
    id: "notoserifkr",
    title: "Noto Serif KR",
    family: "Noto Serif KR",
    file: "notoserifkr-variable.woff2",
  },
  {
    id: "hahmlet",
    title: "함렛",
    family: "Hahmlet",
    file: "hahmlet-variable.woff2",
  },
  {
    id: "pretendard",
    title: "프리텐다드",
    family: "Pretendard",
    file: "PretendardVariable.woff2",
  },
  {
    id: "notosanskr",
    title: "Noto Sans KR",
    family: "Noto Sans KR",
    file: "notosanskr-variable.woff2",
  },
  {
    id: "nanumgothic",
    title: "나눔고딕",
    family: "Nanum Gothic",
    file: "nanumgothic-regular.woff2",
  },
  {
    id: "ibmplexsanskr",
    title: "IBM Plex Sans KR",
    family: "IBM Plex Sans KR",
    file: "ibmplexsanskr-regular.woff2",
  },
  {
    id: "gowundodum",
    title: "고운돋움",
    family: "Gowun Dodum",
    file: "gowundodum-regular.woff2",
  },
  {
    id: "himelody",
    title: "하이멜로디",
    family: "Hi Melody",
    file: "himelody-regular.woff2",
  },
];

export function findFont(id: unknown) {
  return appFonts.find((font) => font.id === id);
}

export const defaultFont = appFonts[0]!;
