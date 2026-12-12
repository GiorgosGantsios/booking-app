import React from 'react';

// Ranked horizontal bars: comparing magnitude of ONE metric (revenue) across
// offerings, so one hue, sorted, value directly labeled at the tip - no
// categorical palette needed since color isn't distinguishing identity here,
// bar length + position already do.
const OfferingBarChart = ({ rows, color = '#2752ff' }) => {
  const maxValue = Math.max(...rows.map((r) => r.value), 1);

  return (
    <div className="offering-bar-chart" role="img" aria-label="Revenue by offering">
      {rows.map((row) => {
        const pct = Math.max(2, (row.value / maxValue) * 100);
        return (
          <div key={row.id} className="offering-bar-row">
            <div className="offering-bar-label" title={row.name}>{row.name}</div>
            <div className="offering-bar-track">
              <div
                className="offering-bar-fill"
                style={{ width: `${pct}%`, background: color }}
              />
            </div>
            <div className="offering-bar-value">{row.formattedValue}</div>
          </div>
        );
      })}
    </div>
  );
};

export default OfferingBarChart;
