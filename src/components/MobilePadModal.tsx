import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Gamepad2, Play, Smartphone, X } from 'lucide-react';
import type { RemotePadSlotStatus } from '../hooks/useRemoteMobilePads';

interface MobilePadModalProps {
  open: boolean;
  onClose: () => void;
  padCode: string;
  hosting: boolean;
  p1Status: RemotePadSlotStatus | null;
  p2Status: RemotePadSlotStatus | null;
  error: string | null;
  onStartHosting: () => void;
  buildControllerUrl: (slot?: 'P1' | 'P2') => string;
  onStartLocalMatch: () => void;
}

export function MobilePadModal({
  open,
  onClose,
  padCode,
  hosting,
  p1Status,
  p2Status,
  error,
  onStartHosting,
  buildControllerUrl,
  onStartLocalMatch,
}: MobilePadModalProps) {
  const [copiedSlot, setCopiedSlot] = useState<'P1' | 'P2' | null>(null);

  useEffect(() => {
    if (open && !hosting) {
      onStartHosting();
    }
  }, [open, hosting, onStartHosting]);

  if (!open) return null;

  const p1Url = padCode ? buildControllerUrl('P1') : '';
  const p2Url = padCode ? buildControllerUrl('P2') : '';

  const copyUrl = async (slot: 'P1' | 'P2', url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlot(slot);
      window.setTimeout(() => setCopiedSlot(null), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-cyan-400/30 bg-[#0b1320] p-4 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white">برنامج دراعات الموبايل</h2>
              <p className="text-[11px] text-slate-300">
                كل لاعب يمسح الكود بهاتفه ليصبح هاتفـه ذراعاً لاسلكياً للعب على نفس الشاشة!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Room code banner */}
        <div className="mb-3 flex items-center justify-between rounded-xl border border-cyan-400/25 bg-slate-900/90 px-4 py-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
            <Smartphone className="h-4 w-4 text-cyan-400" />
            <span>كود الاتصال السريع:</span>
          </div>
          <div className="font-mono text-2xl font-black tracking-[0.25em] text-amber-300" dir="ltr">
            {padCode || '----'}
          </div>
        </div>

        {error && (
          <div className="mb-3 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200">
            {error}
          </div>
        )}

        {/* Dual QR Cards for P1 and P2 */}
        <div className="grid grid-cols-2 gap-3">
          {/* Player 1 */}
          <div
            className={`flex flex-col items-center rounded-xl border p-3 ${
              p1Status?.connected
                ? 'border-emerald-400/60 bg-emerald-500/10'
                : 'border-white/10 bg-slate-900/80'
            }`}
          >
            <div className="mb-2 flex w-full items-center justify-between">
              <span className="text-sm font-extrabold text-cyan-300">اللاعب الأول (P1)</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  p1Status?.connected ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-300'
                }`}
              >
                {p1Status?.connected ? 'متصل ✓' : 'في الانتظار'}
              </span>
            </div>
            <div className="rounded-xl bg-white p-2 shadow-md">
              {p1Url ? <QRCodeSVG value={p1Url} size={118} /> : <div className="h-[118px] w-[118px]" />}
            </div>
            <button
              type="button"
              onClick={() => copyUrl('P1', p1Url)}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-2 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700"
            >
              {copiedSlot === 'P1' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedSlot === 'P1' ? 'تم النسخ!' : 'نسخ رابط P1'}
            </button>
          </div>

          {/* Player 2 */}
          <div
            className={`flex flex-col items-center rounded-xl border p-3 ${
              p2Status?.connected
                ? 'border-emerald-400/60 bg-emerald-500/10'
                : 'border-white/10 bg-slate-900/80'
            }`}
          >
            <div className="mb-2 flex w-full items-center justify-between">
              <span className="text-sm font-extrabold text-rose-300">اللاعب الثاني (P2)</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  p2Status?.connected ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-300'
                }`}
              >
                {p2Status?.connected ? 'متصل ✓' : 'في الانتظار'}
              </span>
            </div>
            <div className="rounded-xl bg-white p-2 shadow-md">
              {p2Url ? <QRCodeSVG value={p2Url} size={118} /> : <div className="h-[118px] w-[118px]" />}
            </div>
            <button
              type="button"
              onClick={() => copyUrl('P2', p2Url)}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-2 py-1.5 text-xs font-bold text-slate-100 hover:bg-slate-700"
            >
              {copiedSlot === 'P2' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedSlot === 'P2' ? 'تم النسخ!' : 'نسخ رابط P2'}
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-[11px] text-slate-400">
            يمكنك اللعب فوراً بهاتف واحد (P1) أو بهاتفين مع صديقك (P1 ضد P2) على نفس الجهاز.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartLocalMatch();
            }}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110"
          >
            <Play className="h-4 w-4 fill-current" />
            ابدأ مباراة (لاعبين)
          </button>
        </div>
      </div>
    </div>
  );
}
