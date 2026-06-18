import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

/**
 * Converts an image File (JPG/PNG) to a PDF File
 * @param {File} imageFile
 * @param {string} fileName 
 * @returns {Promise<File>}
 */
export async function imageToPdf(imageFile, fileName) {
  const pdfDoc = await PDFDocument.create();
  const imageBytes = await imageFile.arrayBuffer();
  
  let image;
  if (imageFile.type === 'image/jpeg' || imageFile.type === 'image/jpg') {
    image = await pdfDoc.embedJpg(imageBytes);
  } else if (imageFile.type === 'image/png') {
    image = await pdfDoc.embedPng(imageBytes);
  } else {
    throw new Error(`Unsupported image type: ${imageFile.type}`);
  }

  const { width, height } = image.scale(1);
  const page = pdfDoc.addPage([width, height]);
  page.drawImage(image, {
    x: 0,
    y: 0,
    width: width,
    height: height,
  });

  const pdfBytes = await pdfDoc.save();
  return new File([pdfBytes], fileName, { type: 'application/pdf' });
}

/**
 * Merges multiple PDF/Image files into a single PDF
 * @param {File[]} files 
 * @param {string} outputName 
 * @returns {Promise<File>}
 */
export async function mergeFilesToPdf(files, outputName) {
  const mergedPdf = await PDFDocument.create();

  for (const file of files) {
    let pdfBytes;
    if (file.type.startsWith('image/')) {
      const tempPdf = await imageToPdf(file, 'temp.pdf');
      pdfBytes = await tempPdf.arrayBuffer();
    } else {
      pdfBytes = await file.arrayBuffer();
    }

    const pdfDoc = await PDFDocument.load(pdfBytes);
    const copiedPages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
    
    for (const page of copiedPages) {
      mergedPdf.addPage(page);
    }
  }

  const mergedPdfBytes = await mergedPdf.save();
  return new File([mergedPdfBytes], outputName, { type: 'application/pdf' });
}

/**
 * Converts an image File to a JPEG File using Canvas
 * @param {File} imageFile 
 * @param {string} fileName 
 * @returns {Promise<File>}
 */
export function imageToJpeg(imageFile, fileName) {
  return new Promise((resolve, reject) => {
    if (!imageFile.type.startsWith('image/')) {
      return reject(new Error('File is not an image'));
    }
    const img = new Image();
    const url = URL.createObjectURL(imageFile);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(async (blob) => {
        const arrayBuffer = await blob.arrayBuffer();
        resolve(new File([arrayBuffer], fileName, { type: 'image/jpeg' }));
        URL.revokeObjectURL(url);
      }, 'image/jpeg', 0.95);
    };
    img.onerror = (e) => reject(e);
    img.src = url;
  });
}

/**
 * Converts the first page of a PDF File to a JPEG File using pdfjs-dist
 * @param {File} pdfFile 
 * @param {string} fileName 
 * @returns {Promise<File>}
 */
export async function pdfToJpeg(pdfFile, fileName) {
  const arrayBuffer = await pdfFile.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2.0 }); // High res
  
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  
  await page.render({ canvasContext: ctx, viewport }).promise;
  
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      const buffer = await blob.arrayBuffer();
      resolve(new File([buffer], fileName, { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.95);
  });
}
