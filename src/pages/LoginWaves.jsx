// 2026-12-03 01:30 (+07): bỏ sóng góc phải/mép phải, nâng cao và làm nhạt các lớp sóng đáy cho giống mockup.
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
          <stop offset="0" stopColor="#d3efe6" />
          <stop offset="1" stopColor="#ecf8f5" />
        </linearGradient>
        <linearGradient id="lw-tl2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#c4eadf" />
          <stop offset="1" stopColor="#e3f5f0" />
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
          <stop offset="0" stopColor="#dcf3ec" />
          <stop offset="1" stopColor="#a8e1d1" />
        </linearGradient>
        <linearGradient id="lw-b3" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#cdeee3" />
          <stop offset="0.6" stopColor="#a6e1cf" />
          <stop offset="1" stopColor="#7fd3bc" />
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


      {/* đáy: 3 lớp sóng quét ngang, lớp cuối đậm nhất sát mép dưới */}
      <path fill="url(#lw-b1)" d="M0 740 C380 700 760 880 1150 850 C1420 828 1580 740 1672 600 V941 H0 Z" />
      <path fill="url(#lw-b2)" d="M0 800 C300 780 560 915 920 905 C1250 895 1500 800 1672 700 V941 H0 Z" />
      <path fill="url(#lw-b3)" d="M0 890 C400 865 800 930 1100 915 C1400 898 1560 840 1672 790 V941 H0 Z" />
    </svg>
  );
}
