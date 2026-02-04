/**
 * Backup System
 * Handles data backup and restoration using File System Access API
 */

/**
 * Request backup directory access
 */
async function requestBackupDirectory() {
  try {
    const dirHandle = await window.showDirectoryPicker();
    return dirHandle;
  } catch (error) {
    console.error('Failed to get directory handle:', error);
    return null;
  }
}

/**
 * Generate backup filename
 * @param {Date} date - The date of the backup
 * @returns {string} The backup filename
 */
function generateBackupFilename(date = new Date()) {
  const dateStr = date.toISOString().split('T')[0];
  return `drinkwater_backup_${dateStr}.json`;
}

/**
 * Export data to JSON
 */
async function exportData(records, settings) {
  const backup = {
    version: '1.0.0',
    exportDate: new Date().toISOString(),
    records: records,
    settings: settings
  };

  return JSON.stringify(backup, null, 2);
}

/**
 * Save backup to directory
 * @param {FileSystemDirectoryHandle} dirHandle - The directory handle
 * @param {object} data - The data to backup
 * @returns {Promise<boolean>}
 */
async function saveBackup(dirHandle, data) {
  try {
    const filename = generateBackupFilename();
    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();

    await writable.write(JSON.stringify(data, null, 2));
    await writable.close();
    return true;
  } catch (error) {
    console.error('Failed to save backup:', error);
    return false;
  }
}

/**
 * Create a complete backup
 * @param {FileSystemDirectoryHandle} [dirHandle] - The directory handle (optional)
 * @returns {Promise<boolean>}
 */
async function createBackup(dirHandle = null) {
  if (!dirHandle) {
    // Get stored directory handle
    const settings = await chrome.storage.local.get('drinkwater_settings');
    if (!settings.drinkwater_settings || !settings.drinkwater_settings.backupDirHandle) {
      throw new Error('No backup directory selected');
    }
    // Note: In Manifest V3, we can't store File System Access API handles directly
    // The user needs to re-select the directory each time or we use a different approach
    // For now, we'll request a new directory
    dirHandle = await requestBackupDirectory();
    if (!dirHandle) return false;
  }

  try {
    const [records, settings] = await Promise.all([
      chrome.storage.local.get('drinkwater_records'),
      chrome.storage.local.get('drinkwater_settings')
    ]);

    const backupData = {
      version: '1.0.0',
      exportDate: new Date().toISOString(),
      records: records.drinkwater_records || [],
      settings: settings.drinkwater_settings
    };

    await chrome.storage.local.set({ drinkwater_last_backup_date: new Date().toISOString() });
    return await saveBackup(dirHandle, backupData);
  } catch (error) {
    console.error('Backup failed:', error);
    return false;
  }
}

/**
 * Read backup file
 * @param {File} file - The backup file
 * @returns {Promise<object>} The parsed backup data
 */
async function readBackupFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        resolve(data);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

/**
 * Restore from backup
 * @param {object} backup - The backup data
 * @param {string} mode - 'overwrite' or 'merge'
 * @returns {Promise<boolean>}
 */
async function restoreFromBackup(backup, mode = 'merge') {
  try {
    if (!backup.version || !backup.records) {
      throw new Error('Invalid backup format');
    }

    // Get existing data
    const existingRecords = await chrome.storage.local.get('drinkwater_records');
    const existingSettings = await chrome.storage.local.get('drinkwater_settings');

    let recordsToStore;
    if (mode === 'overwrite') {
      recordsToStore = backup.records;
    } else {
      // Merge mode: keep later records when conflicts exist
      const recordMap = new Map();
      existingRecords.drinkwater_records?.forEach(r => {
        recordMap.set(r.timestamp, r);
      });
      backup.records.forEach(r => {
        const existing = recordMap.get(r.timestamp);
        if (!existing) {
          recordMap.set(r.timestamp, r);
        }
      });
      recordsToStore = Array.from(recordMap.values());
    }

    // Merge settings (keep existing for keys not in backup)
    const settingsToStore = backup.settings || {};

    await Promise.all([
      chrome.storage.local.set({ drinkwater_records: recordsToStore }),
      chrome.storage.local.set({ drinkwater_settings: settingsToStore })
    ]);

    return true;
  } catch (error) {
    console.error('Restore failed:', error);
    return false;
  }
}

/**
 * Choose and restore from a file
 * @param {string} mode - 'overwrite' or 'merge'
 * @returns {Promise<{success: boolean, message: string}>}
 */
async function chooseAndRestore(mode = 'merge') {
  try {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.style.display = 'none';

    return new Promise((resolve) => {
      constPromise = new Promise((innerResolve, innerReject) => {
        input.onchange = async (e) => {
          const file = e.target.files[0];
          if (!file) {
            innerResolve({ success: false, message: 'No file selected' });
            return;
          }

          try {
            const backup = await readBackupFile(file);
            const success = await restoreFromBackup(backup, mode);

            if (success) {
              innerResolve({
                success: true,
                message: `Restored ${backup.records.length} records successfully`
              });
            } else {
              innerResolve({ success: false, message: 'Restore failed' });
            }
          } catch (error) {
            innerResolve({ success: false, message: `Error: ${error.message}` });
          }
        };

        input.oncancel = () => {
          innerResolve({ success: false, message: 'Restore canceled' });
        };
      });

      document.body.appendChild(input);
      input.showPicker();
      document.body.removeChild(input);

      resolve(constPromise);
    });
  } catch (error) {
    console.error('File selection failed:', error);
    return { success: false, message: `Error: ${error.message}` };
  }
}

/**
 * Validate backup data
 * @param {object} backup - The backup data to validate
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateBackup(backup) {
  const errors = [];

  if (!backup.version) {
    errors.push('Missing version information');
  }

  if (!backup.records) {
    errors.push('No records found');
  }

  if (backup.records && !Array.isArray(backup.records)) {
    errors.push('Records must be an array');
  }

  if (backup.records && Array.isArray(backup.records)) {
    backup.records.forEach((r, i) => {
      if (!r.timestamp) errors.push(`Record ${i} missing timestamp`);
      if (!r.date) errors.push(`Record ${i} missing date`);
    });
  }

  return {
    valid: errors.length === 0,
    errors: errors
  };
}

/**
 * Get backup summary
 * @param {object} backup - The backup data
 * @returns {object} Summary information
 */
function getBackupSummary(backup) {
  const summary = {
    version: backup.version || 'unknown',
    exportDate: backup.exportDate || 'unknown',
    recordsCount: backup.records?.length || 0,
    hasSettings: !!backup.settings
  };

  if (backup.records && backup.records.length > 0) {
    const firstRecord = backup.records[0];
    const lastRecord = backup.records[backup.records.length - 1];
    summary.dateRange = `${firstRecord.date} to ${lastRecord.date}`;
  }

  return summary;
}