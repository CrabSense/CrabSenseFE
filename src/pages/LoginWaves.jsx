// 2026-12-03 01:40 (+07): tăng độ đậm sóng thêm ~22% để thẻ đăng nhập và các khối nổi bật hơn.
export const LOGIN_WAVE_BASE = "#f4faf9";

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
          <stop offset="0" stopColor="#b6e4d7" />
          <stop offset="1" stopColor="#c9ebe3" />
        </linearGradient>
        <linearGradient id="lw-tl2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#aae1d2" />
          <stop offset="1" stopColor="#c2e9df" />
        </linearGradient>
        <linearGradient id="lw-tr" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b6e4d9" />
          <stop offset="1" stopColor="#cfeee6" />
        </linearGradient>
        <linearGradient id="lw-b1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#cbece4" />
          <stop offset="1" stopColor="#b7e5d9" />
        </linearGradient>
        <linearGradient id="lw-b2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#bde8dc" />
          <stop offset="1" stopColor="#94dac7" />
        </linearGradient>
        <linearGradient id="lw-b3" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b1e4d5" />
          <stop offset="0.6" stopColor="#93dac5" />
          <stop offset="1" stopColor="#74cfb6" />
        </linearGradient>
        <linearGradient id="lw-r" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#93d9c5" />
          <stop offset="1" stopColor="#bae7da" />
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
