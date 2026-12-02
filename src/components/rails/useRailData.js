// 2026-11-30 00:22 (+07): tải dữ liệu và tự làm mới khi trang đang mở.
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * load(signal) trả dữ liệu. interval là số mili giây giữa hai lần tự làm mới (0 là không),
 * có thể là hàm nhận dữ liệu hiện có. Khi làm mới vẫn giữ dữ liệu cũ để màn hình không chớp.
 */
export default function useRailData(load, interval = 0) {
  const [state, setState] = useState({ data: null, loading: true, error: "", loadedAt: null });
  const [revision, setRevision] = useState(0);
  const loadRef = useRef(load);
  const reload = useCallback(() => setRevision(value => value + 1), []);

  // Đổi nguồn dữ liệu (ví dụ chọn khung khác) thì bỏ dữ liệu cũ.
  useEffect(() => {
    if (loadRef.current !== load) {
      loadRef.current = load;
      setState({ data: null, loading: true, error: "", loadedAt: null });
    }
  }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    Promise.resolve()
      .then(() => load(controller.signal))
      .then(data => {
        if (active) setState({ data, loading: false, error: "", loadedAt: new Date() });
      })
      .catch(error => {
        if (active) setState(previous => ({ ...previous, loading: false, error: error?.message || "Không tải được dữ liệu." }));
      });
    return () => { active = false; controller.abort(); };
  }, [load, revision]);

  const wait = typeof interval === "function" ? interval(state.data) : interval;
  useEffect(() => {
    if (!wait) return undefined;
    const timer = setInterval(() => { if (document.visibilityState === "visible") reload(); }, wait);
    return () => clearInterval(timer);
  }, [wait, reload]);

  return { ...state, reload };
}

/** Chạy một thao tác ghi: khóa nút khi đang gửi, giữ thông báo lỗi hoặc thành công. */
export function useRailAction(onDone) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ error: "", notice: "" });
  const lock = useRef(false);
  const run = useCallback(async (task, notice = "") => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setMessage({ error: "", notice: "" });
    try {
      await task();
      setMessage({ error: "", notice });
      onDone?.();
      return true;
    } catch (error) {
      setMessage({ error: error?.message || "Thao tác thất bại.", notice: "" });
      onDone?.();
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, [onDone]);
  const clear = useCallback(() => setMessage({ error: "", notice: "" }), []);
  return { busy, run, clear, ...message };
}
