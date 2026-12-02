// 2026-12-03 01:20 (+07): vẽ lại sóng bằng vài đường cong bezier lớn, mượt, chồng lớp như mockup (bỏ bản trace bậc thang).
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
        <linearGradient id="lw-tl" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#bfe9dc" />
          <stop offset="1" stopColor="#e6f6f2" />
        </linearGradient>
        <linearGradient id="lw-tl2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#a9e0d0" />
          <stop offset="1" stopColor="#d9f1ea" />
        </linearGradient>
        <linearGradient id="lw-tr" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d3efe8" />
          <stop offset="1" stopColor="#f3fbf9" />
        </linearGradient>
        <linearGradient id="lw-b1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#eef9f6" />
          <stop offset="1" stopColor="#d4f0e8" />
        </linearGradient>
        <linearGradient id="lw-b2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e1f5ef" />
          <stop offset="1" stopColor="#b9e7da" />
        </linearGradient>
        <linearGradient id="lw-b3" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d3f0e7" />
          <stop offset="0.6" stopColor="#b4e5d6" />
          <stop offset="1" stopColor="#8fd7c2" />
        </linearGradient>
        <linearGradient id="lw-r" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a6e0cf" />
          <stop offset="1" stopColor="#d8f2ea" />
        </linearGradient>
      </defs>
      <rect width="1672" height="941" fill={LOGIN_WAVE_BASE} />

      {/* góc trên trái: 2 lớp cong lớn */}
      <path fill="url(#lw-tl)" d="M0 0 H560 C470 110 360 190 220 250 C130 288 60 300 0 304 Z" />
      <path fill="url(#lw-tl2)" d="M0 0 H400 C340 100 250 170 130 215 C80 233 40 240 0 244 Z" />

      {/* góc trên phải: lớp mờ */}
      <path fill="url(#lw-tr)" d="M1672 0 H1180 C1300 70 1500 130 1672 270 Z" />

      {/* mép phải, phía dưới thẻ */}
      <path fill="url(#lw-r)" d="M1672 620 C1610 690 1580 790 1560 941 H1672 Z" />

      {/* đáy: 3 lớp sóng lớn chồng nhau */}
      <path fill="url(#lw-b1)" d="M0 715 C260 690 560 790 900 860 C1180 915 1450 880 1672 780 V941 H0 Z" />
      <path fill="url(#lw-b2)" d="M0 790 C300 790 620 880 960 905 C1260 925 1500 890 1672 850 V941 H0 Z" />
      <path fill="url(#lw-b3)" d="M0 880 C340 895 700 941 1040 925 C1320 912 1520 880 1672 900 V941 H0 Z" />
    </svg>
  );
}
