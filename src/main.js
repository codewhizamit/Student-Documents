import { mergeFilesToPdf, imageToPdf, imageToJpeg, pdfToJpeg } from './pdfProcessor.js';
import { generateAndDownloadZip } from './zipGenerator.js';
import { createIcons, icons } from 'lucide';

// Application State
const state = {
  passport: [],
  aadhaar: [],
  photo: [],
  teams: [],
  codice: [],
  '10th': [],
  '11th': [],
  '12th': [],
  bonafide: [],
  predicted: [],
  moi: [],
  ielts: [],
  ielts_receipt: [],
  cv: [],
  sop: [],
  lor1: [],
  lor2: [],
  neet: [],
  neet_receipt: [],
  work_exp: [],
  internship: [],
  study_module: [],
  custom: [],
  lor3: [],
  lor4: []
};

const fileMap = {}; // Will hold processed final File objects
let generatedFilesForPreview = [];
let missingFilesForPreview = [];

// Elements
const studentInput = document.getElementById('studentName');
const previewBtn = document.getElementById('previewBtn');
const generateBtn = document.getElementById('generateBtn');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const themeLabel = document.getElementById('themeLabel');

const modal = document.getElementById('previewModal');
const closePreviewBtn = document.getElementById('closePreviewBtn');
const confirmGenerateBtn = document.getElementById('confirmGenerateBtn');

const progressOverlay = document.getElementById('progressOverlay');
const progressTitle = document.getElementById('progressTitle');
const progressText = document.getElementById('progressText');

// Initialization
function init() {
  createIcons({ icons });
  setupThemeToggle();
  setupDropZones();
  
  previewBtn.addEventListener('click', () => handlePreview());
  generateBtn.addEventListener('click', () => handlePreview(true));
  closePreviewBtn.addEventListener('click', () => modal.classList.add('hidden'));
  confirmGenerateBtn.addEventListener('click', () => generateZip());
  
  // Custom document logic
  const addCustomBtn = document.getElementById('addCustomDocBtn');
  if (addCustomBtn) {
    addCustomBtn.addEventListener('click', () => {
      const nameInput = document.getElementById('customDocName');
      const fileInput = document.getElementById('customDocFile');
      
      const customName = nameInput.value.trim();
      if (!customName) {
        alert("Please enter a Document Name.");
        return;
      }
      if (!fileInput.files.length) {
        alert("Please choose a file first.");
        return;
      }
      
      const file = fileInput.files[0];
      file.customName = customName;
      state.custom.push(file);
      
      nameInput.value = '';
      fileInput.value = '';
      document.getElementById('customFileNameDisplay').textContent = 'No file selected';
      
      updateUI('custom');
    });
    
    document.getElementById('customDocFile').addEventListener('change', (e) => {
      if (e.target.files.length) {
        document.getElementById('customFileNameDisplay').textContent = e.target.files[0].name;
      } else {
        document.getElementById('customFileNameDisplay').textContent = 'No file selected';
      }
    });
  }
}

// Theme Handling
function setupThemeToggle() {
  themeToggleBtn.addEventListener('click', () => {
    const html = document.documentElement;
    const isDark = html.getAttribute('data-theme') === 'dark';
    if (isDark) {
      html.setAttribute('data-theme', 'light');
      themeLabel.textContent = 'Dark Mode';
      themeToggleBtn.innerHTML = '<i data-lucide="moon"></i> <span id="themeLabel">Dark Mode</span>';
    } else {
      html.setAttribute('data-theme', 'dark');
      themeLabel.textContent = 'Light Mode';
      themeToggleBtn.innerHTML = '<i data-lucide="sun"></i> <span id="themeLabel">Light Mode</span>';
    }
    createIcons({ icons });
  });
}

// File Drop Zones Handling
function setupDropZones() {
  Object.keys(state).forEach(id => {
    const dz = document.getElementById(`dz-${id}`);
    const input = document.getElementById(`input-${id}`);
    if (!dz || !input) return;

    // Click to open file dialog
    dz.addEventListener('click', () => input.click());

    input.addEventListener('change', (e) => {
      handleFiles(id, e.target.files);
      input.value = ''; // Reset input
    });

    dz.addEventListener('dragover', (e) => {
      e.preventDefault();
      dz.classList.add('drag-active');
    });

    dz.addEventListener('dragleave', () => {
      dz.classList.remove('drag-active');
    });

    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('drag-active');
      handleFiles(id, e.dataTransfer.files);
    });
  });
}

function handleFiles(id, fileList) {
  if (!fileList.length) return;
  const filesArray = Array.from(fileList);
  
  // Replace or append? For single file categories, maybe replace. 
  // The requirements say multiple pages should auto merge. We'll append.
  state[id] = [...state[id], ...filesArray];
  updateUI(id);
}

function removeFile(id, index) {
  state[id].splice(index, 1);
  updateUI(id);
}

// Expose to window for inline onclick in created HTML
window.removeFile = removeFile;

function updateUI(id) {
  const listEl = document.getElementById(`list-${id}`);
  const cardEl = document.querySelector(`.doc-card[data-id="${id}"]`);
  if (!cardEl) return;
  const badge = id === 'custom' ? document.getElementById('custom-status') : cardEl.querySelector('.status-badge');
  
  listEl.innerHTML = '';
  if (state[id].length === 0) {
    badge.className = 'status-badge status-empty';
    if (id === 'custom') badge.textContent = '0 Added';
    else badge.textContent = 'Empty';
    return;
  }

  badge.className = 'status-badge status-uploaded';
  if (id === 'custom') badge.textContent = `${state[id].length} Added`;
  else badge.textContent = 'Uploaded';

  state[id].forEach((file, index) => {
    const item = document.createElement('div');
    item.className = 'file-item glass-panel';
    const displayName = file.customName ? `${file.customName} (${file.name})` : file.name;
    item.innerHTML = `
      <span class="file-name" title="${displayName}"><i data-lucide="file"></i> ${displayName}</span>
      <button onclick="removeFile('${id}', ${index})"><i data-lucide="trash-2"></i></button>
    `;
    listEl.appendChild(item);
  });
  createIcons({ icons });
}

// Core Logic: Processing and Merging
async function processFiles() {
  const name = studentInput.value.trim().toUpperCase() || 'STUDENT';
  const finalFiles = [];
  generatedFilesForPreview = [];
  missingFilesForPreview = [];

  const addFile = (file, type = 'ready') => {
    finalFiles.push(file);
    generatedFilesForPreview.push({ name: file.name, type });
  };

  const checkMissing = (id, displayName) => {
    if (state[id].length === 0) {
      missingFilesForPreview.push(displayName);
      return true;
    }
    return false;
  };

  // Helper to rename a file while keeping its blob data
  const renameFile = (file, newName) => {
    return new File([file], newName, { type: file.type });
  };

  // 1. Process basic individual categories
  const categories = [
    { id: 'passport', baseName: 'PASSPORT', mergeAsPdf: true },
    { id: 'aadhaar', baseName: 'AADHAR', mergeAsPdf: true },
    { id: 'teams', baseName: 'TEAMS ID', ext: '.jpg' },
    { id: 'codice', baseName: 'CODICE FISCALE', ext: '.jpg' },
    { id: '10th', baseName: '10TH', mergeAsPdf: true },
    { id: '11th', baseName: '11TH', mergeAsPdf: true },
    { id: '12th', baseName: '12TH', mergeAsPdf: true },
    { id: 'bonafide', baseName: 'BONAFIDE', mergeAsPdf: true },
    { id: 'predicted', baseName: 'PREDICTED MARKSHEET', mergeAsPdf: true },
    { id: 'moi', baseName: 'MOI', mergeAsPdf: true },
    { id: 'ielts', baseName: 'IELTS', mergeAsPdf: true },
    { id: 'ielts_receipt', baseName: 'IELTS BOOKING RECEIPT', mergeAsPdf: true },
    { id: 'cv', baseName: 'CV', mergeAsPdf: true },
    { id: 'lor1', baseName: 'LOR1', mergeAsPdf: true },
    { id: 'lor2', baseName: 'LOR2', mergeAsPdf: true },
    { id: 'lor3', baseName: 'LOR3', mergeAsPdf: true },
    { id: 'lor4', baseName: 'LOR4', mergeAsPdf: true },
    { id: 'neet', baseName: 'NEET SCORECARD', mergeAsPdf: true },
    { id: 'neet_receipt', baseName: 'NEET RECEIPT', mergeAsPdf: true },
    { id: 'work_exp', baseName: 'WORK EXPERIENCE', mergeAsPdf: true },
    { id: 'internship', baseName: 'CERTIFICATE', mergeAsPdf: true },
    { id: 'study_module', baseName: 'STUDY MODULE', mergeAsPdf: true }
  ];

  for (const cat of categories) {
    if (checkMissing(cat.id, cat.baseName)) continue;

    if (cat.mergeAsPdf) {
      if (state[cat.id].length > 0) {
        const outName = `${cat.baseName} -- ${name}.pdf`;
        const merged = await mergeFilesToPdf(state[cat.id], outName);
        addFile(merged);
        fileMap[cat.id] = merged; // Store for complex merges later
      }
    } else {
      // Just rename the first file
      const file = state[cat.id][0];
      const ext = cat.ext || file.name.substring(file.name.lastIndexOf('.'));
      const outName = `${cat.baseName} -- ${name}${ext}`;
      addFile(renameFile(file, outName));
    }
  }

  // Handle Photo separately (Generates JPG and PDF)
  if (!checkMissing('photo', 'Passport Photo')) {
    const file = state['photo'][0];
    const baseName = `PHOTO -- ${name}`;
    
    if (file.type.startsWith('image/')) {
       const jpegFile = await imageToJpeg(file, `${baseName}.jpg`);
       addFile(jpegFile);
       const pdfFile = await imageToPdf(file, `${baseName}.pdf`);
       addFile(pdfFile);
    } else if (file.type === 'application/pdf') {
       const jpegFile = await pdfToJpeg(file, `${baseName}.jpg`);
       addFile(jpegFile);
       addFile(renameFile(file, `${baseName}.pdf`));
    } else {
       addFile(renameFile(file, `${baseName}.jpg`));
    }
  }

  // Handle SOP (DOC/DOCX - rename only)
  if (!checkMissing('sop', 'SOP')) {
    const file = state['sop'][0];
    const ext = file.name.substring(file.name.lastIndexOf('.'));
    addFile(renameFile(file, `SOP -- ${name}${ext}`));
  }

  // Handle Custom Documents
  for (const file of state['custom']) {
    const ext = file.name.substring(file.name.lastIndexOf('.'));
    const safeCustomName = (file.customName || 'CUSTOM_DOCUMENT').toUpperCase();
    const outName = `${safeCustomName} -- ${name}${ext}`;
    addFile(renameFile(file, outName));
  }

  // Complex Merges

  // Academic Rule
  if (fileMap['12th']) {
    // 12TH + 11TH + 10TH
    const toMerge = [fileMap['12th'], fileMap['11th'], fileMap['10th']].filter(Boolean);
    if (toMerge.length > 1) {
      const merged = await mergeFilesToPdf(toMerge, `12TH -- 11TH -- 10TH -- ${name}.pdf`);
      addFile(merged, 'merge');
    }
  } else if (fileMap['bonafide'] || fileMap['predicted']) {
    // BONAFIDE + PREDICTED + 11TH + 10TH
    const toMerge = [fileMap['bonafide'], fileMap['predicted'], fileMap['11th'], fileMap['10th']].filter(Boolean);
    if (toMerge.length > 1) {
      const merged = await mergeFilesToPdf(toMerge, `BONAFIDE -- PREDICTED MARKSHEET -- 11TH -- 10TH -- ${name}.pdf`);
      addFile(merged, 'merge');
    }
  }

  // LOR Merge
  if (fileMap['lor1'] || fileMap['lor2'] || fileMap['lor3'] || fileMap['lor4']) {
    const toMerge = [fileMap['lor1'], fileMap['lor2'], fileMap['lor3'], fileMap['lor4']].filter(Boolean);
    if (toMerge.length > 1) {
      const merged = await mergeFilesToPdf(toMerge, `LORS -- ${name}.pdf`);
      addFile(merged, 'merge');
    }
  }

  // IELTS Merge
  if (fileMap['ielts'] || fileMap['moi']) {
    const toMerge = [fileMap['ielts'], fileMap['moi']].filter(Boolean);
    if (toMerge.length > 1) {
      const merged = await mergeFilesToPdf(toMerge, `IELTS -- MOI -- ${name}.pdf`);
      addFile(merged, 'merge');
    }
  }

  // Professional Profile Merge
  if (fileMap['cv'] || fileMap['work_exp'] || fileMap['internship']) {
    const toMerge = [fileMap['cv'], fileMap['work_exp'], fileMap['internship']].filter(Boolean);
    if (toMerge.length > 1) {
      const merged = await mergeFilesToPdf(toMerge, `CV -- WORKEXPERIENCE -- CERTIFICATE -- ${name}.pdf`);
      addFile(merged, 'merge');
    }
  }

  return finalFiles;
}

// UI Actions
async function handlePreview(autoProceed = false) {
  const name = studentInput.value.trim().toUpperCase();
  if (!name) {
    alert("Please enter the Student Name first.");
    studentInput.focus();
    return;
  }

  progressOverlay.classList.remove('hidden');
  progressTitle.textContent = "Processing Documents...";
  
  try {
    const finalFiles = await processFiles();
    
    // Populate Preview Modal
    document.getElementById('previewStudentName').textContent = name;
    
    const genList = document.getElementById('previewGeneratedList');
    genList.innerHTML = generatedFilesForPreview.map(f => {
      let icon = f.type === 'merge' ? 'layers' : 'check-circle';
      let cls = f.type === 'merge' ? 'merge-item' : 'ready-item';
      return `<li class="${cls}"><i data-lucide="${icon}"></i> ${f.name}</li>`;
    }).join('');

    const missList = document.getElementById('previewMissingList');
    missList.innerHTML = missingFilesForPreview.length > 0 
      ? missingFilesForPreview.map(m => `<li class="empty-item"><i data-lucide="circle"></i> ${m}</li>`).join('')
      : `<li class="ready-item"><i data-lucide="check"></i> All documents uploaded</li>`;
    
    createIcons({ icons });
    progressOverlay.classList.add('hidden');
    
    if (autoProceed) {
      confirmGenerateBtn.dataset.files = "ready";
      modal.classList.remove('hidden');
    } else {
      modal.classList.remove('hidden');
    }

    // Attach processed files to the window object temporarily for the final generation
    window.__finalFiles = finalFiles;

  } catch (error) {
    progressOverlay.classList.add('hidden');
    alert("Error processing documents: " + error.message);
    console.error(error);
  }
}

async function generateZip() {
  const name = studentInput.value.trim().toUpperCase() || 'STUDENT';
  modal.classList.add('hidden');
  
  progressOverlay.classList.remove('hidden');
  progressTitle.textContent = "Generating ZIP Archive...";
  progressText.textContent = "Compressing all files securely.";

  try {
    await generateAndDownloadZip(name, window.__finalFiles);
  } catch (error) {
    alert("Error generating ZIP: " + error.message);
    console.error(error);
  } finally {
    progressOverlay.classList.add('hidden');
  }
}

// Start
init();
