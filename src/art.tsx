import { useId } from 'react'
// Original vector thumbnails. Only the standalone demo imports this module.
export function Illustration({ index }: { index: number }) {
  const key = useId().replace(/:/g, '')
  const fill = (s: string) => 'url(#' + key + s + ')'
  const grad = (id: string, colors: string[], angle = 0) => (
    <linearGradient id={key + id} gradientTransform={'rotate(' + angle + ' .5 .5)'}>
      {colors.map((color, i) => (
        <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
      ))}
    </linearGradient>
  )
  const black = fill('black'),
    dark = fill('dark'),
    metal = fill('silver'),
    white = fill('white'),
    mint = fill('mint'),
    clay = fill('clay')
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        {grad('black', ['#16191d', '#43454a', '#101116', '#080a0b'], 35)}
        {grad('dark', ['#111318', '#33353b', '#17191e', '#333335', '#15171b'], -28)}
        {grad('silver', ['#94979c', '#e4e6e9', '#bfc1c8', '#f8f8fb', '#989a9d'], 5)}
        {grad('white', ['#fbfcfc', '#dee2e6', '#bfc4cc'], 85)}
        {grad('mint', ['#537b6f', '#a4beb4', '#bdd2c5', '#a4bcae', '#557467'])}
        {grad('clay', ['#885230', '#d99962', '#b77245', '#744432'])}
        <radialGradient id={key + 'shadow'}>
          <stop stopColor="#0d193a" stopOpacity=".24" />
          <stop offset="1" stopOpacity="0" stopColor="#354863" />
        </radialGradient>
        <radialGradient id={key + 'glass'}>
          <stop stopColor="#090c1a" />
          <stop offset=".65" stopColor="#193439" />
          <stop offset=".78" stopColor="#12141f" />
          <stop offset="1" stopColor="#45515a" />
        </radialGradient>
        <pattern id={key + 'weave'} width="3" height="3" patternUnits="userSpaceOnUse">
          <rect width="3" height="3" fill="#40352c" />
          <path d="M0 0l3 3M0 3L3 0" stroke="#ad8961" strokeWidth=".82" />
        </pattern>
      </defs>
      <ellipse
        cx="60"
        cy={index === 1 ? 90 : 101}
        rx={index === 1 ? 55 : 44}
        ry="8"
        fill={fill('shadow')}
      />
      {
        [
          <g transform="rotate(-13 60 60)">
            <path
              d="M22 74 C-1 0 106 -19 99 72"
              fill="none"
              stroke="#131519"
              strokeWidth="10"
              strokeLinecap="round"
            />
            <path
              d="M20 53 C17 5 88 -10 98 48"
              fill="none"
              stroke={dark}
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path d="M17 53 C15 1 92 -10 101 48" stroke="#777b80" fill="none" strokeWidth="1.3" />
            <g transform="rotate(-15 36 80)">
              <rect x="18" y="58" width="36" height="47" rx="16" fill={black} />
              <rect x="33" y="56" width="22" height="49" rx="10" fill={dark} />
              <ellipse cx="47" cy="80" rx="7" ry="17" fill="#080909" />
              <path d="M34 59Q28 82 35 102" fill="none" stroke="#616161" strokeWidth=".8" />
            </g>
            <g transform="rotate(26 81 83)">
              <rect x="57" y="57" width="30" height="50" rx="14" fill={dark} />
              <rect x="68" y="55" width="32" height="52" rx="15" fill={black} />
              <ellipse cx="85" cy="80" rx="16" ry="25" fill={dark} />
              <path d="M71 69Q78 48 94 61" stroke="#67686b" strokeWidth=".8" fill="none" />
              <path d="M85 58L85 39" stroke="#1b1b20" strokeWidth="7" strokeLinecap="round" />
              <circle cx="87" cy="59" r="1" fill="#000" />
              <path d="M83 47h4" stroke="#cdb17f" strokeWidth="1.6" />
            </g>
          </g>,
          <g transform="rotate(-9 60 60)">
            <path
              d="M7 72L18 64 44 55 60 35Q62 31 69 36Q83 55 99 41L105 44L110 77Q91 95 27 85Q5 84 7 72"
              fill={white}
              stroke="#aaa"
            />
            <path d="M10 72Q24 75 37 66L60 42L77 54 99 45 100 59 63 68 48 77Z" fill="#b4b8bb" />
            <path d="M72 64L104 55L108 71 60 76Z" fill="#ee562b" />
            <path d="M31 59L59 39 68 50 42 65Z" fill="#f3f4f3" />
            <path d="M47 54l8 3m-2-8l8 3m-2-8l8 3" stroke="#6b6d6a" strokeWidth="2.6" />
            <path d="M41 59Q40 72 56 65L99 51 53 73Q29 82 41 59" fill="#1e2529" />
            <path
              d="M7 72Q41 81 78 71L108 67Q114 72 108 80Q82 91 21 84Q6 83 7 72"
              fill={white}
              stroke="#98989a"
            />
            <rect
              x="78"
              y="74"
              width="24"
              height="6"
              rx="3"
              fill="#23262d"
              stroke="#ed5937"
              strokeWidth="2"
            />
            <path
              d="M10 80Q52 92 111 79"
              fill="none"
              stroke="#1c1c1c"
              strokeWidth="3.5"
              strokeDasharray="15 2"
            />
          </g>,
          <g transform="rotate(9 60 60)">
            <rect x="39" y="7" width="42" height="106" rx="13" fill={clay} />
            <rect x="27" y="24" width="66" height="74" rx="19" fill={metal} />
            <rect x="29" y="26" width="62" height="70" rx="18" fill={black} />
            <rect x="93" y="39" width="4" height="14" rx="2" fill={metal} />
            {[
              ['#fc6036', 23],
              ['#bcf351', 17],
              ['#39d8ef', 11],
            ].map(([c, r]) => (
              <circle
                key={c}
                cx="60"
                cy="61"
                r={r}
                fill="none"
                stroke={String(c)}
                strokeWidth="5"
                strokeDasharray={Number(r) * 5.35 + ' 50'}
                strokeLinecap="round"
                transform={'rotate(' + Number(r) * 13 + ' 60 61)'}
              />
            ))}
            <path
              d="M48 51l12 10 5-12"
              fill="none"
              stroke="white"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>,
          <g transform="rotate(-9 60 60)">
            <path d="M20 33V26Q20 21 26 21H40V33 M72 31V25H89V33" fill={black} />
            <rect x="9" y="28" width="102" height="67" rx="6" fill={metal} />
            <rect x="9" y="47" width="102" height="43" rx="2" fill={black} />
            <rect x="87" y="31" width="18" height="12" rx="2" fill="#141820" />
            <rect x="15" y="33" width="17" height="7" rx="2" fill="#555" />
            <circle cx="64" cy="65" r="32" fill={metal} />
            <circle cx="64" cy="65" r="29" fill={dark} />
            <circle cx="64" cy="65" r="26" fill="#0f1011" stroke="#999" strokeWidth="1.3" />
            <circle
              cx="64"
              cy="65"
              r="23"
              stroke="#ccc"
              strokeWidth="1"
              strokeDasharray="1 3"
              fill="#242424"
            />
            <circle cx="64" cy="65" r="19" fill={fill('glass')} />
            <circle cx="58" cy="59" r="4" fill="white" opacity=".37" />
          </g>,
          <g transform="rotate(7 60 60)">
            <path d="M58 31L57 5" stroke={metal} strokeWidth="6" />
            <path
              d="M77 35Q100 30 98 45L95 72Q94 81 75 82"
              fill="none"
              stroke="#668477"
              strokeWidth="8"
            />
            <path d="M28 27H83L80 69 74 79 72 108Q54 113 37 108L35 79 30 69Z" fill={mint} />
            <rect x="26" y="20" width="59" height="9" rx="3" fill={metal} />
            <rect x="30" y="16" width="51" height="6" rx="3" fill="#88a498" />
            <path d="M49 44l6 5 6-5-6 10Z" fill="#526c62" />
          </g>,
          <g transform="translate(2 5) rotate(-8 60 60)">
            <rect x="9" y="27" width="99" height="62" rx="9" fill={black} />
            <rect
              x="13"
              y="32"
              width="91"
              height="52"
              rx="6"
              fill={fill('weave')}
              stroke="#bfa678"
              strokeWidth="1.7"
            />
            <rect x="15" y="78" width="87" height="4" rx="1" fill="#a68858" />
            <path
              d="M36 64l6-14v12l7-12-3 13q10-12 9-5t7-3l-1 8 8-8q-8 12 3 4l7-8q-8 16 6 6"
              fill="none"
              stroke="#fff9e6"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>,
        ][index]
      }
    </svg>
  )
}
