import { FOX } from "./fox";

/** The fox on the blue highlighter. Square: iOS rounds it. */
const line = `stroke="#222" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
export const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#9ce"/><g transform="translate(17.5 16) scale(1.45)"><path d="${FOX.head}" fill="#fa7" ${line}/><path d="${FOX.ears}" fill="#222"/><path d="${FOX.pages}" fill="#eee" ${line}/><path d="${FOX.fold}" fill="none" ${line}/><path d="${FOX.nose}" fill="#222"/>${FOX.eyes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#222"/>`).join("")}</g></svg>`;
export const iconUrl = `data:image/svg+xml;base64,${Buffer.from(iconSvg).toString("base64")}`;
