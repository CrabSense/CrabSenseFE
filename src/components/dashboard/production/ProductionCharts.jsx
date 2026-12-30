import { useState } from "react";
import PropTypes from "prop-types";
import { ChartNoAxesColumn } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, Rectangle, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { dateLabel, chartDates, valueTicks } from "./productionTrends";
import styles from "./ProductionTrends.module.css";

function marker({ cx, cy, value, index, stroke, payload }, kind, active = false) {
  if (!value && !active) return null;
  const r = (value > 0 ? 4 : 2) + (active ? 2 : 0);
  const key = kind + index;
  if (kind === "deathCount") {
    return <rect key={key} data-point-date={payload?.date} x={cx - r * .75} y={cy - r * .75} width={r * 1.5} height={r * 1.5}
      transform={`rotate(45 ${cx} ${cy})`} fill={value ? stroke : "white"} stroke={stroke} strokeWidth={1.4} />;
  }
  const solid = kind === "harvestedCount";
  return <circle key={key} data-point-date={payload?.date} cx={cx} cy={cy} r={solid ? r : r + 1.4}
    stroke={solid ? "white" : stroke} strokeWidth={solid ? 1 : 2} fill={solid ? stroke : "white"} />;
}

export default function ProductionCharts({ data, series, weight = false, tr, format, scope, selected, onPick }) {
  const [hidden, setHidden] = useState([]);
  const [narrow, setNarrow] = useState(false);
  const { points, groupBy, summary } = data;
  const { kg, number } = format;
  const monthly = groupBy === "month";
  const visible = series.filter(item => !hidden.includes(item.key));
  const max = weight ? Math.max(...points.map(p => p.harvestWeightKg ?? 0))
    : Math.max(...visible.map(item => Math.max(...points.map(p => p[item.key]))));
  const ticks = valueTicks(max, weight);
  const weightLabel = tr("Khối lượng thu hoạch", "Harvest weight");
  const countsLabel = tr("Số cua theo từng sự kiện", "Crabs by event");
  const bars = points.flatMap((p, index) => p.harvestWeightKg > 0 ? [index] : []);
  const showLabels = bars.length <= (narrow ? 2 : 4) && bars.every((index, i) =>
    !i || index - bars[i - 1] >= points.length / (narrow ? 3 : 6));
  const singleBar = weight && bars.length === 1 && !summary.missingWeightCount;
  const active = selected || (bars.length === 1 ? points[bars[0]].date : null);
  const labels = chartDates(points, narrow, active);
  const empty = weight ? !summary.harvestedCount : !series.some(item => summary[item.key]);
  const noWeight = weight && !points.some(p => p.harvestedCount && p.harvestWeightKg != null);

  if (empty || noWeight) return <div className={styles.empty}>
    <ChartNoAxesColumn size={32} aria-hidden="true" />
    {empty ? weight ? tr("Chưa có cua thu hoạch trong kỳ này.", "No harvests in this period.")
      : tr("Chưa có sự kiện sản xuất trong kỳ này.", "No production events in this period.")
      : tr("Chưa đủ dữ liệu cân để vẽ biểu đồ.", "Insufficient weight data to plot.")}
  </div>;

  function tooltip({ active, label, payload }) {
    const point = active && (payload?.[0]?.payload ?? points.find(p => p.date === label));
    if (!point) return null;
    const count = n => number(n) + tr(" con", n === 1 ? " crab" : " crabs");
    return <div className={styles.tooltip} role="status">
      <strong>{dateLabel(point.date, monthly)} · {scope}</strong>
      {weight ? <>
        <div>{weightLabel}<b>{kg(point.harvestWeightKg)}</b></div>
        <div>{tr("Đã thu hoạch", "Harvested")}<b>{count(point.harvestedCount)}</b></div>
        {point.averageWeightGram != null && <div>{tr("Trung bình", "Average")}
          <b>{number(point.averageWeightGram)} {tr("g/con", "g/crab")}</b></div>}
        {point.missingWeightCount > 0 && <div>{tr("Chưa cân", "Unweighed")}<b>{count(point.missingWeightCount)}</b></div>}
      </> : visible.map(item => <div key={item.key}>
        <i style={{ backgroundColor: item.color }} />{item.label}<b>{count(point[item.key])}</b>
      </div>)}
      {onPick && <small>{tr("Nhấn để xem chi tiết →", "Click for details →")}</small>}
    </div>;
  }

  // Keep a single isolated harvest visible even when there are 30 daily buckets.
  function harvestBar({ x, y, width, height, fill, payload }) {
    if (!height) return null;
    const size = singleBar ? (narrow ? 24 : 40) : width;
    return <g data-point-date={payload.date}>
      <Rectangle x={x + (width - size) / 2} y={y} width={size} height={height} fill={fill} radius={[6, 6, 0, 0]} />
    </g>;
  }

  function weightLabelContent({ x, y, width, index, value }) {
    if (!(value > 0)) return null;
    const anchor = index === 0 ? "start" : index === points.length - 1 ? "end" : "middle";
    return <text x={x + width / 2} y={y - 7} textAnchor={anchor} fill="#007c5c" fontSize={13}
      fontWeight={600}>{kg(value)}</text>;
  }

  function pick(state, event) {
    const target = event?.target;
    const date = target?.closest?.("[data-point-date]")?.getAttribute("data-point-date")
      || state?.activeLabel || points[state?.activeTooltipIndex]?.date;
    if (date && points.some(p => p.date === date)) {
      onPick?.(weight, date, target?.closest?.(".recharts-wrapper") ?? document.activeElement);
    }
  }

  function tick({ x, y, payload }) {
    const highlight = payload.value === active;
    return <text x={x} y={y} dy={12} fill={highlight ? "#007964" : "#294760"}
      textAnchor="middle" fontSize={12} fontWeight={highlight ? 650 : 450}>
      {dateLabel(payload.value, monthly, true)}
    </text>;
  }

  const Chart = weight ? BarChart : LineChart;
  const axis = { tick: { fontSize: 12, fill: "#294760" }, axisLine: { stroke: "#738799" }, tickLine: false, tickMargin: 8 };
  const padding = weight ? 16 : 6;
  return <>
    <div className={styles.plot} data-interactive={!!onPick}>
      <span>{weight ? "kg" : tr("Con", "Crabs")}</span>
      <ResponsiveContainer width="100%" height="100%" onResize={width => setNarrow(width < 400)}>
        <Chart data={points} margin={{ top: 20, right: 20, left: 0, bottom: 3 }}
          onClick={onPick ? pick : undefined} title={weight ? weightLabel : countsLabel} barCategoryGap="8%">
          <CartesianGrid vertical={false} stroke="#c0d6e4" strokeDasharray="4 4" />
          <XAxis {...axis} dataKey="date" ticks={labels} tick={tick} interval={0}
            padding={{ left: padding, right: padding }} />
          <YAxis {...axis} domain={[0, ticks.at(-1)]} ticks={ticks} interval={0} tickFormatter={number}
            width={Math.max(32, number(ticks.at(-1)).length * 8 + 12, weight ? 46 : 0)} />
          {selected && <ReferenceLine x={selected} zIndex={50} stroke={weight ? "#e6f9f2" : "#4ca895"}
            strokeWidth={weight ? singleBar ? narrow ? 38 : 64 : 20 : 1.3} strokeDasharray={weight ? undefined : "4 4"} />}
          <Tooltip content={tooltip} active={selected ? false : undefined} shared={!singleBar} filterNull={false} isAnimationActive={false}
            cursor={weight ? { fill: "#0797790c" } : { stroke: "#879ba7", strokeDasharray: "4 4" }} />
          {weight ? <Bar dataKey="harvestWeightKg" name={weightLabel} fill="#00ad8a" maxBarSize={44}
            radius={[6, 6, 0, 0]} shape={harvestBar} isAnimationActive={false}>
            {showLabels && <LabelList content={weightLabelContent} />}
          </Bar> : visible.map(item => <Line key={item.key} type="linear" dataKey={item.key} name={item.label}
            stroke={item.color} strokeWidth={2} strokeDasharray={item.key === "harvestedCount" ? "5 4" : undefined}
            isAnimationActive={false} dot={props => marker(props, item.key)}
            activeDot={props => marker({ ...props, stroke: item.color }, item.key, true)} />)}
        </Chart>
      </ResponsiveContainer>
    </div>
    {!weight && <div className={styles.legend}>
      {series.map(item => {
        const shown = !hidden.includes(item.key);
        return <button key={item.key} type="button" aria-pressed={shown} disabled={shown && visible.length === 1}
          onClick={() => setHidden(shown ? [...hidden, item.key] : hidden.filter(key => key !== item.key))}>
          <i data-kind={item.key} style={{ color: item.color }} />{item.label}
        </button>;
      })}
    </div>}
  </>;
}

ProductionCharts.propTypes = {
  data: PropTypes.shape({ points: PropTypes.array.isRequired, summary: PropTypes.object.isRequired, groupBy: PropTypes.string }).isRequired,
  series: PropTypes.arrayOf(PropTypes.shape({ key: PropTypes.string, label: PropTypes.string, color: PropTypes.string })).isRequired,
  weight: PropTypes.bool,
  scope: PropTypes.string.isRequired,
  onPick: PropTypes.func,
  selected: PropTypes.string,
  tr: PropTypes.func.isRequired,
  format: PropTypes.shape({ number: PropTypes.func.isRequired, kg: PropTypes.func.isRequired }).isRequired,
};
