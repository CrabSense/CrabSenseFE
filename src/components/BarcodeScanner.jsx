import { useEffect, useRef } from "react";
import { BarcodeFormat, BrowserMultiFormatReader } from "@zxing/browser";
import { DecodeHintType } from "@zxing/library";

export default function BarcodeScanner({ onDetected, onError }) {
    const videoRef = useRef(null);
    const onDetectedRef = useRef(onDetected);
    const onErrorRef = useRef(onError);

    useEffect(() => {
        onDetectedRef.current = onDetected;
        onErrorRef.current = onError;
    }, [onDetected, onError]);

    useEffect(() => {
        let controls;
        let stopped = false;
        let startTimer;

        const startScanner = () => {
            if (stopped) return;

            if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
                onErrorRef.current?.(new Error("Camera cần HTTPS hoặc localhost."));
                return;
            }

            const video = videoRef.current;
            if (!video) {
                onErrorRef.current?.(new Error("Không tìm thấy phần tử video."));
                return;
            }

            const hints = new Map();
            hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.CODE_128]);
            hints.set(DecodeHintType.TRY_HARDER, true);

            const reader = new BrowserMultiFormatReader(hints, {
                delayBetweenScanAttempts: 100,
            });

            reader
                .decodeFromConstraints(
                    {
                        audio: false,
                        video: {
                            facingMode: { ideal: "environment" },
                            width: { ideal: 1920 },
                            height: { ideal: 1080 },
                            frameRate: { ideal: 30 },
                        },
                    },
                    video,
                    (result, _error, scanControls) => {
                        if (stopped || !result) return;

                        const barcode = result.getText().trim();
                        if (!barcode) return;

                        console.log("Barcode detected:", barcode);
                        scanControls?.stop();
                        onDetectedRef.current(barcode);
                    },
                )
                .then((activeControls) => {
                    controls = activeControls;

                    console.log(
                        "Camera resolution:",
                        video.videoWidth,
                        video.videoHeight,
                    );
                    console.log(
                        "Camera settings:",
                        video.srcObject?.getVideoTracks?.()[0]?.getSettings?.(),
                    );

                    if (stopped) activeControls.stop();
                })
                .catch((error) => {
                    if (stopped) return;
                    onErrorRef.current?.(
                        new Error(`Không mở được camera: ${error.message}`),
                    );
                });
        };
        startTimer = window.setTimeout(startScanner, 0);

        return () => {
            stopped = true;
            window.clearTimeout(startTimer);
            controls?.stop();
        };
    }, []);

    return (
        <div className="mx-auto w-full max-w-md space-y-3">
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-black">
                <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="absolute inset-0 h-full w-full object-cover"
                />

                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="relative h-36 w-[88%] rounded-xl border-2 border-emerald-400 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]">
                        <span className="absolute left-2 right-2 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-red-400" />
                    </div>
                </div>

                <p className="pointer-events-none absolute inset-x-3 bottom-4 text-center text-sm font-medium text-white drop-shadow">
                    Căn barcode nằm ngang trong khung
                </p>
            </div>
        </div>
    );
}