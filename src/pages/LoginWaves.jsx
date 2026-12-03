// 2026-12-03 01:55 (+07): góc trên trái sáng và thoáng hơn (bớt chìm).
// 2026-12-03 01:50 (+07): mỗi lớp sóng chuyển màu dần nhiều điểm dừng (nhạt ở đỉnh sóng, đậm dần về đáy/phải), không còn 1 màu phẳng.
export const LOGIN_WAVE_BASE = "#f7fbfb";

export default function LoginWaves() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1672 941"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <defs>
        <linearGradient id="lw-tl" gradientUnits="userSpaceOnUse" x1="0" y1="310" x2="460" y2="0">
          <stop offset="0" stopColor="#d2f1e7" />
          <stop offset="0.6" stopColor="#e6f7f2" />
          <stop offset="1" stopColor="#f5fbfa" />
        </linearGradient>
        <linearGradient id="lw-tl2" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="330" y2="0">
          <stop offset="0" stopColor="#c2ebde" />
          <stop offset="0.6" stopColor="#dcf3ec" />
          <stop offset="1" stopColor="#eefaf7" />
        </linearGradient>
        <linearGradient id="lw-b1" gradientUnits="userSpaceOnUse" x1="300" y1="640" x2="1500" y2="941">
          <stop offset="0" stopColor="#f3fbf9" />
          <stop offset="0.5" stopColor="#e2f6f0" />
          <stop offset="1" stopColor="#c6ece0" />
        </linearGradient>
        <linearGradient id="lw-b2" gradientUnits="userSpaceOnUse" x1="200" y1="760" x2="1500" y2="941">
          <stop offset="0" stopColor="#eaf8f3" />
          <stop offset="0.5" stopColor="#cdeee3" />
          <stop offset="1" stopColor="#a3dfcd" />
        </linearGradient>
        <linearGradient id="lw-b3" gradientUnits="userSpaceOnUse" x1="0" y1="850" x2="1672" y2="941">
          <stop offset="0" stopColor="#dbf3ec" />
          <stop offset="0.5" stopColor="#b5e6d7" />
          <stop offset="1" stopColor="#7fd3bc" />
        </linearGradient>
      </defs>
      <rect width="1672" height="941" fill={LOGIN_WAVE_BASE} />

      {/* góc trên trái: 2 lớp cong lớn */}
      <path fill="url(#lw-tl)" d="M0 0 H560 C470 110 360 190 220 250 C130 288 60 300 0 304 Z" />
      <path fill="url(#lw-tl2)" d="M0 0 H400 C340 100 250 170 130 215 C80 233 40 240 0 244 Z" />


      {/* đáy: 3 lớp sóng quét ngang, lớp cuối đậm nhất sát mép dưới */}
      <path fill="url(#lw-b1)" d="M0 740 C380 700 760 880 1150 850 C1420 828 1580 740 1672 600 V941 H0 Z" />
      <path fill="url(#lw-b2)" d="M0 800 C300 780 560 915 920 905 C1250 895 1500 800 1672 700 V941 H0 Z" />
      <path fill="url(#lw-b3)" d="M0 890 C400 865 800 930 1100 915 C1400 898 1560 840 1672 790 V941 H0 Z" />
    </svg>
  );
}
