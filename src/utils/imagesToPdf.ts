import * as Print from 'expo-print';

export type PdfLayout = 'one' | 'two' | 'four';
export type PdfPageSize = 'letter' | 'legal';

export interface PdfImage {
  /** Imagen en base64 (sin el prefijo data:). */
  base64: string;
  /** Tipo MIME, ej: 'image/jpeg'. Por defecto 'image/jpeg'. */
  mimeType?: string | null;
}

export interface BuildPdfResult {
  uri: string;
  name: string;
}

const PER_PAGE: Record<PdfLayout, number> = {
  one: 1,
  two: 2,
  four: 4,
};

// Proporción real de cada hoja (ancho/alto) para que la previsualización
// respete el aspecto del papel.
export const PAGE_RATIO: Record<PdfPageSize, number> = {
  letter: 21.59 / 27.94,
  legal: 21.59 / 35.56,
};

export const imagesPerPage = (layout: PdfLayout) => PER_PAGE[layout];

const chunk = <T,>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

// Dimensiones (en %) de cada celda según el layout. Con flex-wrap esto arma
// la grilla correspondiente dentro de cada hoja.
const slotSize = (layout: PdfLayout) => {
  if (layout === 'one') return { w: '100%', h: '100%' };
  if (layout === 'two') return { w: '100%', h: '50%' };
  return { w: '50%', h: '50%' };
};

const pagesMarkup = (images: PdfImage[], layout: PdfLayout): string => {
  const { w, h } = slotSize(layout);
  const pages = chunk(images, PER_PAGE[layout]);
  return pages
    .map((group) => {
      const slots = group
        .map((img) => {
          const mime = img.mimeType || 'image/jpeg';
          return `<div class="slot" style="width:${w};height:${h};">
            <img src="data:${mime};base64,${img.base64}" />
          </div>`;
        })
        .join('');
      return `<section class="page">${slots}</section>`;
    })
    .join('');
};

// Estilos compartidos por impresión y previsualización: así lo que ves es
// exactamente lo que se imprime.
const SHARED_PAGE_CSS = `
  * { box-sizing: border-box; }
  .page {
    display: flex;
    flex-flow: row wrap;
    align-content: center;
    justify-content: center;
    padding: 4%;
  }
  .slot {
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    padding: 1.5%;
  }
  .slot img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
`;

const buildPrintHtml = (
  images: PdfImage[],
  layout: PdfLayout,
  pageSize: PdfPageSize,
): string => `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      @page { size: ${pageSize}; margin: 0; }
      html, body { margin: 0; padding: 0; }
      ${SHARED_PAGE_CSS}
      .page {
        width: 100%;
        height: 100vh;
        page-break-after: always;
      }
      .page:last-child { page-break-after: auto; }
    </style>
  </head>
  <body>${pagesMarkup(images, layout)}</body>
</html>`;

/**
 * HTML pensado para mostrar en un WebView. Renderiza cada hoja como una
 * "página" blanca con la proporción real del papel sobre un fondo gris, para
 * que el usuario vea cómo quedará impreso antes de generar el PDF.
 */
export const buildPreviewHtml = (
  images: PdfImage[],
  layout: PdfLayout,
  pageSize: PdfPageSize,
): string => `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
    <style>
      html, body { margin: 0; padding: 0; background: #8a8f98; }
      body { padding: 12px; }
      ${SHARED_PAGE_CSS}
      .page {
        width: 100%;
        aspect-ratio: ${PAGE_RATIO[pageSize]};
        background: #ffffff;
        border-radius: 6px;
        margin: 0 auto 14px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.25);
      }
    </style>
  </head>
  <body>${pagesMarkup(images, layout)}</body>
</html>`;

/**
 * Genera un PDF imprimible a partir de varias imágenes (en base64) usando el
 * motor de impresión nativo. Útil para combinar, por ejemplo, las dos caras de
 * un carnet en una sola hoja.
 */
export const buildImagesPdf = async (
  images: PdfImage[],
  options: { layout: PdfLayout; pageSize: PdfPageSize; fileName?: string },
): Promise<BuildPdfResult> => {
  if (images.length === 0) {
    throw new Error('Agrega al menos una imagen.');
  }
  const html = buildPrintHtml(images, options.layout, options.pageSize);
  const { uri } = await Print.printToFileAsync({ html, base64: false });

  const safeName = (options.fileName?.trim() || 'Documento').replace(/\.pdf$/i, '');
  return { uri, name: `${safeName}.pdf` };
};
