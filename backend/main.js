const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs-extra');
const XLSX = require('xlsx');
const csv = require('csv-parser');
const _ = require('lodash');
const isDev = process.env.NODE_ENV === 'development' || (process.env.NODE_ENV === undefined && !app.isPackaged);

// 日志配置
const winston = require('winston');
require('winston-daily-rotate-file');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.DailyRotateFile({
      filename: path.join(app.getPath('userData'), 'logs/application-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles: '30d'
    })
  ]
});

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: "离线文件数据处理应用"
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3375');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/renderer/index.html'));
  }
}

app.whenReady().then(createWindow);

// Fuzzy matching helper (Levenshtein)
function getEditDistance(a, b) {
  if (!a || !b) return Math.max((a || "").length, (b || "").length);
  const matrix = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) matrix[i][j] = matrix[i - 1][j - 1];
      else matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1));
    }
  }
  return matrix[b.length][a.length];
}

function findFuzzyMatch(val, keyedData, threshold = 2) {
  const sVal = String(val).toLowerCase();
  for (const key in keyedData) {
    if (getEditDistance(sVal, key.toLowerCase()) <= threshold) {
      return keyedData[key];
    }
  }
  return null;
}

// IPC Handlers
ipcMain.handle('open-path', async (event, p) => {
  shell.showItemInFolder(p);
  return { success: true };
});

ipcMain.handle('read-columns', async (event, filePath) => {
  try {
    logger.info(`Reading columns from: ${filePath}`);
    
    if (!(await fs.pathExists(filePath))) {
      return { success: false, error: '文件不存在或路径错误。' };
    }
    
    // Check read access
    try {
      await fs.access(filePath, fs.constants.R_OK);
    } catch (err) {
      logger.error('Access error:', err);
      return { success: false, error: '权限不足：无法读取文件。' };
    }

    const ext = path.extname(filePath).toLowerCase();
    
    if (ext === '.csv' || ext === '.tsv') {
      return new Promise((resolve, reject) => {
        const results = [];
        fs.createReadStream(filePath)
          .pipe(csv({ separator: ext === '.tsv' ? '\t' : ',' }))
          .on('headers', (headers) => {
            resolve({ columns: headers, success: true });
          })
          .on('error', reject);
      });
    } else if (ext === '.xlsx' || ext === '.xls') {
      const workbook = XLSX.readFile(filePath);
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
      return { columns: data[0], success: true };
    }
  } catch (error) {
    logger.error('Error reading columns:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('process-data', async (event, { fileA, fileB, mainKey, targetCols, fuzzyEnabled = false }) => {
  const transactionId = Date.now();
  const userDataPath = app.getPath('userData');
  const backupDir = path.join(userDataPath, 'backups', new Date().toISOString().split('T')[0]);
  const progressPath = path.join(userDataPath, 'processing_progress.json');
  
  try {
    await fs.ensureDir(backupDir);
    logger.info(`Starting process ${transactionId}. Backup to: ${backupDir}`);

    // Create backups
    await fs.copy(fileA, path.join(backupDir, `A_${path.basename(fileA)}` ));
    await fs.copy(fileB, path.join(backupDir, `B_${path.basename(fileB)}` ));

    // Load data
    const workbookA = XLSX.readFile(fileA);
    const dataA = XLSX.utils.sheet_to_json(workbookA.Sheets[workbookA.SheetNames[0]]);
    
    const workbookB = XLSX.readFile(fileB);
    const sheetB = workbookB.Sheets[workbookB.SheetNames[0]];
    const dataB = XLSX.utils.sheet_to_json(sheetB);

    // Matching logic
    const keyedA = _.keyBy(dataA, mainKey);
    
    let successCount = 0;
    let processedRows = 0;

    // Check for breakpoint resume
    let startIndex = 0;
    if (await fs.pathExists(progressPath)) {
      try {
        const stats = await fs.stat(progressPath);
        const ageInMs = Date.now() - stats.mtimeMs;
        const ONE_DAY_MS = 24 * 60 * 60 * 1000;
        
        if (ageInMs < ONE_DAY_MS) {
          const progress = await fs.readJson(progressPath);
          if (progress.fileB === fileB && progress.mainKey === mainKey) {
            startIndex = progress.currentIndex;
            logger.info(`[TRANSACTION ${transactionId}] Resuming from index ${startIndex}`);
          }
        } else {
          logger.info(`[TRANSACTION ${transactionId}] Breakpoint expired (> 24h). Discarding.`);
          await fs.remove(progressPath);
        }
      } catch (e) {
        logger.warn('Failed to read breakpoint:', e);
      }
    }

    logger.info(`[TRANSACTION ${transactionId}] Data matching started (Total: ${dataB.length})`);
    
    let lastProgressUpdate = Date.now();
    const startTime = Date.now();
    const TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

    const resultData = [];
    
    // Process in chunks to prevent blocking the IPC event loop
    const CHUNK_SIZE = 500;
    for (let i = 0; i < dataB.length; i += CHUNK_SIZE) {
      // Yield to event loop
      await new Promise(resolve => setTimeout(resolve, 0));

      // Timeout check (Issue 11)
      if (Date.now() - startTime > TIMEOUT_MS) {
        logger.error(`[TRANSACTION ${transactionId}] Processing timeout exceeded (30 mins)`);
        throw new Error('处理超时（超过 30 分钟）。');
      }

      const chunk = dataB.slice(i, i + CHUNK_SIZE);
      for (let j = 0; j < chunk.length; j++) {
        const index = i + j;
        let rowB = chunk[j];

        if (index < startIndex) {
          resultData.push(rowB);
          continue;
        }

        const bVal = rowB[mainKey];
        let match = keyedA[bVal];
        
        if (!match && bVal !== undefined) {
           match = keyedA[String(bVal)] || keyedA[Number(bVal)];
        }

        // Fuzzy matching fallback
        if (!match && fuzzyEnabled && bVal !== undefined) {
          match = findFuzzyMatch(bVal, keyedA);
        }

        if (match) {
          successCount++;
          targetCols.forEach(col => {
            const val = match[col];
            rowB[col] = (val !== undefined) ? val : null;
          });
        } else {
          targetCols.forEach(col => {
            rowB[col] = null;
          });
        }

        resultData.push(rowB);

        // Periodically save progress for breakpoint resume
        processedRows++;
        if (processedRows % 100 === 0) {
          // Avoid awaiting file writes inside the tight loop if possible, but keep for now
          fs.writeJson(progressPath, { fileB, mainKey, currentIndex: index });
        }
      }

      // Emit progress updates every chunk or time interval (Issue 10: 2 seconds)
      if (Date.now() - lastProgressUpdate > 2000 || i + CHUNK_SIZE >= dataB.length) {
        lastProgressUpdate = Date.now();
        const percent = Math.floor((processedRows / dataB.length) * 100);
        event.sender.send('update-progress', { percent, currentIndex: Math.min(processedRows, dataB.length), total: dataB.length });
        logger.info(`[TRANSACTION ${transactionId}] Progress updated: ${percent}%`);
      }
    }
    
    // Clear progress on completion
    await fs.remove(progressPath);
    
    logger.info(`[TRANSACTION ${transactionId}] Completed successfully`);

    const successRate = (successCount / dataB.length) * 100;
    
    // Initial result for preview (don't save to outputPath yet, return to frontend for export choice)
    return { 
      success: true, 
      originalFileB: fileB,
      resultData, 
      successRate: successRate.toFixed(2),
      preview: resultData.slice(0, 50),
      targetCols
    };
  } catch (error) {
    logger.error(`Transaction ${transactionId} failed:`, error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('export-data', async (event, { data, originalPath, format, delimiter }) => {
  try {
    const now = new Date();
    const timestamp = now.getFullYear() + 
      String(now.getMonth() + 1).padStart(2, '0') + 
      String(now.getDate()).padStart(2, '0') + '_' + 
      String(now.getHours()).padStart(2, '0') + 
      String(now.getMinutes()).padStart(2, '0') + 
      String(now.getSeconds()).padStart(2, '0');
    const baseName = path.basename(originalPath, path.extname(originalPath));
    const outputFileName = `[${baseName}]supplemented[${timestamp}].${format}`;
    const outputPath = path.join(path.dirname(originalPath), outputFileName);

    if (format === 'xlsx') {
      // Modify original workbook directly to preserve formulas/structures (Issue 7)
      try {
        const originalWorkbook = XLSX.readFile(originalPath);
        const sheetName = originalWorkbook.SheetNames[0];
        const updatedSheet = XLSX.utils.json_to_sheet(data);
        
        // Preserve as much of the original metadata/styles as standard xlsx lib allows
        originalWorkbook.Sheets[sheetName] = updatedSheet;
        XLSX.writeFile(originalWorkbook, outputPath);
      } catch (err) {
        logger.warn('Failed to preserve original layout completely, falling back to simple json_to_sheet', err);
        const newSheet = XLSX.utils.json_to_sheet(data);
        const newWorkbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(newWorkbook, newSheet, "Sheet1");
        XLSX.writeFile(newWorkbook, outputPath);
      }
    } else if (format === 'csv') {
      const newSheet = XLSX.utils.json_to_sheet(data);
      const csvContent = XLSX.utils.sheet_to_csv(newSheet, { FS: delimiter });
      await fs.writeFile(outputPath, csvContent, 'utf8');
    }

    return { success: true, outputPath };
  } catch (error) {
    logger.error('Export failed:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('check-update', async () => {
  // Simple mock update check
  return { hasUpdate: false, version: '1.0.0' };
});

ipcMain.handle('log-frontend', (event, { level, message, data }) => {
  logger.log(level, `[Frontend] ${message}`, data);
});
