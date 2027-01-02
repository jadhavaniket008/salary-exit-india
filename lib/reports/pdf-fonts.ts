/**
 * Fonts for the PDF renderer: Noto Sans (OFL), which has the rupee sign.
 * Works in Node (reads node_modules) and in the browser (fetches the bundled
 * same-origin asset).
 */

import fontkit from "@pdf-lib/fontkit";

export type ReportFonts = { regular: Uint8Array; bold: Uint8Array };

const FONT_DIR = ["node_modules", "@expo-google-fonts", "noto-sans"] as const;
const REGULAR = ["400Regular", "NotoSans_400Regular.ttf"] as const;
const BOLD = ["700Bold", "NotoSans_700Bold.ttf"] as const;

async function fetchFont(url: URL): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Report font could not be loaded (${response.status}).`);
  return new Uint8Array(await response.arrayBuffer());
}

async function readFonts(): Promise<ReportFonts> {
  if (typeof process !== "undefined" && process.versions?.node) {
    // `getBuiltinModule` keeps Node built-ins out of the browser bundle (Node 20.16+ / 22.3+).
    const { readFile } = process.getBuiltinModule("node:fs").promises;
    const { join } = process.getBuiltinModule("node:path");
    const read = async (file: readonly [string, string]) =>
      new Uint8Array(await readFile(join(/* turbopackIgnore: true */ process.cwd(), ...FONT_DIR, ...file)));
    const [regular, bold] = await Promise.all([read(REGULAR), read(BOLD)]);
    return { regular, bold };
  }
  // The bundler copies these files into the build and rewrites the URLs.
  const [regular, bold] = await Promise.all([
    fetchFont(new URL("../../node_modules/@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf", import.meta.url)),
    fetchFont(new URL("../../node_modules/@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf", import.meta.url)),
  ]);
  return { regular, bold };
}

let cached: Promise<ReportFonts> | null = null;

export function loadReportFonts(): Promise<ReportFonts> {
  cached ??= readFonts().catch((error: unknown) => {
    cached = null;
    throw error;
  });
  return cached;
}

type GlyphSubset = { glyf: Uint8Array[]; offset: number; _addGlyph: (glyphId: number) => number };
type BufferConstructor = { alloc?: (size: number) => Uint8Array; new (size: number): Uint8Array };

/**
 * fontkit 1.x writes a short `loca` table (offsets stored halved) without padding
 * glyphs to an even length, so subsetted text extracts correctly but draws as
 * blanks. Pad each glyph as it is added to the subset.
 */
function padSubsetGlyphs(subset: GlyphSubset): GlyphSubset {
  if (typeof subset._addGlyph !== "function") {
    throw new Error("Unsupported fontkit version: the subset padding fix cannot be applied.");
  }
  const addGlyph = subset._addGlyph.bind(subset);
  subset._addGlyph = (glyphId) => {
    const index = addGlyph(glyphId);
    const last = subset.glyf.length - 1;
    const glyph = subset.glyf[last];
    if (glyph.length % 2 === 1) {
      const Bytes = glyph.constructor as unknown as BufferConstructor;
      const padded = Bytes.alloc ? Bytes.alloc(glyph.length + 1) : new Bytes(glyph.length + 1);
      padded.set(glyph);
      subset.glyf[last] = padded;
      subset.offset += 1;
    }
    return index;
  };
  return subset;
}

/** `@pdf-lib/fontkit` with the subsetting fix applied. Pass to `registerFontkit`. */
export const reportFontkit = {
  create(data: Uint8Array, postscriptName?: string) {
    const font = fontkit.create(data, postscriptName);
    const createSubset = font.createSubset.bind(font);
    font.createSubset = () =>
      padSubsetGlyphs(createSubset() as unknown as GlyphSubset) as unknown as ReturnType<typeof createSubset>;
    return font;
  },
};
