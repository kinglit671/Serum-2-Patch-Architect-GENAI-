import React from 'react';

interface PixelKnobProps {
  label: string;
  value: number; // current numeric value
  min?: number;
  max?: number;
  displayValue: string;
  size?: 'sm' | 'md' | 'lg';
  bipolar?: boolean;
  onChange?: (nextVal: number) => void;
}

export const PixelKnob: React.FC<PixelKnobProps> = ({
  label,
  value,
  min = 0,
  max = 100,
  displayValue,
  size = 'sm',
  bipolar = false,
  onChange,
}) => {
  const clamped = Math.max(min, Math.min(max, value));
  const norm = max === min ? 0 : (clamped - min) / (max - min);
  const startAngle = -135;
  const endAngle = 135;
  const angle = startAngle + norm * (endAngle - startAngle);

  const dims = size === 'lg' ? 68 : size === 'md' ? 52 : 42;
  const cx = dims / 2;
  const cy = dims / 2;
  const r = dims / 2 - 6;

  const polarToCartesian = (centerX: number, centerY: number, radius: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: Math.round(centerX + radius * Math.cos(angleInRadians)),
      y: Math.round(centerY + radius * Math.sin(angleInRadians)),
    };
  };

  const describeArc = (x: number, y: number, radius: number, startAng: number, endAng: number) => {
    const s = polarToCartesian(x, y, radius, endAng);
    const e = polarToCartesian(x, y, radius, startAng);
    const largeArcFlag = Math.abs(endAng - startAng) <= 180 ? '0' : '1';
    return ['M', s.x, s.y, 'A', radius, radius, 0, largeArcFlag, 0, e.x, e.y].join(' ');
  };

  const trackPath = describeArc(cx, cy, r, startAngle, endAngle);
  const activeStart = bipolar ? 0 : startAngle;
  const activeEnd = angle;
  const hasArc = Math.abs(activeEnd - activeStart) > 2;
  const activePath = hasArc
    ? describeArc(cx, cy, r, Math.min(activeStart, activeEnd), Math.max(activeStart, activeEnd))
    : '';

  const pointerEnd = polarToCartesian(cx, cy, r - 4, angle);

  const handleWheel = (e: React.WheelEvent) => {
    if (!onChange) return;
    e.preventDefault();
    const step = (max - min) / 20;
    const next = Math.max(min, Math.min(max, clamped + (e.deltaY < 0 ? step : -step)));
    onChange(Math.round(next));
  };

  return (
    <div
      className="pixel-knob-wrap flex flex-col items-center justify-between p-1.5 select-none"
      onWheel={handleWheel}
      title={onChange ? `${label}: ${displayValue} (Use slider or scroll to adjust)` : `${label}: ${displayValue}`}
    >
      <span className="font-pixel-ui text-[10px] tracking-wider text-[#c79bb7] uppercase truncate max-w-full">
        {label}
      </span>

      <svg
        width={dims}
        height={dims}
        viewBox={`0 0 ${dims} ${dims}`}
        className="svg-pixelated my-0.5 overflow-visible"
        aria-hidden="true"
      >
        <path d={trackPath} fill="none" stroke="#311026" strokeWidth="4" strokeLinecap="square" />
        {activePath && (
          <path
            d={activePath}
            fill="none"
            stroke="#ff2a9d"
            strokeWidth="4"
            strokeLinecap="square"
            style={{ filter: 'drop-shadow(0 0 5px #ff2a9d)' }}
          />
        )}
        <rect
          x={cx - (r - 6)}
          y={cy - (r - 6)}
          width={(r - 6) * 2}
          height={(r - 6) * 2}
          fill="#14081c"
          stroke="#591c45"
          strokeWidth="1.5"
        />
        <line
          x1={cx}
          y1={cy}
          x2={pointerEnd.x}
          y2={pointerEnd.y}
          stroke="#ffe8f5"
          strokeWidth="2.5"
          style={{ filter: 'drop-shadow(0 0 4px #ff77c8)' }}
        />
        <rect x={cx - 1.5} y={cy - 1.5} width="3" height="3" fill="#ff77c8" />
      </svg>

      {onChange ? (
        <input
          type="range"
          min={min}
          max={max}
          value={clamped}
          aria-label={label}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full h-1.5 accent-[#ff2a9d] bg-[#2a0e22] cursor-pointer my-1"
        />
      ) : null}

      <span className="font-pixel-readout text-[15px] leading-none text-[#ffe8f5] tabular-nums neon-text-glow">
        {displayValue}
      </span>
    </div>
  );
};
