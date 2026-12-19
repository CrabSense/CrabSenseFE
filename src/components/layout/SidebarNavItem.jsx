// 2026-12-03 01:35 (+07): mục menu giống System Admin: chữ 12px đậm, mục đang chọn là gradient teal-xanh lá chữ trắng.
// 2026-12-03 00:40 (+07): đổi màu sang nền sáng + xanh ngọc đồng bộ System Admin.
import PropTypes from "prop-types";
import { NavLink } from "react-router-dom";

function SidebarNavItem({ to, icon: Icon, label, collapsed = false, onClick, multiline = false, end = true }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      title={label}
      aria-label={label}
      className={({ isActive }) =>
        [
          "group relative flex min-h-10 w-full",
          "items-center overflow-hidden rounded-xl",
          "border text-[12px] font-semibold",
          "no-underline",

          // Background and border animations
          "transition-[background-color,border-color,color]",
          "duration-200 ease-out",

          isActive
            ? "border-transparent bg-gradient-to-r from-[#147a8f] to-[#2e9b5f] text-white shadow-sm"
            : "border-transparent text-[#244b60] hover:bg-[#e6f4ee]",
        ].join(" ")
      }
    >
      {() => (
        <>
          {/* ICON - MOVES SMOOTHLY */}
          <span
            className={[
              "absolute top-1/2",
              "flex h-6 w-6 shrink-0",
              "items-center justify-center",
              "-translate-y-1/2",

              // Animate icon position independently
              "transition-[left,transform]",
              "duration-[320ms]",
              "ease-[cubic-bezier(0.22,1,0.36,1)]",
              "motion-reduce:transition-none",

              collapsed
                ? ["min-[901px]:left-1/2", "min-[901px]:-translate-x-1/2"].join(
                    " ",
                  )
                : ["min-[901px]:left-3", "min-[901px]:translate-x-0"].join(" "),

              // Always expanded on mobile
              "max-[900px]:left-3",
              "max-[900px]:translate-x-0",
            ].join(" ")}
          >
            <Icon
              size={17}
              strokeWidth={2}
              aria-hidden="true"
              className=""
            />
          </span>

          {/* LABEL - DELAYED FADE IN */}
          <span
            className={[
              "absolute left-11 right-3",
              multiline ? "whitespace-normal break-words text-[12px] leading-tight" : "truncate whitespace-nowrap",

              "transition-opacity",
              "duration-[180ms]",
              "ease-out",
              "motion-reduce:transition-none",

              collapsed
                ? [
                    "min-[901px]:opacity-0",
                    "min-[901px]:invisible",
                    "min-[901px]:delay-0",
                  ].join(" ")
                : [
                    "min-[901px]:opacity-100",
                    "min-[901px]:visible",
                    "min-[901px]:delay-[270ms]",
                  ].join(" "),

              "max-[900px]:opacity-100",
              "max-[900px]:visible",
            ].join(" ")}
          >
            {label}
          </span>

        </>
      )}
    </NavLink>
  );
}

SidebarNavItem.propTypes = {
  to: PropTypes.string.isRequired,
  icon: PropTypes.elementType.isRequired,
  label: PropTypes.string.isRequired,
  collapsed: PropTypes.bool,
  onClick: PropTypes.func,
  multiline: PropTypes.bool,
  end: PropTypes.bool,
};

export default SidebarNavItem;
