import { useState } from "react";
import {
  Contrast,
  FileText,
  RotateCw,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";

interface DocumentViewerProps {
  previewUrl: string;
  mimeType: string;
  fileName: string;
  scanQuality?: string;
  elapsedMs?: number | null;
}

export function DocumentViewer({
  previewUrl,
  mimeType,
  fileName,
  scanQuality,
  elapsedMs,
}: DocumentViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [highContrast, setHighContrast] = useState(false);

  const isPdf = mimeType === "application/pdf";

  const handleZoomIn = () => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))));
  const handleZoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
  const handleRotate = () => setRotation((r) => (r + 90) % 360);
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
    setHighContrast(false);
  };

  const scanLabel = scanQuality ? scanQuality.replace(/_/g, " ") : null;

  return (
    <div className="flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden h-full">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
        <div className="min-w-0 flex items-center gap-2 text-xs text-slate-600">
          <FileText className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          <span className="font-medium text-slate-900 truncate max-w-[200px]" title={fileName}>
            {fileName}
          </span>
          {scanLabel && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="capitalize whitespace-nowrap">{scanLabel}</span>
            </>
          )}
          {typeof elapsedMs === "number" && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono tabular-nums whitespace-nowrap">
                {(elapsedMs / 1000).toFixed(1)}s
              </span>
            </>
          )}
        </div>

        {!isPdf && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleZoomOut}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono tabular-nums text-slate-700 w-11 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRotate}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors"
              title="Rotate 90 degrees"
              aria-label="Rotate 90 degrees"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setHighContrast((v) => !v)}
              className={`px-2 py-1 text-xs font-medium rounded flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                highContrast
                  ? "bg-[#0F2A4A] text-white"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/70"
              }`}
              title="Enhance faint scans for readability"
            >
              <Contrast className="w-3.5 h-3.5" />
              <span>Enhance</span>
            </button>
            {(zoom !== 1 || rotation !== 0 || highContrast) && (
              <button
                type="button"
                onClick={handleReset}
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors"
                title="Reset view"
                aria-label="Reset view"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Viewport */}
      <div className="flex-1 bg-slate-100/90 overflow-auto min-h-[520px] max-h-[calc(100vh-140px)] flex items-start justify-center p-4">
        {isPdf ? (
          <iframe
            src={previewUrl}
            title={`PDF preview of ${fileName}`}
            className="w-full h-[760px] bg-white border border-slate-200 rounded"
          />
        ) : (
          <div className="inline-flex items-center justify-center p-2">
            <img
              src={previewUrl}
              alt={`Uploaded supplier invoice ${fileName}`}
              referrerPolicy="no-referrer"
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                transformOrigin: "top center",
                filter: highContrast ? "contrast(1.65) grayscale(0.25) brightness(0.96)" : "none",
              }}
              className="max-w-full h-auto shadow-sm border border-slate-300 bg-white transition-transform duration-150"
            />
          </div>
        )}
      </div>
    </div>
  );
}
