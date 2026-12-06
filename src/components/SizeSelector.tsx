import { AVAILABLE_ICO_SIZES, type IcoSize } from "../types";

interface SizeSelectorProps {
  selectedSizes: IcoSize[];
  onChange: (sizes: IcoSize[]) => void;
  title?: string;
  helperText?: string;
}

export function SizeSelector({
  selectedSizes,
  onChange,
  title = "Розміри шарів у .ico",
  helperText = "Мультирозмірний набір гарантує чіткість у всіх масштабах Windows Explorer.",
}: SizeSelectorProps) {
  const isAllSelected = selectedSizes.length === AVAILABLE_ICO_SIZES.length;

  const toggleSize = (size: IcoSize) => {
    if (selectedSizes.includes(size)) {
      if (selectedSizes.length === 1) return;
      onChange(selectedSizes.filter((s) => s !== size));
    } else {
      onChange([...selectedSizes, size].sort((a, b) => a - b));
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-semibold text-slate-900">{title}</label>
        <button
          type="button"
          onClick={() =>
            onChange(isAllSelected ? [256] : [...AVAILABLE_ICO_SIZES])
          }
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isAllSelected ? "Лише 256×256" : "Усі (16–256 px)"}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {AVAILABLE_ICO_SIZES.map((size) => {
          const active = selectedSizes.includes(size);
          return (
            <button
              key={size}
              type="button"
              onClick={() => toggleSize(size)}
              className={`h-9 px-2 rounded-xl text-xs font-mono tabular-nums font-semibold border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent shadow-xs shadow-blue-600/20"
                  : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40"
              }`}
            >
              {size}×{size}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-slate-500 leading-relaxed">{helperText}</p>
    </div>
  );
}
