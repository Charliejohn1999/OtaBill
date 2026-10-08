// Rasterisation d'un PDF en images de pages nettes via pdf.js.
// Permet un aperçu « premium » (pas de chrome du lecteur PDF natif, swap fluide,
// scroll préservé). pdf.js est chargé à la demande pour ne pas alourdir le bundle.

let _pdfjsPromise = null;

async function getPdfjs() {
  if (!_pdfjsPromise) {
    _pdfjsPromise = (async () => {
      const pdfjs = await import("pdfjs-dist");
      const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      return pdfjs;
    })();
  }
  return _pdfjsPromise;
}

// Préchargement en tâche de fond (après la connexion) : la librairie pdf.js
// et son worker sont prêts avant la première ouverture d'un éditeur, au lieu
// d'être téléchargés et analysés à ce moment-là.
export async function preloadPdfjs() {
  await getPdfjs();
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  await fetch(workerUrl, { priority: "low" }).catch(() => {});
}

/**
 * Rend chaque page du PDF en image (dataURL).
 * @param {ArrayBuffer} data  octets du PDF
 * @param {{ targetWidth?: number, scaleCap?: number }} opts
 * @returns {Promise<{ pages: string[], ratio: number }>} images + ratio largeur/hauteur page 1
 */
export async function rasterizePdf(data, { targetWidth = 720, scaleCap = 2 } = {}) {
  const pdfjs = await getPdfjs();
  // pdf.js consomme (transfère) le buffer : on lui passe une copie.
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
  try {
    const dpr = Math.min(window.devicePixelRatio || 1, scaleCap);
    const pages = [];
    let ratio = 210 / 297;
    for (let i = 1; i <= doc.numPages; i += 1) {
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      if (i === 1) ratio = base.width / base.height;
      const scale = (targetWidth / base.width) * dpr;
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport }).promise;
      pages.push(canvas.toDataURL("image/png"));
    }
    return { pages, ratio };
  } finally {
    doc.destroy();
  }
}
