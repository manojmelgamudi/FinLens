import React from 'react';

export interface OcrPassDebug {
  mode: string;
  success: boolean;
  textLength: number;
  confidence: number;
  first500Chars: string;
}

export interface ImportDebugData {
  imageName: string;
  imageType: string;
  imageSize: number;
  platform: string;
  passes: OcrPassDebug[];
  finalText: string;
  parserCount: number;
  rawError?: string;
  errorStack?: string;
}

export const ImportDebugPanel: React.FC<{ data: ImportDebugData; onRetry: () => void; onClose: () => void }> = ({ data, onRetry, onClose }) => {
  return (
    <div className="flex-1 flex flex-col h-full bg-background overflow-y-auto px-4 pb-6 pt-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-red-500">OCR Import Failed</h2>
        <button onClick={onClose} className="px-3 py-1 bg-secondary rounded-full text-sm font-bold">Close</button>
      </div>

      <div className="space-y-4">
        {data.rawError && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl">
            <h3 className="font-bold text-red-500 mb-2">Exception Thrown</h3>
            <pre className="text-[12px] whitespace-pre-wrap text-text-primary font-mono">{data.rawError}</pre>
            {data.errorStack && (
              <pre className="text-[10px] whitespace-pre-wrap text-text-secondary font-mono mt-2">{data.errorStack}</pre>
            )}
          </div>
        )}

        <div className="p-4 bg-card-bg border border-border-color rounded-xl">
          <h3 className="font-bold text-text-primary mb-2">Environment & Image</h3>
          <div className="text-sm space-y-1 font-mono">
            <div>Platform: {data.platform}</div>
            <div>Name: {data.imageName}</div>
            <div>Type: {data.imageType}</div>
            <div>Size: {(data.imageSize / 1024).toFixed(2)} KB</div>
          </div>
        </div>

        {data.passes.map((pass, i) => (
          <div key={i} className="p-4 bg-card-bg border border-border-color rounded-xl">
            <h3 className="font-bold text-text-primary mb-2 flex justify-between">
              <span>OCR Pass {i + 1}: {pass.mode}</span>
              <span className={pass.success ? "text-green-500" : "text-red-500"}>
                {pass.success ? "✓ PASS" : "✗ FAIL"}
              </span>
            </h3>
            <div className="text-sm space-y-1 font-mono">
              <div>Length: {pass.textLength} chars</div>
              <div>Confidence: {pass.confidence}%</div>
              <div className="mt-2 text-text-secondary whitespace-pre-wrap">
                {pass.first500Chars}
              </div>
            </div>
          </div>
        ))}

        <div className="p-4 bg-card-bg border border-border-color rounded-xl">
          <h3 className="font-bold text-text-primary mb-2">Final Output</h3>
          <div className="text-sm space-y-1 font-mono">
            <div>Transactions Parsed: {data.parserCount}</div>
            <div className="mt-2 font-bold">Normalized Text:</div>
            <div className="whitespace-pre-wrap text-text-secondary border-t border-border-color pt-2 mt-2">
              {data.finalText || "No text generated"}
            </div>
          </div>
        </div>
      </div>

      <button onClick={onRetry} className="w-full mt-6 py-4 bg-primary text-white rounded-2xl font-bold">
        Retry with another image
      </button>
    </div>
  );
};
