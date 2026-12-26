// Sleek right-side Tactical Intel Dossier card shared by Marley Mainland,
// Liberio, and Fort Slava diorama views.

export default function IntelDossier({
  activeAsset,
  onClose,
  onFocus,
  onEnterPortal,
  accentHex = '#00ffff',
}) {
  const isOpen = Boolean(activeAsset);

  return (
    <div
      id="data-panel"
      className={`ui-layer interactive${isOpen ? ' active' : ''}`}
      style={{ '--dossier-accent': accentHex }}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-3 right-4 text-2xl text-gray-400 hover:text-white transition cursor-pointer"
        aria-label="Close Intel Dossier"
      >
        ×
      </button>

      <p className="text-[10px] text-gray-400 tracking-[0.38em] border-b border-gray-800 pb-2 mb-4">
        &gt; ASSET ACQUIRED // TACTICAL DOSSIER
      </p>

      <h2
        className="text-3xl text-white font-bold tracking-wider mb-3 uppercase"
        style={{ fontFamily: "'Oswald', sans-serif" }}
      >
        {activeAsset?.name || '---'}
      </h2>

      <div className="flex flex-wrap gap-2.5 mb-5">
        <span
          className="px-2 py-1 text-[11px] font-bold tracking-widest uppercase text-black"
          style={{ background: accentHex }}
        >
          {activeAsset?.status || '---'}
        </span>
        <span className="border border-white/25 text-slate-200 px-2 py-1 text-[11px] font-bold tracking-widest uppercase">
          {activeAsset?.region || '---'}
        </span>
      </div>

      <div className="bg-black/60 border border-gray-800 p-4 mb-5 min-h-[135px]">
        <p className="text-[11px] font-bold tracking-widest mb-2" style={{ color: accentHex }}>
          &gt;&gt; STRATEGIC ASSESSMENT
        </p>
        <p className="text-sm leading-relaxed text-gray-200 font-sans">
          {activeAsset?.desc || ''}
        </p>
      </div>

      <div className="flex flex-wrap justify-between items-center gap-3 border-t border-gray-800 pt-4">
        <div>
          <p className="text-[10px] text-gray-500 tracking-widest">ASSET ROLE</p>
          <p className="text-sm text-white font-bold tracking-wider uppercase">
            {activeAsset?.readiness || '---'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onFocus}
            className="btn-action px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase cursor-pointer"
          >
            [ CENTER ]
          </button>
          {activeAsset?.portalTarget && onEnterPortal && (
            <button
              type="button"
              onClick={() => onEnterPortal(activeAsset)}
              className="px-3 py-1.5 text-[11px] font-bold tracking-widest uppercase text-black cursor-pointer transition hover:brightness-110"
              style={{ background: accentHex }}
            >
              [ ENTER SECTOR → ]
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
