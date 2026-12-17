import { FOX } from "./origami";

/** The fox on the blue highlighter. Square: iOS rounds it. */
export const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" fill="#9ce"/><g transform="translate(21 20) scale(2.16)" color="#222">${FOX.replaceAll("currentColor", "#222")}</g></svg>`;
export const iconUrl = `data:image/svg+xml;base64,${Buffer.from(iconSvg).toString("base64")}`;
