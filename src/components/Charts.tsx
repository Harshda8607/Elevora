import React, { useState } from 'react';

export interface RadarPoint {
  label: string;
  current: number;
  target: number;
}

export const SkillGapRadarChart: React.FC<{
  data: RadarPoint[];
  size?: number;
}> = ({ data, size = 300 }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length < 3) {
    return (
      <div className="h-[260px] flex items-center justify-center text-sm text-[#94A3B8]">
        Add skills or select a career path to render the Skill Gap Radar.
      </div>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.34;
  const levels = [25, 50, 75, 100];

  const getCoords = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / data.length - Math.PI / 2;
    const r = (Math.min(100, Math.max(0, value)) / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const targetPoints = data
    .map((d, i) => {
      const p = getCoords(i, d.target);
      return `${p.x},${p.y}`;
    })
    .join(' ');

  const currentPoints = data
    .map((d, i) => {
      const p = getCoords(i, d.current);
      return `${p.x},${p.y}`;
    })
    .join(' ');

  return (
    <div className="relative flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[320px] h-auto overflow-visible"
        role="img"
        aria-label="Skill Gap Radar Chart"
      >
        {levels.map((lv) => {
          const ringPoints = data
            .map((_, i) => {
              const p = getCoords(i, lv);
              return `${p.x},${p.y}`;
            })
            .join(' ');
          return (
            <polygon
              key={lv}
              points={ringPoints}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="1"
            />
          );
        })}

        {data.map((_, i) => {
          const outer = getCoords(i, 100);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke="rgba(148, 163, 184, 0.18)"
              strokeWidth="1"
            />
          );
        })}

        <polygon
          points={targetPoints}
          fill="rgba(139, 92, 246, 0.14)"
          stroke="#8B5CF6"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />

        <polygon
          points={currentPoints}
          fill="rgba(34, 211, 238, 0.2)"
          stroke="#22D3EE"
          strokeWidth="2"
        />

        {data.map((d, i) => {
          const currentCoord = getCoords(i, d.current);
          const labelCoord = getCoords(i, 122);
          const anchor =
            Math.abs(labelCoord.x - cx) < 10
              ? 'middle'
              : labelCoord.x > cx
                ? 'start'
                : 'end';
          return (
            <g
              key={d.label}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={currentCoord.x}
                cy={currentCoord.y}
                r={hoveredIdx === i ? 6 : 4}
                fill="#22D3EE"
                stroke="#0B1020"
                strokeWidth="1.5"
              />
              <text
                x={labelCoord.x}
                y={labelCoord.y}
                textAnchor={anchor}
                dominantBaseline="middle"
                className="fill-[#94A3B8] text-[10px] font-medium"
              >
                {d.label.length > 14 ? `${d.label.slice(0, 13)}…` : d.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex items-center justify-center gap-6 text-xs text-[#94A3B8]">
        <span className="flex items-center gap-2">
          <span className="w-3 h-0.5 bg-[#22D3EE] inline-block" />
          Current Level
        </span>
        <span className="flex items-center gap-2">
          <span className="w-3 h-0.5 bg-[#8B5CF6] inline-block border-b border-dashed" />
          Target Benchmark
        </span>
      </div>

      {hoveredIdx !== null && data[hoveredIdx] && (
        <div className="mt-2 px-3 py-1.5 rounded-lg bg-[#0B1020]/95 border border-white/10 text-xs text-[#F8FAFC] font-mono-tabular">
          {data[hoveredIdx].label}: Current {Math.round(data[hoveredIdx].current)}% / Target{' '}
          {Math.round(data[hoveredIdx].target)}%
        </div>
      )}
    </div>
  );
};

export interface AcademicChartItem {
  label: string;
  percentage: number;
  term: string;
}

export const AcademicBarChart: React.FC<{ items: AcademicChartItem[] }> = ({ items }) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (items.length === 0) {
    return (
      <div className="h-[220px] flex items-center justify-center text-sm text-[#94A3B8]">
        No academic marks logged yet. Add subjects in Smart Academic Intelligence.
      </div>
    );
  }

  const displayed = items.slice(0, 8);

  return (
    <div className="space-y-3">
      <div className="h-[210px] flex items-end gap-3 pt-6 pb-2 px-2 border-b border-white/[0.08]">
        {displayed.map((item, idx) => {
          const pct = Math.min(100, Math.max(4, Math.round(item.percentage)));
          const barColor =
            pct >= 80 ? 'bg-[#22D3EE]' : pct >= 60 ? 'bg-[#4169E1]' : 'bg-[#8B5CF6]';
          return (
            <div
              key={`${item.label}-${idx}`}
              className="flex-1 h-full flex flex-col justify-end items-center group relative"
              onMouseEnter={() => setActiveIndex(idx)}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {activeIndex === idx && (
                <div className="absolute -top-2 px-2 py-1 rounded bg-[#0B1020] border border-white/15 text-[11px] font-mono-tabular text-[#F8FAFC] whitespace-nowrap z-10">
                  {pct}% · {item.term}
                </div>
              )}
              <div className="w-full max-w-[38px] h-full flex items-end">
                <div
                  className={`w-full rounded-t-md transition-opacity ${barColor} ${
                    activeIndex !== null && activeIndex !== idx ? 'opacity-55' : 'opacity-95'
                  }`}
                  style={{ height: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-3 px-2">
        {displayed.map((item, idx) => (
          <div
            key={`lbl-${idx}`}
            className="flex-1 text-center text-[11px] text-[#94A3B8] truncate"
            title={item.label}
          >
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
};

export const ScoreRing: React.FC<{
  score: number;
  label: string;
  accent?: string;
  size?: number;
}> = ({ score, label, accent = '#4169E1', size = 88 }) => {
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="rgba(148, 163, 184, 0.14)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={accent}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span className="absolute text-base font-semibold font-mono-tabular text-[#F8FAFC]">
          {clamped}%
        </span>
      </div>
      <span className="text-xs text-[#94A3B8] text-center whitespace-nowrap">{label}</span>
    </div>
  );
};
