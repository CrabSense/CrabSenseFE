import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import fetchAPI from "../services/api";

function formatNumber(value) {
  if (value === null || value === undefined) return "—";

  return Number(value).toLocaleString("vi-VN", {
    maximumFractionDigits: 2,
  });
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("vi-VN");
}

export default function PublicBoxVisit() {
  const { code } = useParams();
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    setLoading(true);
    setInfo(null);
    setError("");

    fetchAPI(
      `/public/boxes/qr/${encodeURIComponent(code)}`,
      {},
      { skipAuth: true, skipRefresh: true },
    )
      .then((response) => {
        if (response?.success !== true || !response.data) {
          throw new Error(response?.message || "Không tải được thông tin hộp.");
        }

        if (active) setInfo(response.data);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Không tải được thông tin hộp.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [code]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl bg-slate-50 px-4 py-8 text-slate-800">
      <h1 className="mb-2 text-2xl font-bold">Thông tin hộp nuôi</h1>

      {loading && <p role="status">Đang tải thông tin…</p>}

      {!loading && error && (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </p>
      )}

      {!loading && info && (
        <>
          <section className="mb-6 rounded-xl bg-white p-5 shadow-sm">
            <p><strong>Mã hộp:</strong> {info.boxCode || "—"}</p>
            <p><strong>Khu nuôi:</strong> {info.areaName || "—"}</p>
          </section>

          <h2 className="mb-3 text-lg font-semibold">Cua đang nuôi trong hộp</h2>

          {info.crabs?.length ? (
            <div className="space-y-4">
              {info.crabs.map((crab, index) => (
                <article
                  className="rounded-xl bg-white p-5 shadow-sm"
                  key={`${crab.crabLotCode || "lot"}-${crab.stockedAt || index}-${index}`}
                >
                  <h3 className="mb-3 font-semibold">
                    Lô cua: {crab.crabLotCode || "—"}
                  </h3>
                  <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <dt className="text-sm text-slate-500">Ngày thả</dt>
                      <dd>{formatDate(crab.stockedAt)}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-500">Chiều dài</dt>
                      <dd>{formatNumber(crab.carapaceLengthMm)} mm</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-500">Chiều rộng</dt>
                      <dd>{formatNumber(crab.carapaceWidthMm)} mm</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-500">Khối lượng</dt>
                      <dd>{formatNumber(crab.weightGram)} g</dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          ) : (
            <p>Hiện không có cua đang nuôi trong hộp này.</p>
          )}
        </>
      )}
    </main>
  );
}