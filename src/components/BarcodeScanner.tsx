import { useEffect, useRef, useState } from "react";
import {
  BrowserMultiFormatReader,
  BarcodeFormat,
} from "@zxing/browser";
import { DecodeHintType } from "@zxing/library";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScanLine } from "lucide-react";

interface BarcodeScannerProps {
  onDetected: (code: string) => void;
}

const PRODUCT_FORMATS = new Map<DecodeHintType, unknown>([
  [
    DecodeHintType.POSSIBLE_FORMATS,
    [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
    ],
  ],
]);

export function BarcodeScanner({ onDetected }: BarcodeScannerProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);
  const lastCodeRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    lastCodeRef.current = null;
    setError(null);

    const reader = new BrowserMultiFormatReader(PRODUCT_FORMATS, {
      delayBetweenScanAttempts: 200,
    });

    reader
      .decodeFromVideoDevice(undefined, videoRef.current!, (result) => {
        if (cancelled) return;
        if (!result) return;
        const text = result.getText();
        if (lastCodeRef.current === text) return;
        lastCodeRef.current = text;
        onDetected(text);
        setOpen(false);
      })
      .then((controls) => {
        if (cancelled) {
          controls.stop();
          return;
        }
        controlsRef.current = controls;
      })
      .catch(() => {
        if (!cancelled) {
          setError("Kamera konnte nicht gestartet werden. Erlaubnis prüfen.");
        }
      });

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, [open, onDetected]);

  return (
    <>
      <Button
        variant="outline"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label="Barcode scannen"
        title="Barcode scannen"
      >
        <ScanLine className="w-4 h-4" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Barcode scannen</DialogTitle>
          </DialogHeader>
          <div className="relative overflow-hidden rounded-xl bg-black aspect-square">
            <video ref={videoRef} className="h-full w-full object-cover" />
            {error && (
              <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-white">
                {error}
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground text-center">
            Halte den EAN-Code ruhig in den Rahmen.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
