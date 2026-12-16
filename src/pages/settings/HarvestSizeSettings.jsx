import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import fetchAPI from "../../services/api";
import farmingService from "../../services/farmingService";

const fields = [
  ["smallMinGram", "Bắt đầu cỡ S"],
  ["smallMaxGram", "Tối đa cỡ S"],
  ["mediumMaxGram", "Tối đa cỡ M"],
  ["largeMaxGram", "Tối đa cỡ L"],
  ["extraLargeMaxGram", "Tối đa cỡ XL"],
];
const defaults = [70, 100, 120, 150, 200];
const codes = ["XS", "S", "M", "L", "XL", "XXL"];

async function loadConfig(path) {
  const [current, history] = await Promise.all([
    fetchAPI(path),
    fetchAPI(path + "/versions"),
  ]);
  return { current: current.data, history: history.data };
}

// eslint-disable-next-line react/prop-types
function SizeEditor({ areaId }) {
  const path = "/farms/" + encodeURIComponent(areaId) + "/harvest-size-config";
  const [data, setData] = useState(null);
  const [values, setValues] = useState([]);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const limits = values.map((value) => Number(String(value).replace(",", ".")));
  const valid = limits.length === fields.length && values.every((value, index) =>
    /^\d{1,8}([.,]\d{1,2})?$/.test(String(value)) && limits[index] > (limits[index - 1] ?? 0)
  );

  useEffect(() => {
    let active = true;
    loadConfig(path).then((result) => {
      if (!active) return;
      setData(result);
      setValues(fields.map(([key]) => result.current.thresholds[key]));
    }).catch((error) => {
      if (active) setMessage(error.message);
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [path, reload]);

  async function apply(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const { data: current } = await fetchAPI(path + "/versions", {
        method: "POST",
        body: JSON.stringify({
          expectedVersion: data.current.version,
          thresholds: Object.fromEntries(fields.map(([key], index) => [key, limits[index]])),
        }),
      });
      setData({ current, history: [current, ...data.history] });
      setMessage("Đã áp dụng phiên bản " + current.version + ".");
    } catch (error) {
      if (error.status === 409) {
        setData(null);
        setMessage("Cấu hình vừa thay đổi. Đang tải bảng cỡ hiện hành.");
        setReload((value) => value + 1);
        return;
      }
      setMessage(error.message);
    }
    setBusy(false);
  }

  const [a, b, c, d, e] = limits;
  const ranges = ["Dưới " + a, a + " đến " + b, "Trên " + b + " đến " + c,
    "Trên " + c + " đến " + d, "Trên " + d + " đến " + e, "Trên " + e];

  return <>
    {message && <p role="status">{message}</p>}
    {!data && (busy ? <p>Đang tải bảng cỡ…</p> : (
      <Button variant="outline" onClick={() => { setBusy(true); setReload((value) => value + 1); }}>Tải lại</Button>
    ))}
    {data && <form onSubmit={apply} className="space-y-4">
      <p className="text-sm text-muted-foreground">{data.current.version === 0
        ? "Đang dùng cấu hình mặc định"
        : "Phiên bản hiện hành " + data.current.version}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {fields.map(([key, label], index) => <label key={key} className="grid gap-1.5 text-sm">
          {label} (g)
          <Input inputMode="decimal" value={values[index] ?? ""} disabled={busy}
            onChange={(event) => {
              const value = event.target.value;
              setValues((current) => current.map((old, position) => position === index ? value : old));
            }} />
        </label>)}
      </div>
      {valid ? <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {codes.map((code, index) => <div key={code} className="rounded-md border p-3">
          <dt className="font-semibold">{code}</dt><dd className="text-sm">{ranges[index]} g</dd>
        </div>)}
      </dl> : <p className="text-sm text-destructive">Nhập năm mốc dương, tăng dần và có tối đa hai chữ số thập phân.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={busy} onClick={() => setValues(defaults)}>Khôi phục mặc định</Button>
        <Button type="submit" disabled={!valid || busy}>Áp dụng</Button>
      </div>
      {data.history.length > 0 && <details className="text-sm">
        <summary>Lịch sử cấu hình</summary>
        <ul className="mt-2 space-y-2">
          {data.history.map((version) => <li key={version.version}>
            Phiên bản {version.version} · {fields.map(([key]) => version.thresholds[key]).join(" / ")} g
            {version.appliedAtUtc && " · " + new Date(version.appliedAtUtc).toLocaleString("vi-VN")}
          </li>)}
        </ul>
      </details>}
    </form>}
  </>;
}

export default function HarvestSizeSettings() {
  const [areas, setAreas] = useState(null);
  const [areaId, setAreaId] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    farmingService.getAreas({ isActive: null }).then((result) => {
      if (!active) return;
      setAreas(result);
      setAreaId(result[0]?.id ?? "");
    }).catch((failure) => {
      if (active) setError(failure.message);
    });
    return () => { active = false; };
  }, []);

  return <Card>
    <CardHeader><CardTitle>Cấu hình cỡ cua</CardTitle></CardHeader>
    <CardContent className="space-y-4">
      {error ? <p role="alert">{error}</p> : !areas ? <p>Đang tải khu nuôi…</p> : areas.length === 0
        ? <p>Chưa có khu nuôi được phân công.</p>
        : <label className="grid max-w-sm gap-1.5 text-sm">Khu nuôi
            <select className="h-9 rounded-md border bg-background px-3" value={areaId}
              onChange={(event) => setAreaId(event.target.value)}>
              {areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
            </select>
          </label>}
      {areaId && <SizeEditor key={areaId} areaId={areaId} />}
    </CardContent>
  </Card>;
}

