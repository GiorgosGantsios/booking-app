import React, { useMemo, useState } from 'react';

const WIDTH = 600;
const HEIGHT = 200;
const PAD_LEFT = 44;
const PAD_RIGHT = 12;
const PAD_TOP = 16;
const PAD_BOTTOM = 24;

const niceMax = (max) => {
  if (max <= 0) return 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(max)));
  const normalized = max / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
};

// Single-series trend line: one hue (sequential "magnitude" job, no legend
// needed for a lone series - the title names it), hairline gridlines, a
// hover crosshair + tooltip, and a direct label on the last point only.
const TrendChart = ({ title, points, formatValue, color = '#2752ff' }) => {
  const [hoverIndex, setHoverIndex] = useState(null);

  const plotWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;

  const maxValue = useMemo(() => niceMax(Math.max(...points.map((p) => p.value), 0)), [points]);

  const xFor = (i) => PAD_LEFT + (points.length > 1 ? (i / (points.length - 1)) * plotWidth : plotWidth / 2);
  const yFor = (v) => PAD_TOP + plotHeight - (maxValue > 0 ? (v / maxValue) * plotHeight : 0);

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i)} ${yFor(p.value)}`).join(' ');
  const areaPath = `${linePath} L ${xFor(points.length - 1)} ${PAD_TOP + plotHeight} L ${xFor(0)} ${PAD_TOP + plotHeight} Z`;

  const gridSteps = 4;
  const gridValues = Array.from({ length: gridSteps + 1 }, (_, i) => (maxValue / gridSteps) * i);

  // Sparse x-axis ticks: first, last, and a handful in between - never one per day.
  const tickEvery = Math.max(1, Math.ceil(points.length / 6));
  const tickIndices = points
    .map((_, i) => i)
    .filter((i) => i === 0 || i === points.length - 1 || i % tickEvery === 0);

  const handleMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = ((event.clientX - rect.left) / rect.width) * WIDTH;
    const ratio = plotWidth > 0 ? (relX - PAD_LEFT) / plotWidth : 0;
    const idx = Math.round(ratio * (points.length - 1));
    setHoverIndex(Math.min(points.length - 1, Math.max(0, idx)));
  };

  const hovered = hoverIndex !== null ? points[hoverIndex] : null;
  const lastPoint = points[points.length - 1];

  return (
    <div className="trend-chart">
      <div className="trend-chart-title">{title}</div>
      <div className="trend-chart-svg-wrap">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={`${title} over time`}
          onMouseMove={handleMove}
          onMouseLeave={() => setHoverIndex(null)}
        >
          {gridValues.map((gv, i) => (
            <line
              key={i}
              x1={PAD_LEFT}
              x2={WIDTH - PAD_RIGHT}
              y1={yFor(gv)}
              y2={yFor(gv)}
              className="trend-grid-line"
            />
          ))}
          {gridValues.map((gv, i) => (
            <text key={i} x={PAD_LEFT - 8} y={yFor(gv) + 3} className="trend-axis-label" textAnchor="end">
              {formatValue(gv, true)}
            </text>
          ))}

          {tickIndices.map((i) => (
            <text
              key={i}
              x={xFor(i)}
              y={HEIGHT - 6}
              className="trend-axis-label"
              textAnchor="middle"
            >
              {new Date(`${points[i].date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </text>
          ))}

          <path d={areaPath} fill={color} opacity="0.1" stroke="none" />
          <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

          {lastPoint && (
            <>
              <circle cx={xFor(points.length - 1)} cy={yFor(lastPoint.value)} r="4" fill={color} stroke="#fff" strokeWidth="2" />
              <text
                x={xFor(points.length - 1)}
                y={yFor(lastPoint.value) - 10}
                className="trend-end-label"
                textAnchor="end"
              >
                {formatValue(lastPoint.value)}
              </text>
            </>
          )}

          {hovered && (
            <>
              <line x1={xFor(hoverIndex)} x2={xFor(hoverIndex)} y1={PAD_TOP} y2={PAD_TOP + plotHeight} className="trend-crosshair" />
              <circle cx={xFor(hoverIndex)} cy={yFor(hovered.value)} r="5" fill={color} stroke="#fff" strokeWidth="2" />
            </>
          )}
        </svg>

        {hovered && (
          <div
            className="trend-tooltip"
            style={{ left: `${(xFor(hoverIndex) / WIDTH) * 100}%` }}
          >
            <div className="trend-tooltip-value">{formatValue(hovered.value)}</div>
            <div className="trend-tooltip-date">
              {new Date(`${hovered.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TrendChart;
