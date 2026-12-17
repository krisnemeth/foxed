/**
 * The bar at the bottom of the phone, on the shelf and in a book.
 *
 * An iPhone 14 Pro's screen has corners of 55pt. A bar 68 high has ends of 34, and sitting 21 from
 * the edges (21 + 34 = 55) puts its curve on the same centre as the glass around it.
 * Inside it the same rule again: 34 = 6 of rim + 28, the ends of a key 56 high.
 */
export const PILL = "inset-x-[21px] bottom-[21px] mx-auto h-[68px] max-w-[440px]";
export const PILL_BAR = "bar relative grid h-full gap-1 rounded-full border-(length:--stroke) border-ink rim-1.5";
export const PILL_KEY = "press relative flex flex-col items-center justify-center gap-0.5 rounded-full text-[11px] leading-[14px] font-medium text-(--bar-ink) transition-colors duration-200 aria-[current]:text-ink";
