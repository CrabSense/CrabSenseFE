import { useId } from "react";
import PropTypes from "prop-types";
import { ArrowUpRight, ChartNoAxesColumn } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Indicator, WaterStatus } from "./WaterStatus";
import { plotData, thresholdText } from "./waterQuality";
import styles from "./WaterOverview.module.css";

export function Chart({ metric, data, format }) {
  const id = useId().replaceAll(":", "");
  const { tr, value, tick, precise } = format;
  const { points, domain, ticks, yDomain } = plotData(metric, data);
  const weekly = data.range === "7d";
  const last = points.length - 1;
  const axis = { tick: { fontSize: 12, fill: "#47647c" }, tickMargin: 6,
    tickLine: false, axisLine: { stroke: "#b2c8d3" } };
  const unit = metric.kind === "ph" ? "" : " " + metric.unit;
  const tooltip = ({ active, payload }) => {
    const point = payload?.[0]?.payload;
    return active && point?.value != null ? <div className={styles.tooltip}>
      <span>{precise(point.at)}</span><b>{value(point.value)}{unit}</b>
    </div> : null;
  };
  const dot = ({ cx, cy, index, value: n }) => {
    if (n == null || !Number.isFinite(cy)) return null;
    const isolated = points[index - 1]?.value == null && points[index + 1]?.value == null;
    return index === last || isolated ? <circle key={index} cx={cx} cy={cy} r={index === last ? 5 : 3.5}
      fill="var(--series)" stroke="white" strokeWidth="2" /> : null;
  };
  if (!points.some(point => point.value != null)) {
    const messages = {
      no_sensor: ["Chưa cấu hình cảm biến cho khu này", "No sensor configured for this area"],
      temperature_required: ["Thiếu nhiệt độ hợp lệ để bù nhiệt", "Temperature compensation unavailable"],
      error: ["Lỗi đọc cảm biến", "Sensor read error"],
      out_of_range: ["Ngoài dải đo", "Outside measuring range"],
      unobserved: ["Chưa nhận bản tin đầu tiên", "Awaiting first report"],
      missing: ["Chưa có số đo trong kỳ", "No readings in this range"],
      ambiguous: ["Có nhiều nguồn đo trong khu", "Multiple sources in this area"],
      invalid: metric.kind === "temperature" ? ["Chưa có số đo hợp lệ", "No valid readings"]
        : ["Chưa hiệu chuẩn hoặc số đo không hợp lệ", "Uncalibrated or invalid reading"],
      stale: ["Chưa có số đo trong kỳ", "No readings in this range"],
      disconnected: ["Mất kết nối cảm biến", "Sensor disconnected"],
      unverified: ["Chưa xác minh được cảm biến", "Sensor not verified"],
    };
    return <div className={styles.empty}><ChartNoAxesColumn size={27} aria-hidden="true" />
      <span>{tr(...(messages[metric.reasonCode] || messages[metric.status] || ["Chưa có số đo", "No readings"]))}</span></div>;
  }
  return <div className={styles.chart}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <AreaChart data={points} margin={{ top: 12, bottom: 0, left: 0, right: 22 }}
        title={metric.kind} accessibilityLayer>
        <defs>
          <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--series)" stopOpacity={0.38} />
            <stop offset="100%" stopColor="var(--series)" stopOpacity={0.035} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#dae5eb" />
        <XAxis {...axis} type="number" dataKey="time" domain={domain} ticks={ticks}
          tickFormatter={time => tick(time, weekly)} minTickGap={8} interval="preserveStartEnd" />
        <YAxis {...axis} tickCount={5} width={54} domain={yDomain} tickFormatter={value} />
        {metric.lower != null && <ReferenceLine y={metric.lower} stroke="#2488ec" strokeDasharray="5 4" />}
        {metric.upper != null && <ReferenceLine y={metric.upper} stroke="#ee5269" strokeDasharray="5 4" />}
        <Tooltip content={tooltip} isAnimationActive={false} cursor={{ strokeDasharray: "3 4" }} />
        <Area dataKey="value" type="linear" connectNulls={false} isAnimationActive={false}
          stroke="var(--series)" strokeWidth={2.1} fill={`url(#${id})`} fillOpacity={1}
          baseValue="dataMin" dot={dot} activeDot={{ r: 4, fill: "var(--series)" }} />
      </AreaChart>
    </ResponsiveContainer>
  </div>;
}

export function MetricValue({ metric, format }) {
  const { tr, value } = format;
  const state = metric.status === "live" && metric.assessment !== "unknown" ? metric.assessment : metric.status;
  return <div className={styles.value}>
    <b>{value(metric.current)} {metric.kind === "ph" ? "" : metric.unit}</b>
    <WaterStatus tr={tr} status={state} />
  </div>;
}

export default function WaterChart({ metric, data, format, onOpen, selected }) {
  const { tr, stamp } = format;
  const source = metric.source === "waterbench" ? "WaterBench" : "RAS";
  const at = metric.measuredAt ?? metric.lastValidMeasuredAt;
  return <article className={styles.card} data-kind={metric.kind} data-selected={selected}
    onClick={event => {
      if (!event.target.closest("button")) onOpen(event.currentTarget.querySelector("button"));
    }}>
    <h4><button id={"water-" + metric.kind} type="button" onClick={e => onOpen(e.currentTarget)} aria-haspopup="dialog" aria-expanded={selected}>
      <Indicator kind={metric.kind} tr={tr} /><ArrowUpRight size={17} />
    </button></h4>
    <MetricValue metric={metric} format={format} />
    <p className={styles.meta}>{source} · {at ? (metric.current == null ? tr("Gần nhất ", "Last ") : "") + stamp(at)
      : tr("Chưa có số đo hợp lệ", "No valid reading")}</p>
    <Chart metric={metric} data={data} format={format} />
    {!metric.isFieldEstimate && <p className={styles.limit}>{thresholdText(metric, format)}</p>}
  </article>;
}

const props = { metric: PropTypes.object.isRequired, data: PropTypes.object.isRequired, format: PropTypes.object.isRequired };
Chart.propTypes = props;
MetricValue.propTypes = { metric: props.metric, format: props.format };
WaterChart.propTypes = { ...props, onOpen: PropTypes.func.isRequired, selected: PropTypes.bool };
