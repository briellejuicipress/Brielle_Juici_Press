import type { SiteContent } from "@/lib/content-schema";

export function BrandMark({
  content,
  compact = false,
}: {
  content: SiteContent;
  compact?: boolean;
}) {
  return (
    <div className="inline-flex flex-col items-center justify-center select-none">
      <div className="mb-0.5 flex items-center justify-center">
        <svg
          viewBox="0 0 32 20"
          className={compact ? "h-3.5 w-5" : "h-4 w-6"}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M16 18C16 18 10 16 7 11C4 6 6 2 6 2C6 2 11 3 14 7C16 9.5 16 14 16 18Z"
            fill="#ffffff"
          />
          <path
            d="M16 18C16 18 22 15 25 10C28 5 26 1 26 1C26 1 21 2 18 6C16 8.5 16 14 16 18Z"
            fill="#ffffff"
          />
          <path
            d="M16 18V8"
            stroke="#111111"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <span
        className={`font-extrabold leading-none text-white ${
          compact
            ? "text-sm tracking-[0.18em]"
            : "text-base tracking-[0.18em] sm:text-lg sm:tracking-[0.25em]"
        }`}
      >
        {content.brand.shortName}
      </span>
      <div className="mt-0.5 flex items-center gap-1 sm:gap-1.5">
        <span className="h-[1px] w-2 bg-white/60 sm:w-2.5" />
        <span className="text-[7.5px] font-medium uppercase tracking-[0.16em] text-neutral-300 sm:text-[8px] sm:tracking-[0.22em]">
          {content.brand.subMark}
        </span>
        <span className="h-[1px] w-2 bg-white/60 sm:w-2.5" />
      </div>
    </div>
  );
}
