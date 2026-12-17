type TocEntry = { label: string; href: string; subitems?: TocEntry[] };
export type MobiBook = {
  sections: { linear?: string; loadText?: () => Promise<string> }[];
  toc?: TocEntry[];
  metadata: { title?: string; author?: string[]; language?: string };
  mobi: { loadResource(index: number): Promise<ArrayBuffer | Uint8Array> };
  loadFlow?(index: number): Promise<Uint8Array>;
  getCover(): Promise<Blob | undefined>;
  resolveHref(href: string): Promise<{ index: number; anchor: (doc: Document) => Element | null } | undefined>
    | { index: number; anchor: (doc: Document) => Element | null } | undefined;
};
export const isMOBI: (file: Blob) => Promise<boolean>;
export class MOBI {
  constructor(options: { unzlib: (data: Uint8Array) => Uint8Array });
  open(file: Blob): Promise<MobiBook>;
}
