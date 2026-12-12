import { AiStylistDrawer } from '@/components/common/AiStylistDrawer';

export function FloatingContactActions() {
  return (
    <div
      aria-label="NINE7EVEN AI Stylist assistant"
      className="pointer-events-none fixed right-3 bottom-[72px] z-40 flex flex-col items-end md:right-6 md:bottom-6"
    >
      <div className="pointer-events-auto">
        <AiStylistDrawer />
      </div>
    </div>
  );
}
