import type { TextFont } from "@betternotez/core";
import { StandardFonts } from "pdf-lib";

interface FontFace {
  readonly label: string;
  /**
   * The screen face. Each family lists the PDF standard font first, then the system fonts with the same
   * letter widths, so a line wraps at the same word on screen and in the export.
   */
  readonly css: string;
  /** The export's face in each weight and slant. */
  readonly pdf: { readonly regular: StandardFonts; readonly bold: StandardFonts; readonly italic: StandardFonts; readonly boldItalic: StandardFonts };
}

/**
 * The fonts a text box can use. They are the three families every PDF viewer has built in, so the export draws
 * the font chosen on screen without embedding a font file.
 */
export const TEXT_FONTS: Readonly<Record<TextFont, FontFace>> = {
  sans: {
    label: "Sans",
    css: 'Helvetica, Arial, "Liberation Sans", "Nimbus Sans", sans-serif',
    pdf: {
      regular: StandardFonts.Helvetica,
      bold: StandardFonts.HelveticaBold,
      italic: StandardFonts.HelveticaOblique,
      boldItalic: StandardFonts.HelveticaBoldOblique,
    },
  },
  serif: {
    label: "Serif",
    css: '"Times New Roman", Times, "Liberation Serif", "Nimbus Roman", serif',
    pdf: {
      regular: StandardFonts.TimesRoman,
      bold: StandardFonts.TimesRomanBold,
      italic: StandardFonts.TimesRomanItalic,
      boldItalic: StandardFonts.TimesRomanBoldItalic,
    },
  },
  mono: {
    label: "Mono",
    css: '"Courier New", Courier, "Liberation Mono", "Nimbus Mono PS", monospace',
    pdf: {
      regular: StandardFonts.Courier,
      bold: StandardFonts.CourierBold,
      italic: StandardFonts.CourierOblique,
      boldItalic: StandardFonts.CourierBoldOblique,
    },
  },
};

export function pdfFontOf(font: TextFont, bold: boolean, italic: boolean): StandardFonts {
  const faces = TEXT_FONTS[font].pdf;
  if (bold) return italic ? faces.boldItalic : faces.bold;
  return italic ? faces.italic : faces.regular;
}
