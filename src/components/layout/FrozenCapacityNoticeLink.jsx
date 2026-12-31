import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { frozenCapacityNotices } from "../../services/frozenCapacityNotices";

export default function FrozenCapacityNoticeLink() {
  const [notices, setNotices] = useState([]);
  const location = useLocation();

  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const rows = await frozenCapacityNotices(controller.signal);
        if (!controller.signal.aborted) setNotices(rows);
      } catch {
        // Vẫn cho mở thông báo đã tải nếu yêu cầu làm mới tạm thời lỗi.
      }
    };
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener("frozen-capacity-notices-changed", refresh);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("frozen-capacity-notices-changed", refresh);
    };
  }, [location.pathname]);

  const latest = notices[0];
  return latest ? (
    <Link
      to={`/frozen-cabinets?area=${encodeURIComponent(latest.targetAreaId)}`}
      className="flex items-center gap-1 rounded-xl p-2 text-amber-800 hover:bg-amber-100"
      aria-label={`${notices.length} cảnh báo thiếu ngăn đông`}
      title="Cảnh báo thiếu ngăn đông"
    >
      <TriangleAlert size={20} aria-hidden="true" />
      <span className="text-xs font-semibold">{notices.length}</span>
    </Link>
  ) : null;
}
