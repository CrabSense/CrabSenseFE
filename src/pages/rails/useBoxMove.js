// 2026-12-01 18:19 (+07): việc đưa camera tới hộp, dùng cho bảng của một hộp.
// 2026-12-03 17:20 (+07): đi thẳng tới điểm hộp bằng một lệnh move (cả hai trục cùng lúc) như nút Đến ở Hiệu chuẩn, không nhích từng trục;
// tới nơi thì gọi onArrived để mở camera.
import { useEffect, useRef } from "react";
import { useRailAction } from "../../components/rails/useRailData";
import railService from "../../services/railService";

/** Việc đưa camera tới hộp; đóng bảng thì không mở camera nữa. */
export default function useBoxMove(rail, slot, onChanged, onArrived) {
  const move = useRailAction(onChanged);
  const stop = useRailAction(onChanged);
  const closed = useRef(false);
  useEffect(() => { closed.current = false; return () => { closed.current = true; }; }, []);
  const go = async () => {
    stop.clear();
    const ok = await move.run(
      () => rail.farmingRowId ? railService.moveToBox(rail.id, slot.boxId)
        : railService.moveTo(rail.id, Number(slot.stopX), Number(slot.stopZ)),
      "Camera đã tới hộp " + slot.boxCode + ".",
    );
    if (ok && !closed.current && onArrived) onArrived();
    return ok;
  };
  const halt = () => stop.run(() => railService.cancel(rail.id));
  return { moving: move.busy, go, halt, notice: move.notice, error: move.error || stop.error };
}
