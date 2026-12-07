import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import useTranslation from "@/hooks/useTranslation";
import fetchAPI from "@/services/api";

export default function BoxQrPreview({ boxId, boxCode }) {
  const { t } = useTranslation();
  const preview = useRef(null);
  const [requested, setRequested] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [imageUrl, setImageUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  const name = boxCode || boxId;
  const label = `${t("farmBoxes.qrColumn")} ${name}`;

  useEffect(() => {
    if (requested) return;
    if (typeof IntersectionObserver === "undefined") {
      setRequested(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setRequested(true);
    });
    if (preview.current) observer.observe(preview.current);
    return () => observer.disconnect();
  }, [requested]);

  useEffect(() => {
    if (!requested) return;
    const controller = new AbortController();
    let objectUrl;
    // Chỉ tải QR của hộp đang hiển thị và giải phóng ảnh khi đổi danh sách.
    fetchAPI(`/boxes/${encodeURIComponent(boxId)}/qr.png`,
      { signal: controller.signal }, { responseType: "image", maxBytes: 1024 * 1024 })
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setImageUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [boxId, requested, attempt]);

  return (
    <Dialog onOpenChange={(open) => { if (open) setRequested(true); }}>
      <DialogTrigger asChild>
        <button ref={preview} type="button"
          className="inline-flex items-center gap-2 rounded-md px-1 py-1 text-xs text-[#147e75] hover:bg-[#147e75]/10"
          aria-label={`${t("farmBoxes.viewQr")} ${name}`}>
          {imageUrl ? (
            <img src={imageUrl} alt="" width="40" height="40"
              className="size-10 shrink-0 bg-white object-contain" />
          ) : <QrCode className="size-10 shrink-0 p-2" aria-hidden="true" />}
          {t("farmBoxes.viewQr")}
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{label}</DialogTitle>
        {imageUrl ? (
          <>
            <img src={imageUrl} alt={label} width="240" height="240"
              className="mx-auto h-auto max-w-full bg-white object-contain" />
            <Button asChild>
              <a href={imageUrl} download={`${name.replace(/[^a-z0-9_-]/gi, "_")}-qr.png`}>
                {t("farmBoxes.downloadQr")}
              </a>
            </Button>
          </>
        ) : failed ? (
          <>
            <p role="alert">{t("farmBoxes.qrError")}</p>
            <Button type="button" variant="outline" onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}>{t("farmBoxes.retryQr")}</Button>
          </>
        ) : <p role="status">{t("farmBoxes.loadingQr")}</p>}
      </DialogContent>
    </Dialog>
  );
}

BoxQrPreview.propTypes = {
  boxId: PropTypes.string.isRequired,
  boxCode: PropTypes.string,
};
