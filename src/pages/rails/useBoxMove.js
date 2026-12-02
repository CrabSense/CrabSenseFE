// 2026-12-01 18:19 (+07): việc đưa camera tới hộp, dùng cho bảng của một hộp.
import { useEffect, useRef } from "react";
import { useRailAction } from "../../components/rails/useRailData";
import railService from "../../services/railService";
import { driveToBox } from "../../components/rails/railModel";

/** Việc đưa camera tới hộp; đóng bảng thì không gửi thêm đoạn nào. */
export default function useBoxMove(rail, slot, onChanged) {
  const move = useRailAction(onChanged);
  const stop = useRailAction(onChanged);
  const stopped = useRef(false);
  useEffect(() => () => { stopped.current = true; }, []);
  const go = () => {
    stopped.current = false;
    stop.clear();
    return move.run(() => driveToBox({
      slot,
      readStatus: () => railService.status(rail.id),
      jog: (axis, distance, waitMs) => railService.jog(rail.id, axis, distance, waitMs),
      stopped: () => stopped.current,
    }), "Camera đã tới hộp " + slot.boxCode + ".");
  };
  const halt = () => {
    stopped.current = true;
    return stop.run(() => railService.cancel(rail.id));
  };
  return { moving: move.busy, go, halt, notice: move.notice, error: move.error || stop.error };
}
