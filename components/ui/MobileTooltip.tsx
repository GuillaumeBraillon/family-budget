import React, { useState, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { Info, X } from "lucide-react";

interface MobileTooltipProps {
  text: React.ReactNode;
  icon?: React.ReactNode;
  iconSize?: number;
  iconClassName?: string;
  widthClass?: string;
  ariaLabel?: string;
}

export const MobileTooltip: React.FC<MobileTooltipProps> = ({
  text,
  icon,
  iconSize = 14,
  iconClassName = "text-slate-500 hover:text-indigo-500",
  widthClass = "w-56",
  ariaLabel = "Afficher les détails",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [adjustedLeft, setAdjustedLeft] = useState<number | null>(null);
  const [placement, setPlacement] = useState<"top" | "bottom">("top");
  const tooltipRef = useRef<HTMLDivElement>(null);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!isOpen) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      setPosition({
        top: rect.top,
        left: rect.left + rect.width / 2,
      });
      setAdjustedLeft(null);
      setPlacement("top");
    }
    setIsOpen(!isOpen);
  };

  useLayoutEffect(() => {
    if (isOpen && tooltipRef.current) {
      const rect = tooltipRef.current.getBoundingClientRect();
      const screenWidth = window.innerWidth;
      const screenHeight = window.innerHeight;
      const margin = 10;

      // Calcul du débordement
      let newLeft = position.left;
      const halfWidth = rect.width / 2;

      if (newLeft + halfWidth > screenWidth - margin) {
        newLeft = screenWidth - margin - halfWidth;
      } else if (newLeft - halfWidth < margin) {
        newLeft = margin + halfWidth;
      }

      if (newLeft !== position.left) {
        const timer = setTimeout(() => setAdjustedLeft(newLeft), 0);
        return () => clearTimeout(timer);
      }

      const wouldOverflowTop = position.top - rect.height - 12 < margin;
      const nextPlacement: "top" | "bottom" = wouldOverflowTop ? "bottom" : "top";
      if (nextPlacement !== placement) {
        const timer = setTimeout(() => setPlacement(nextPlacement), 0);
        return () => clearTimeout(timer);
      }

      if (nextPlacement === "bottom" && position.top + rect.height + 32 > screenHeight - margin) {
        tooltipRef.current.style.maxHeight = `${Math.max(120, screenHeight - position.top - 36)}px`;
        tooltipRef.current.style.overflowY = "auto";
      } else {
        tooltipRef.current.style.maxHeight = "";
        tooltipRef.current.style.overflowY = "";
      }
    }
  }, [isOpen, placement, position.left, position.top]);

  const currentLeft = adjustedLeft ?? position.left;
  const arrowOffset = position.left - currentLeft;

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        className={`inline-flex items-center justify-center align-middle transition-colors ml-1 min-w-[24px] min-h-[24px] ${iconClassName}`}
        aria-label={ariaLabel}
      >
        {icon || <Info size={iconSize} />}
      </button>
      {isOpen &&
        createPortal(
          <div className="relative z-[9999]">
            <div
              role="presentation"
              className="fixed inset-0 cursor-default"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
              }}
            />

            <div
              role="presentation"
              ref={tooltipRef}
              className={`fixed ${widthClass} p-2 bg-white border border-slate-300 text-slate-800 text-[11px] rounded-lg shadow-xl animate-in zoom-in-95 fade-in duration-200 normal-case font-normal tracking-normal text-left`}
              style={{
                top: placement === "top" ? position.top - 6 : position.top + 26,
                left: currentLeft,
                transform: placement === "top" ? "translate(-50%, -100%)" : "translate(-50%, 0)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-start mb-1 font-bold border-b border-slate-200 pb-1">
                <span>Détails</span>
                <button type="button" className="cursor-pointer hover:text-red-500 transition-colors" onClick={() => setIsOpen(false)} aria-label="Fermer">
                  <X size={10} />
                </button>
              </div>
              {text}
              {placement === "top" ? (
                <div
                  className="absolute top-full border-4 border-transparent border-t-white"
                  style={{
                    left: "50%",
                    transform: `translateX(calc(-50% + ${arrowOffset}px))`,
                  }}
                ></div>
              ) : (
                <div
                  className="absolute bottom-full border-4 border-transparent border-b-white"
                  style={{
                    left: "50%",
                    transform: `translateX(calc(-50% + ${arrowOffset}px))`,
                  }}
                ></div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
