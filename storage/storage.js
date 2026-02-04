/**
 * Data Storage Layer
 * Wrapper for Chrome Storage API
 */

const STORAGE_KEYS = {
  RECORDS: 'drinkwater_records',
  SETTINGS: 'drinkwater_settings',
  ONBOARDING_COMPLETED: 'drinkwater_onboarding_completed',
  LAST_BACKUP_DATE: 'drinkwater_last_backup_date'
};

const DEFAULT_SETTINGS = {
  dailyGoal: 8,
  reminderFrom: "09:00",
  reminderTo: "21:00",
  lunchBreak: ["12:00", "14:00"],
  reminderInterval: 1,
  backupDirHandle: null
};

/**
 * Get all drinking records
 */
function getRecords() {
  return chrome.storage.local.get(STORAGE_KEYS.RECORDS)
    .then(result => result[STORAGE_KEYS.RECORDS] || []);
}

/**
 * Add a new drinking record
 */
function addRecord() {
  return getRecords().then(records => {
    const now = new Date();
    const record = {
      timestamp: now.toISOString(),
      date: now.toISOString().split('T')[0]
    };
    records.push(record);
    return chrome.storage.local.set({ [STORAGE_KEYS.RECORDS]: records }).then(() => record);
  });
}

/**
 * Get records by date
 */
function getRecordsByDate(date) {
  return getRecords().then(records => {
    return records.filter(r => r.date === date);
  });
}

/**
 * Get records for a date range
 */
function getRecordsByDateRange(startDate, endDate) {
  return getRecords().then(records => {
    return records.filter(r => {
      const recordDate = new Date(r.date);
      return recordDate >= new Date(startDate) && recordDate <= new Date(endDate);
    });
  });
}

/**
 * Get user settings
 */
function getSettings() {
  return chrome.storage.local.get(STORAGE_KEYS.SETTINGS)
    .then(result => result[STORAGE_KEYS.SETTINGS] || DEFAULT_SETTINGS);
}

/**
 * Set user settings
 */
function setSettings(settings) {
  return getSettings().then(existing => {
    const merged = { ...existing, ...settings };
    return chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: merged }).then(() => merged);
  });
}

/**
 * Get onboarding completion status
 */
function getOnboardingCompleted() {
  return chrome.storage.local.get(STORAGE_KEYS.ONBOARDING_COMPLETED)
    .then(result => result[STORAGE_KEYS.ONBOARDING_COMPLETED] || false);
}

/**
 * Set onboarding completion status
 */
function setOnboardingCompleted(completed) {
  return chrome.storage.local.set({ [STORAGE_KEYS.ONBOARDING_COMPLETED]: completed });
}

/**
 * Get last backup date
 */
function getLastBackupDate() {
  return chrome.storage.local.get(STORAGE_KEYS.LAST_BACKUP_DATE)
    .then(result => result[STORAGE_KEYS.LAST_BACKUP_DATE]);
}

/**
 * Set last backup date
 */
function setLastBackupDate(date) {
  return chrome.storage.local.set({ [STORAGE_KEYS.LAST_BACKUP_DATE]: date });
}

/**
 * Get today's record count
 */
function getTodayCount() {
  const today = new Date().toISOString().split('T')[0];
  return getRecordsByDate(today).then(records => records.length);
}

/**
 * Get consecutive days that met the daily goal
 */
function getConsecutiveCompliantDays() {
  return getRecords().then(records => {
    return getSettings().then(settings => {
      // Group by date
      const recordsByDate = {};
      records.forEach(r => {
        if (!recordsByDate[r.date]) recordsByDate[r.date] = 0;
        recordsByDate[r.date]++;
      });

      // Sort dates descending
      const dates = Object.keys(recordsByDate).sort().reverse();
      let consecutiveDays = 0;
      let currentDate = new Date();
      currentDate.setDate(currentDate.getDate() - 1); // Start from yesterday

      for (const date of dates) {
        if (recordsByDate[date] >= settings.dailyGoal) {
          consecutiveDays++;
          currentDate.setDate(currentDate.getDate() - 1);
        } else {
          break;
        }
      }

      return consecutiveDays;
    });
  });
}

/**
 * Get overall completion rate
 */
function getOverallCompletionRate() {
  return getRecords().then(records => {
    return getSettings().then(settings => {
      // Group by date
      const recordsByDate = {};
      records.forEach(r => {
        if (!recordsByDate[r.date]) recordsByDate[r.date] = 0;
        recordsByDate[r.date]++;
      });

      const dates = Object.keys(recordsByDate);
      if (dates.length === 0) return 0;

      const compliantDays = dates.filter(d => recordsByDate[d] >= settings.dailyGoal).length;
      return Math.round((compliantDays / dates.length) * 100);
    });
  });
}

/**
 * Clear all data (for testing/reset)
 */
function clearAllData() {
  return chrome.storage.local.clear();
}