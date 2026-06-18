import { PDFDocument } from 'pdf-lib';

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
