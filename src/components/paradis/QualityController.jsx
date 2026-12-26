import { QUALITY_PRESETS } from '../../scripts/paradis/paradisLoreData';

const TIERS = ['ULTRA', 'BALANCED', 'LITE'];

export default function QualityController({ qualityTier, onChangeTier, fpsRef, workerReady, autoDowngraded }) {
  return (
    <div className="mt-2 pt-2 border-t border-white/15 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] tracking-widest text-sky-300/90 font-bold">
          RENDER QUALITY {autoDowngraded ? '(AUTO)' : ''}
        </span>
        <span ref={fpsRef} className="text-[10px] tracking-widest text-emerald-300/90 font-mono">
          {workerReady ? '60 FPS' : 'SYNC...'}
        </span>
      </div>
      <div className="flex items-center gap-1.5 interactive">
        {TIERS.map((tier) => {
          const active = qualityTier === tier;
          return (
            <button
              key={tier}
              type="button"
              onClick={() => onChangeTier(tier)}
              className={`px-2 py-0.5 text-[10px] tracking-widest border transition cursor-pointer ${
                active
                  ? 'border-sky-400 bg-sky-400/25 text-white font-bold shadow-[0_0_10px_rgba(56,189,248,0.35)]'
                  : 'border-white/20 text-slate-300/80 hover:border-sky-300/60 hover:text-white'
              }`}
              title={`Terrain ${QUALITY_PRESETS[tier].terrainGrid}x${QUALITY_PRESETS[tier].terrainGrid}, Shadow ${QUALITY_PRESETS[tier].shadowMapSize}px`}
            >
              {tier}
            </button>
          );
        })}
      </div>
    </div>
  );
}
