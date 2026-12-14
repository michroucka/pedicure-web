"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { CameraOff, Search, SwitchCamera } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { findVoucherAction } from "@/app/(admin)/(dashboard)/poukazy/actions";

const SCAN_INTERVAL_MS = 250;

// The tablet stands on a stand facing the pedikérka, so the front camera
// by default; the last choice is remembered per device (a phone wants the
// back one).
type Facing = "user" | "environment";
const FACING_STORAGE_KEY = "voucher-scanner-facing";

function loadFacing(): Facing {
    try {
        return localStorage.getItem(FACING_STORAGE_KEY) === "environment"
            ? "environment"
            : "user";
    } catch {
        return "user";
    }
}

type Detector = {
    detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};

let detectorPromise: Promise<Detector> | null = null;

// Loaded only when the scanner opens. The ponyfill everywhere (iPad Safari
// has no native BarcodeDetector), with its decoder served from our own
// origin - the CSP doesn't allow the default CDN.
function loadDetector(): Promise<Detector> {
    detectorPromise ??= import("barcode-detector/ponyfill").then(
        ({ BarcodeDetector, prepareZXingModule }) => {
            prepareZXingModule({
                overrides: {
                    locateFile: (path: string, prefix: string) =>
                        path.endsWith(".wasm")
                            ? `/zxing/${path}`
                            : prefix + path,
                },
            });
            return new BarcodeDetector({ formats: ["qr_code"] });
        }
    );
    return detectorPromise;
}

export function VoucherScannerDialog({
    open,
    onOpenChange,
    onFound,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onFound: (id: string) => void;
}) {
    return (
        <Dialog
            open={open}
            onOpenChange={onOpenChange}
        >
            <DialogContent
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="top-[calc(env(safe-area-inset-top)+1rem)] max-h-[calc(100svh-env(safe-area-inset-top)-2rem)] translate-y-0 overflow-y-auto sm:top-1/2 sm:max-h-[90svh] sm:-translate-y-1/2"
            >
                <DialogHeader>
                    <DialogTitle>Načíst poukaz</DialogTitle>
                    <DialogDescription>
                        Namiřte kameru na QR kód poukazu, nebo opište kód.
                    </DialogDescription>
                </DialogHeader>
                {/* Mounted only while open, so the camera turns off with the
                    dialog. */}
                {open && <Scanner onFound={onFound} />}
            </DialogContent>
        </Dialog>
    );
}

function Scanner({ onFound }: { onFound: (id: string) => void }) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [facing, setFacing] = useState<Facing>(loadFacing);
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [manualCode, setManualCode] = useState("");
    const [isLooking, startLookup] = useTransition();
    // The same unknown QR code stays in front of the camera - ask once.
    const lastScanned = useRef<string | null>(null);
    const onFoundRef = useRef(onFound);
    useEffect(() => {
        onFoundRef.current = onFound;
    });

    function lookUp(value: string) {
        setLookupError(null);
        startLookup(async () => {
            const result = await findVoucherAction(value);
            if (result.ok) onFoundRef.current(result.id);
            else setLookupError(result.error);
        });
    }
    const lookUpRef = useRef(lookUp);
    useEffect(() => {
        lookUpRef.current = lookUp;
    });

    useEffect(() => {
        let stream: MediaStream | null = null;
        let timer: ReturnType<typeof setTimeout> | null = null;
        let stopped = false;

        async function start() {
            if (!navigator.mediaDevices?.getUserMedia) {
                setCameraError("Tento prohlížeč kameru nepodporuje.");
                return;
            }
            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: facing },
                    audio: false,
                });
            } catch {
                setCameraError(
                    "Kamera není dostupná. Povolte ji v nastavení prohlížeče, nebo opište kód."
                );
                return;
            }
            if (stopped || !videoRef.current) return;
            videoRef.current.srcObject = stream;
            await videoRef.current.play().catch(() => {});

            const detector = await loadDetector();
            const scan = async () => {
                if (stopped) return;
                const video = videoRef.current;
                if (video && video.readyState >= 2) {
                    const [code] = await detector.detect(video).catch(() => []);
                    if (code && code.rawValue !== lastScanned.current) {
                        lastScanned.current = code.rawValue;
                        lookUpRef.current(code.rawValue);
                    }
                }
                timer = setTimeout(scan, SCAN_INTERVAL_MS);
            };
            void scan();
        }

        void start();
        return () => {
            stopped = true;
            if (timer) clearTimeout(timer);
            stream?.getTracks().forEach((track) => track.stop());
        };
    }, [facing]);

    function switchCamera() {
        const next: Facing = facing === "user" ? "environment" : "user";
        setCameraError(null);
        setFacing(next);
        try {
            localStorage.setItem(FACING_STORAGE_KEY, next);
        } catch {
            // Private mode - the choice just isn't remembered.
        }
    }

    return (
        <div className="flex flex-col gap-4">
            {cameraError ? (
                <div className="flex flex-col items-center gap-2 rounded-2xl bg-muted p-6 text-center text-sm text-muted-foreground">
                    <CameraOff className="size-6" />
                    {cameraError}
                </div>
            ) : (
                <div className="relative overflow-hidden rounded-2xl bg-black">
                    <video
                        ref={videoRef}
                        muted
                        playsInline
                        className={cn(
                            "aspect-square w-full object-cover",
                            // Mirrored like a selfie, so moving the voucher
                            // left moves it left on screen too.
                            facing === "user" && "-scale-x-100"
                        )}
                    />
                    <Button
                        type="button"
                        size="icon"
                        variant="secondary"
                        onClick={switchCamera}
                        aria-label="Přepnout kameru"
                        className="absolute top-3 right-3 size-11 rounded-full bg-black/50 text-white hover:bg-black/70"
                    >
                        <SwitchCamera className="size-5" />
                    </Button>
                    <div className="pointer-events-none absolute inset-[15%] rounded-xl border-2 border-white/80" />
                    {isLooking && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                            <Spinner className="size-8 text-white" />
                        </div>
                    )}
                </div>
            )}

            <form
                className="flex gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (manualCode.trim()) lookUp(manualCode);
                }}
            >
                <Input
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="NVC-XXXX-XXXX"
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="flex-1 tracking-wide uppercase"
                />
                <Button
                    type="submit"
                    variant="outline"
                    disabled={isLooking || !manualCode.trim()}
                >
                    <Search className="size-4" />
                    Najít
                </Button>
            </form>

            {lookupError && (
                <p
                    className="text-sm text-destructive"
                    role="alert"
                >
                    {lookupError}
                </p>
            )}
        </div>
    );
}
