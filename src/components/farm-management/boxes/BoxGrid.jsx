import PropTypes from "prop-types";
import { Plus, Check, Circle } from "lucide-react";
import { rackSlots, slotKey } from "@/lib/boxPositions";
import { boxHasCrab } from "@/utils/boxOccupancy";
import useTranslation from "@/hooks/useTranslation";

// Inventory and the picker share the same row view, independent of table search/pagination.
export default function BoxGrid({ frame, boxes, onPick, mode = "inventory", current, position, quantity = 1, selectedSlots = [], limit, disabled }) {
  const { language } = useTranslation();
  const en = language === "en";
  const { slots, missing } = rackSlots(frame, boxes);
  const empty = slots.filter(s => !s.box);
  const picker = mode !== "inventory";
  const manual = mode === "manual";
  const auto = mode === "auto";
  const preview = auto ? empty.slice(0, Number.isInteger(quantity) && quantity > 0 && quantity <= limit ? quantity : 0) : selectedSlots;
  const numbers = new Map(preview.map((slot,i) => [slotKey(slot), i + 1]));
  const active = position || current;
  const label = (tier, col) => (en ? "Tier " : "Tầng ") + tier + (en ? " · Column " : " · Cột ") + col;
  return (
    <div className={picker ? "min-w-0 space-y-3" : "mb-5 min-w-0 space-y-3 rounded-xl border border-[#d8e7e9] bg-[#f7fafb] p-3 sm:p-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#153b56]">
          {auto ? (en ? "Placement preview" : "Xem trước vị trí") :
            picker ? (en ? "Rack position" : "Vị trí trên kệ") : (en ? "Front view" : "Sơ đồ kệ nhìn từ phía trước")}
        </h3>
        {manual && <button type="button" onClick={() => onPick(null)} disabled={disabled || !numbers.size}
          className="text-xs font-semibold text-teal-800 hover:underline disabled:opacity-50">
          {en ? "Clear selection" : "Bỏ chọn tất cả"}
        </button>}
        {!picker && <span className="text-xs font-medium text-[#466778]">
          {slots.length - empty.length}/{slots.length} {en ? "bays used" : "ô đã đặt hộp"}
        </span>}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#486778]">
        {[[en ? "No box" : "Chưa đặt hộp", "border border-dashed border-[#93aab7] bg-white"],
          [en ? "Empty box" : "Hộp trống", "bg-[#baddf5]"],[en ? "With crab" : "Có cua", "bg-[#2da48e]"]].map(([name,color]) =>
          <span className="flex items-center gap-1.5" key={name}><span className={"size-3 rounded-sm " + color}/>{name}</span>)}
      </div>
      <div className={"@container max-w-full overflow-auto rounded-lg pb-1 " + (picker ? "max-h-56" : "max-h-80")}>
        <div className={"grid w-full gap-1.5 text-xs [--label:56px] @max-[520px]:gap-1 @max-[520px]:text-[11px] @max-[520px]:[--label:40px] @max-[520px]:[--bay:47px] " +
          (picker ? "[--bay:86px]" : "[--bay:100px]")}
          style={{ gridTemplateColumns: "var(--label) repeat(" + frame.columns + ", minmax(var(--bay), 1fr))" }}>
          <span className="sticky left-0 top-0 z-20 bg-[#f7fafb]"/>
          {Array.from({ length: frame.columns }, (_, i) => <span key={i} className="sticky top-0 z-10 bg-[#f7fafb] py-1 text-center text-[#526f79]">{en ? "Col " : "Cột "}{i + 1}</span>)}
          {Array.from({ length: frame.tiers }, (_, i) => {
            const tier = frame.tiers - i;
            return <div className="contents" key={tier}>
              <span className="sticky left-0 z-[1] flex items-center bg-[#f7fafb] font-semibold text-[#38556b]">{en ? "Tier " : "Tầng "}{tier}</span>
              {slots.slice((tier - 1) * frame.columns, tier * frame.columns).map(slot => {
                const { box, columnNumber: col } = slot;
                const occupied = box && boxHasCrab(box);
                const number = numbers.get(slotKey(slot));
                const selected = Boolean(number) || (active?.tierNumber === tier && active?.columnNumber === col);
                const locked = disabled || auto || (picker && box && box.id !== current?.id)
                  || (manual && !selected && numbers.size >= limit);
                const title = label(tier,col) + " · " + (box ? box.code + (occupied ? en ? " · With crab" : " · Có cua" : "") : en ? "New box" : "Tạo hộp");
                return (
                  <button key={col} type="button" data-slot={tier+"-"+col} aria-label={title} title={title}
                    disabled={Boolean(locked)} aria-pressed={picker ? selected : undefined}
                    onClick={() => onPick({ tierNumber:tier, columnNumber:col },box)}
                    className={"relative flex min-w-0 items-center justify-center gap-1 rounded-lg border px-1 font-semibold transition-colors enabled:hover:border-teal-600 enabled:hover:bg-teal-50 focus-visible:outline-teal-600 @max-[520px]:px-0.5 @max-[520px]:text-[10px] " +
                      (picker ? "h-10 text-[11px] " : "h-12 ") +
                      (selected ? "border-[#106a62] bg-[#147e75] text-white enabled:hover:bg-[#106a62]!" :
                        occupied ? "border-teal-300 bg-teal-100 text-teal-900" : box ? "border-[#b6d9f2] bg-[#e2f1fd] text-[#215579]" :
                          "border-dashed border-[#afc6d0] bg-white text-[#678897]")}>
                    {selected ? <Check size={14} className="shrink-0 @max-[520px]:size-2.5"/> : occupied ? <Circle size={8} fill="#168773" className="shrink-0 @max-[520px]:absolute @max-[520px]:right-1 @max-[520px]:top-1 @max-[520px]:size-1.5"/> : null}
                    {box ? <span className="line-clamp-2 [overflow-wrap:anywhere]">{box.code}</span> :
                      number ? <span className="tabular-nums">{number}</span> :
                        selected ? <span>{en ? "New" : "Mới"}</span> : auto ? null : <Plus size={15}/>}
                  </button>
                );
              })}
            </div>;
          })}
        </div>
      </div>
      <p className="text-xs leading-relaxed text-[#526f79]">
        {!picker ? (en ? "Select a free bay to add a box, or a box to edit its position." : "Bấm ô trống để tạo hộp hoặc bấm mã hộp để chỉnh vị trí.") :
          auto ? (en ? "Fill free slots from left to right, starting at the bottom." : "Xếp vào ô trống từ trái sang phải, từ tầng dưới lên.") :
          manual ? (en ? "Numbers show the order of assignment. Select a slot again to remove it." : "Số trên ô là thứ tự cấp mã hộp. Bấm lại ô đã chọn để bỏ chọn.") :
          active?.tierNumber ? label(active.tierNumber,active.columnNumber) + (en ? " · Select a free bay to move." : " · Chọn ô trống để đổi vị trí.") :
          (en ? "Choose an available bay." : "Chọn ô trống để đặt hộp.")}
      </p>
      {missing.length > 0 && <p className="text-xs text-amber-800">{missing.length} {en ? "boxes need placement" : "hộp chưa có vị trí hợp lệ"}</p>}
    </div>
  );
}

BoxGrid.propTypes = {
  frame: PropTypes.object.isRequired, boxes: PropTypes.array.isRequired, onPick: PropTypes.func.isRequired,
  mode: PropTypes.oneOf(["inventory","auto","manual","edit"]), selectedSlots: PropTypes.array, limit: PropTypes.number,
  current: PropTypes.object, position: PropTypes.object, quantity: PropTypes.number, disabled: PropTypes.bool,
};
