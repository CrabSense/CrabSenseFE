import { useState } from "react";
import BarcodeScanner from "../components/BarcodeScanner.jsx";
import { findPublicFrozenCrab } from "../services/frozenBarcodeService.js";


const fields = [
  ["crabCode", "Mã cua"],
  ["frozenLotCode", "Mã lô cấp đông"],
  ["sourceCrabLotCode", "Mã lô cua nguồn"],
  ["harvestVoucherCode", "Mã phiếu thu hoạch"],
  ["harvestDate", "Ngày thu hoạch"],
  ["frozenDate", "Ngày cấp đông"],
  ["weightGram", "Khối lượng (g)"],
  ["grade", "Grade"],
];

export default function PublicFrozenCrabTraceability() {
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [crab, setCrab] = useState(null);
  const [error, setError] = useState("");

  async function handleBarcode(barcode) {
    setScanning(false);
    setBusy(true);
    setError("");
    setCrab(null);

    try {
      const result = await findPublicFrozenCrab(barcode);
      setCrab(result);
    } catch (requestError) {
      setError(requestError.message || "Không tra cứu được barcode.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-xl font-bold">Truy xuất nguồn gốc cua đông</h1>
      <p>Quét barcode FC trên tem cua để xem thông tin nguồn gốc.</p>

      {!scanning && (
        <button type="button" onClick={() => setScanning(true)}>
          Quét barcode cua
        </button>
      )}

      {scanning && (
        <>
          <BarcodeScanner
            onDetected={handleBarcode}
            onError={(scanError) => setError(scanError.message)}
          />
          <button type="button" onClick={() => setScanning(false)}>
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
              <dd>{crab[key] ?? "—"}</dd>
            </div>
          ))}
        </dl>
      )}
    </main>
  );
}