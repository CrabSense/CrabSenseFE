import PropTypes from "prop-types";
import { Droplet, FlaskConical, TestTube, TestTubes, Thermometer, Waves } from "lucide-react";
import styles from "./WaterOverview.module.css";

const sensors = {
  temperature: { title: ["Nhiệt độ", "Temperature"], Icon: Thermometer },
  ph: { title: ["pH", "pH"], Icon: Droplet },
  tds: { title: ["TDS", "TDS"], Icon: Waves },
};

const stations = {
  connected: ["Đang kết nối", "Connected"],
  stale: ["Dữ liệu quá hạn", "Stale data"],
  disconnected: ["Mất kết nối", "Disconnected"],
  error: ["Lỗi đọc cảm biến", "Sensor read error"],
  missing: ["Chưa có số đo", "No readings"],
  invalid: ["Số đo không hợp lệ", "Invalid reading"],
  no_sensor: ["Chưa cấu hình cảm biến", "No sensor configured"],
  invalid_reading: ["Số đo không hợp lệ", "Invalid reading"],
  uncalibrated_or_invalid: ["Chưa hiệu chuẩn hoặc số đo lỗi", "Uncalibrated or invalid"],
  out_of_range: ["Ngoài dải đo", "Outside measuring range"],
  check_input_voltage: ["Kiểm tra điện áp đầu vào", "Check input voltage"],
  valid_temperature_required: ["Thiếu nhiệt độ bù", "Temperature required"],
  no_valid_temperature: ["Chưa đọc được PT100", "PT100 unavailable"],
  invalid_factor: ["Hệ số chưa hợp lệ", "Invalid factor"],
  adc_scale_required: ["Thiếu hệ số điện áp", "Missing ADC scale"],
  no_sample: ["Chưa có mẫu", "No sample"],
  temperature_required: ["Thiếu nhiệt độ hợp lệ để bù nhiệt", "Valid temperature required"],
  live: ["Có dữ liệu", "Live"],
  within: ["Trong ngưỡng", "Within limits"],
  above: ["Cao hơn ngưỡng", "Above limit"],
  below: ["Thấp hơn ngưỡng", "Below limit"],
  unobserved: ["Chưa đồng bộ", "No synchronization yet"],
  not_configured: ["Chưa có trạm", "No station"],
  ambiguous: ["Nhiều nguồn đo", "Multiple sources"],
  unverified: ["Chưa xác minh", "Unverified"],
};

const channels = {
  NO2: { title: ["Nitrit (NO₂)", "Nitrite (NO₂)"], Icon: TestTube },
  NO3: { title: ["Nitrat (NO₃)", "Nitrate (NO₃)"], Icon: TestTubes },
  NH3: { title: ["Amoniac / Amoni", "Ammonia / Ammonium"], Icon: FlaskConical },
};

const states = {
  missing: ["Chưa có kết quả", "No result yet"],
  pending: ["Chờ đánh giá", "Awaiting assessment"],
  pending_review: ["Chờ duyệt", "Pending review"],
  approved: ["Đã duyệt, chờ công bố", "Awaiting publication"],
  rejected: ["Đã từ chối", "Rejected"],
  needs_retest: ["Cần đo lại", "Retest required"],
  unverified: ["Chưa xác minh", "Unverified"],
  published: ["Đã công bố", "Published"],
};


export function Indicator({ kind, tr, unit, detail = false }) {
  const { Icon, title } = sensors[kind] || channels[kind];
  const name = kind !== "NH3" ? tr(...title) : unit === "mg/L TAN-N" ? "TAN-N"
    : unit === "mg/L NH3" ? tr("Amoniac (NH₃)", "Ammonia (NH₃)")
    : unit === "mg/L NH4" ? tr("Amoni (NH₄)", "Ammonium (NH₄)") : tr(...title);
  return <><span className={styles.icon}><Icon aria-hidden="true" /></span>
    <span>{detail ? tr("Chi tiết " + (kind === "ph" || kind === "tds" ? name : name[0].toLowerCase() + name.slice(1)), name + " details") : name}</span></>;
}

export function WaterStatus({ tr, status, sample = false }) {
  const dictionary = sample ? states : stations;
  const label = Object.hasOwn(dictionary, status) ? dictionary[status] : dictionary.unverified;
  return <span className={styles.badge} data-state={status}>{tr(...label)}</span>;
}

Indicator.propTypes = { kind: PropTypes.string.isRequired, tr: PropTypes.func.isRequired, unit: PropTypes.string, detail: PropTypes.bool };
WaterStatus.propTypes = { tr: PropTypes.func.isRequired, status: PropTypes.string, sample: PropTypes.bool };
