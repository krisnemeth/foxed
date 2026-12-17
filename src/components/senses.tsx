import type { Sense } from "@/db/schema";

/** A dictionary entry's meanings, numbered when there is more than one. */
export function Senses({ senses }: { senses: Sense[] }) {
  const many = senses.length > 1;
  return (
    <ol className="space-y-1.5">
      {senses.map((s, i) => (
        <li key={i} className={many ? "grid grid-cols-[1.125rem_1fr] text-[15px] leading-[21px]" : "text-[15px] leading-[21px]"}>
          {many && <span className="text-[13px] text-soft tabular-nums">{i + 1}</span>}
          <span>{s.note && <em className="text-soft">{s.note} </em>}{s.gloss}</span>
        </li>
      ))}
    </ol>
  );
}
