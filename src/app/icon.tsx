import { ImageResponse } from "next/og";
import { iconUrl } from "@/lib/icon-art";

export const contentType = "image/png";
export const generateImageMetadata = () => [64, 192, 512].map((n) => ({ id: String(n), size: { width: n, height: n }, contentType }));
export default async function Icon({ id }: { id: Promise<string | number> }) {
  const n = Number(await id);
   
  return new ImageResponse(<img src={iconUrl} width={n} height={n} alt="" />, { width: n, height: n });
}
