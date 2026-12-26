// A stage comes only from a confirmed order. -1 is the parked, pre-order illustration.
export function Journey({ stage = -1, night = false }: { stage?: number; night?: boolean }) {
  const ride = stage >= 0 && stage < 4;
  return (
    <div
      className={"tg-road" + (night ? " night-road" : "") + (ride ? " tg-riding" : "")}
      aria-hidden="true"
    >
      <svg viewBox="0 0 600 204" width="100%">
        {night && (
          <g fill="#fff3c5">
            {Array.from({ length: 25 }, (_, i) => (
              <circle
                key={i}
                cx={(i * 93 + 22) % 600}
                cy={(i * 31 + 13) % 83}
                r={i % 3 === 0 ? 1.7 : 1.1}
              />
            ))}
          </g>
        )}
        <circle cx="437" cy="73" r="49" fill={night ? "#ffb35e" : "#ff5d26"} />
        <g fill={night ? "#95462e" : "#f8eed5"}>
          <path d="M49 61a14 14 0 0 1 14-13 23 23 0 0 1 45 0 16 16 0 0 1 17 13Z" />
          <path d="M278 35a9 9 0 0 1 9-9 17 17 0 0 1 33 0 12 12 0 0 1 13 9Z" />
        </g>
        <g fill={night ? "#56281f" : "#9999fe"}>
          <path d="M0 174V98H43V74H80V95H135V60H170V107H234V81H270V50H297V84H345V106H385V69H407V94H443V80H500V56H538V90H600V174Z" />
          {night && (
            <g fill="#ff9557">
              {[49, 62, 88, 140, 156, 252, 277, 291, 391, 401, 507, 518, 534, 559].map((x, i) => (
                <rect key={x} x={x} y={92 - (i % 2) * 9} width={5} height={8} rx={1} />
              ))}
            </g>
          )}
          <path
            d="M-10 176Q70 78 167 121T340 128T550 121L617 138V193H-10Z"
            fill={night ? "#2e1816" : "#4941c1"}
          />
        </g>
        <path d="M0 177h600v27H0Z" fill={night ? "#160f10" : "#21154a"} />
        <g fill="none" stroke="#fff6de" strokeWidth="3" strokeDasharray="24 21">
          <path className="tg-dash" d="M-50 192H650" />
        </g>
        {[
          [12, 110, 1],
          [210, 116, 0.85],
          [369, 112, 0.92],
          [572, 110, 1],
        ].map(([x, y, s]) => (
          <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
            <path d="M0 40Q20 -48 40 40Q20 60 0 40" fill={night ? "#d35b28" : "#c4f753"} />
            <path stroke="#21154a" strokeWidth="4" d="M20 24v44" />
          </g>
        ))}
        <g transform="translate(485 88)" stroke="#21154a" strokeWidth="4" strokeLinejoin="round">
          <path d="M6 89V35L43 2 80 35V89Z" fill="#fff3d5" />
          <path d="M0 38 43 0 86 38" fill="none" strokeWidth="8" />
          <path d="M16 89V53H38V89M50 53H67V70H50Z" fill="#ff5d26" />
        </g>
        <g
          className="tg-route"
          style={{ transform: `translateX(${stage < 0 ? 4 : [54, 112, 192, 336, 465][stage]}px)` }}
        >
          <g
            fill="#24182d"
            stroke="#24182d"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            {[23, 81].map((x) => (
              <g transform={`translate(${x} 162)`} key={x}>
                <g className="tg-tyre">
                  <circle r="14" />
                  <circle r="7" fill="#fff3d5" strokeWidth="1" />
                  <path d="M0 0v-6" stroke="#24182d" strokeWidth="3" />
                </g>
              </g>
            ))}
            <g className="tg-rider">
              <path
                d="M4 154q3-20 29-20l16 17h12l9-18-5-17h11l9 28q-13-1-17 17H45l-11-7Z"
                fill="#ff5d26"
              />
              <path d="M75 118l7-3v9h-7Z" fill="#ffef99" />
              <rect
                x="3"
                y="103"
                width="30"
                height="31"
                rx="4"
                fill={night ? "#ffb34e" : "#cdfe53"}
              />
              <path d="M18 110v16m-8-8h16" strokeWidth="3" />
              <path
                d="M37 134q-4-30 13-35l12 16 11-1v8H55l-3 11 11 4-6 13H48l1-11Z"
                fill="#fff3d5"
              />
              <circle cx="51" cy="92" r="11" fill="#ffb875" />
              <path d="M39 96a13 13 0 1 1 26-6H52L48 98Z" fill="#ff5d26" />
              <path d="M30 134h21M65 116l-5-5" fill="none" />
            </g>
          </g>
        </g>
      </svg>
      <div className="tg-track">
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} className={i <= stage ? "on" : ""} />
        ))}
      </div>
    </div>
  );
}
