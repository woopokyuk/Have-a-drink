/**
 * Settings Logic
 */

// DOM elements
const dailyGoalInput = document.getElementById('daily-goal');
const reminderFromInput = document.getElementById('reminder-from');
const reminderToInput = document.getElementById('reminder-to');
const reminderIntervalSelect = document.getElementById('reminder-interval');
const lunchBreakEnabled = document.getElementById('lunch-break-enabled');
const lunchBreakTimes = document.getElementById('lunch-break-times');
const lunchBreakStart = document.getElementById('lunch-break-start');
const lunchBreakEnd = document.getElementById('lunch-break-end');
const saveBtn = document.getElementById('btn-save');
const backupBtn = document.getElementById('btn-backup');
const restoreBtn = document.getElementById('btn-restore');
const clearBtn = document.getElementById('btn-clear');
const backupStatus = document.getElementById('backup-status');
const restoreStatus = document.getElementById('restore-status');
const toast = document.getElementById('toast');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  initEventListeners();
  loadSettings();
});

/**
 * Initialize event listeners
 */
function initEventListeners() {
  saveBtn.addEventListener('click', saveSettings);

  backupBtn.addEventListener('click', handleBackup);
  restoreBtn.addEventListener('click', handleRestore);

  clearBtn.addEventListener('click', () => {
    if (confirm('确定要清空所有数据吗？此操作不可恢复！')) {
      chrome.storage.local.clear().then(() => {
        showToast('数据已清空');
        loadSettings();
      });
    }
  });

  lunchBreakEnabled.addEventListener('change', (e) => {
    lunchBreakTimes.classList.toggle('hidden', !e.target.checked);
  });

  document.querySelector('.btn-back').addEventListener('click', (e) => {
    e.preventDefault();
    window.close();
  });
}

/**
 * Load settings
 */
function loadSettings() {
  chrome.storage.local.get('drinkwater_settings').then(result => {
    const settings = result.drinkwater_settings || {};

    dailyGoalInput.value = settings.dailyGoal || 8;
    reminderFromInput.value = settings.reminderFrom || '09:00';
    reminderToInput.value = settings.reminderTo || '21:00';
    reminderIntervalSelect.value = settings.reminderInterval || 1;

    if (settings.lunchBreak && settings.lunchBreak.length === 2) {
      lunchBreakEnabled.checked = true;
      lunchBreakTimes.classList.remove('hidden');
      lunchBreakStart.value = settings.lunchBreak[0];
      lunchBreakEnd.value = settings.lunchBreak[1];
    } else {
      lunchBreakEnabled.checked = false;
      lunchBreakTimes.classList.add('hidden');
    }
  });
}

/**
 * Save settings
 */
function saveSettings() {
  const settings = {
    dailyGoal: parseInt(dailyGoalInput.value) || 8,
    reminderFrom: reminderFromInput.value,
    reminderTo: reminderToInput.value,
    reminderInterval: parseInt(reminderIntervalSelect.value) || 1,
    lunchBreak: lunchBreakEnabled.checked
      ? [lunchBreakStart.value, lunchBreakEnd.value]
      : []
  };

  chrome.storage.local.set({ drinkwater_settings: settings }).then(() => {
    showToast('设置已保存');
  });
}

/**
 * Handle backup
 */
async function handleBackup() {
  try {
    const [records, settings] = await Promise.all([
      chrome.storage.local.get('drinkwater_records'),
      chrome.storage.local.get('drinkwater_settings')
    ]);

    const backupData = {
      version: '1.0.0',
      exportDate: new Date().toISOString(),
      records: records.drinkwater_records || [],
      settings: settings.drinkwater_settings || {}
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const dateStr = new Date().toISOString().split('T')[0];
    a.download = `drinkwater_backup_${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showBackupStatus('备份已下载', 'success');
  } catch (error) {
    showBackupStatus(`备份失败: ${error.message}`, 'error');
  }
}

/**
 * Handle restore
 */
async function handleRestore() {
  try {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.style.display = 'none';

    await new Promise((resolve) => {
      input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) {
          resolve();
          return;
        }

        try {
          const text = await file.text();
          const backup = JSON.parse(text);

          // Validate backup
          if (!backup.version || !backup.records) {
            throw new Error('无效的备份文件');
          }

          // Restore data
          await chrome.storage.local.set({
            drinkwater_records: backup.records,
            drinkwater_settings: backup.settings || {}
          });

          showRestoreStatus(`成功恢复 ${backup.records.length} 条记录`, 'success');
          loadSettings();
        } catch (error) {
          showRestoreStatus(`恢复失败: ${error.message}`, 'error');
        }

        resolve();
      };

      input.oncancel = resolve;

      document.body.appendChild(input);
      input.showPicker();
      document.body.removeChild(input);
    });
  } catch (error) {
    showRestoreStatus(`恢复失败: ${error.message}`, 'error');
  }
}

/**
 * Show backup status
 */
function showBackupStatus(message, type) {
  backupStatus.textContent = message;
  backupStatus.className = `backup-status ${type}`;
  backupStatus.classList.remove('hidden');
}

/**
 * Show restore status
 */
function showRestoreStatus(message, type) {
  restoreStatus.textContent = message;
  restoreStatus.className = `restore-status ${type}`;
  restoreStatus.classList.remove('hidden');
}

/**
 * Show toast
 */
function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('hidden');

  setTimeout(() => {
    toast.classList.add('hidden');
  }, 2000);
}