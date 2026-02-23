import { useRef, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import './MetricTimeChart.css';

const downloadSvg = (svgElement, filename) => {
  if (!svgElement) return;
  const xml = new XMLSerializer().serializeToString(svgElement);
  const blob = new Blob([xml], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export default function MetricTimeChart({ data, metric }) {
  const [open, setOpen] = useState(false);
  const chartRef = useRef(null);

  const handleDownload = () => {
    const svg = chartRef.current?.querySelector('svg');
    downloadSvg(svg, `${metric || 'metric'}_vs_time.svg`);
  };

  const Chart = (
    <div className="metric-chart-body" ref={chartRef}>
      <ResponsiveContainer width="100%" height={260}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
          <XAxis dataKey="dateLabel" stroke="rgba(255,255,255,0.6)" />
          <YAxis stroke="rgba(255,255,255,0.6)" />
          <Tooltip />
          <Line type="monotone" dataKey="value" stroke="#a5b4fc" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <>
      <div className="metric-chart" onClick={() => setOpen(true)}>
        <div className="metric-chart-header">
          <span>{metric} vs time</span>
          <button onClick={(e) => { e.stopPropagation(); handleDownload(); }}>Download</button>
        </div>
        {Chart}
      </div>
      {open && (
        <div className="metric-chart-modal" onClick={() => setOpen(false)}>
          <div className="metric-chart-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="metric-chart-header">
              <span>{metric} vs time</span>
              <button onClick={handleDownload}>Download</button>
            </div>
            {Chart}
          </div>
        </div>
      )}
    </>
  );
}
