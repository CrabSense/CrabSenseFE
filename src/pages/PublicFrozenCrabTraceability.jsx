import { normalizeFC, traceField } from "./publicTrace.js";
import { useState, useRef } from "react";
import BarcodeScanner from "../components/BarcodeScanner.jsx";
import { findPublicFrozenCrab } from "../services/frozenBarcodeService.js";


const fields = [
  ["crabCode", "Mã cua"],
  ["frozenLotCode", "Mã lô cấp đông"],
  ["sourceCrabLotCode", "Mã lô cua nguồn"],
  ["harvestVoucherCode", "Mã phiếu thu hoạch"],
  ["harvestDate", "Ngày thu hoạch"],
  ["frozenDate", "Ngày cấp đông"],
  ["expiryDate", "Hạn sử dụng"],
  ["weightGram", "Khối lượng"],
  ["grade", "Phân hạng"],
];

export default function PublicFrozenCrabTraceability() {
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [crab, setCrab] = useState(null);
  const [error, setError] = useState("");

  const [code, setCode] = useState("");
  const locked = useRef(false);
  const scanActive = useRef(false);

  function toggleScan(active) {
    if (locked.current) return;
    scanActive.current = active;
    setScanning(active);
    setError("");
    setCrab(null);
    setCode("");
  }

  async function handleBarcode(raw) {
    if (locked.current) return;
    toggleScan(false);
    const barcode = normalizeFC(raw);
    setCode(barcode || String(raw).slice(0, 100));
    if (!barcode) {
      setError("Mã không hợp lệ. Vui lòng nhập mã FC- trên tem từng con cua.");
      return;
    }
    locked.current = true;
    setBusy(true);
    try {
      setCrab(await findPublicFrozenCrab(barcode));
    } catch {
      setError("Không tra cứu được mã này. Vui lòng kiểm tra tem hoặc thử lại sau.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-xl font-bold">Truy xuất nguồn gốc cua đông</h1>
      <p>Quét barcode FC trên tem cua để xem thông tin nguồn gốc.</p>

      {!scanning && (
        <div className="space-y-3">
          <form className="flex gap-2" onSubmit={(event) => {
            event.preventDefault();
            handleBarcode(code);
          }}>
            <input aria-label="Mã barcode cua" className="min-w-0 flex-1 rounded border p-2"
              disabled={busy} value={code} maxLength={100} placeholder="FC-…"
              onChange={(event) => {
                setCode(event.target.value);
                setError("");
                setCrab(null);
              }} />
            <button className="rounded bg-teal-800 px-3 text-white disabled:opacity-50"
              disabled={busy || !code.trim()} type="submit">Tra cứu</button>
          </form>
        <button type="button" disabled={busy} onClick={() => toggleScan(true)}>
          Quét barcode cua
        </button>
        </div>
      )}

      {scanning && (
        <>
          <BarcodeScanner
            onDetected={(raw) => scanActive.current && handleBarcode(raw)}
            onError={() => scanActive.current && setError("Không đọc được camera. Bạn có thể nhập mã thủ công.")}
          />
          <button type="button" onClick={() => toggleScan(false)}>
            Hủy quét
          </button>
        </>
      )}

      {busy && <p>Đang tra cứu...</p>}
      {error && <p role="alert">{error}</p>}

      {crab && (
        <dl className="grid grid-cols-2 gap-3">
          {fields.map(([key, label]) => (
            <div key={key}>
              <dt className="text-sm text-gray-500">{label}</dt>
              <dd>{traceField(key, crab[key])}</dd>
            </div>
          ))}
        </dl>
      )}
    </main>
  );
}