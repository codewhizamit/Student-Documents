import JSZip from 'jszip';
import { saveAs } from 'file-saver';

/**
 * Generates and downloads the ZIP package
 * @param {string} studentName
 * @param {File[]} allFiles Array of files to be included
 */
export async function generateAndDownloadZip(studentName, allFiles) {
  const zip = new JSZip();

  // Add all files to the root of the ZIP
  // If we wanted folders we could use zip.folder('foldername').file(...)
  for (const file of allFiles) {
    if (file) {
      zip.file(file.name, file);
    }
  }

  const content = await zip.generateAsync({ type: 'blob' });
  saveAs(content, `${studentName.trim() || 'STUDENT'}.zip`);
}
