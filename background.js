/**
 * Background Service Worker
 * Handles alarms, reminders, and backup monitoring
 */

importScripts('storage/storage.js');

const ALARM_NAMES = {
  REMINDER_CHECK: 'reminder-check',
  BACKUP_CHECK: 'backup-check'
};

/**
 * Check if current time is within reminder hours
 */
function isWithinReminderHours() {
  return getSettings().then(settings => {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentMinutes = currentHour * 60 + currentMinute;

    // Parse reminder times
    const [fromHour, fromMinute] = settings.reminderFrom.split(':').map(Number);
    const [toHour, toMinute] = settings.reminderTo.split(':').map(Number);
    const fromMinutes = fromHour * 60 + fromMinute;
    const toMinutes = toHour * 60 + toMinute;

    // Check if within reminder hours
    if (currentMinutes < fromMinutes || currentMinutes > toMinutes) {
      return false;
    }

    // Check if during lunch break
    if (settings.lunchBreak && settings.lunchBreak.length === 2) {
      const [lunchStartHour, lunchStartMinute] = settings.lunchBreak[0].split(':').map(Number);
      const [lunchEndHour, lunchEndMinute] = settings.lunchBreak[1].split(':').map(Number);
      const lunchStartMinutes = lunchStartHour * 60 + lunchStartMinute;
      const lunchEndMinutes = lunchEndHour * 60 + lunchEndMinute;

      if (currentMinutes >= lunchStartMinutes && currentMinutes <= lunchEndMinutes) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Check and trigger reminder
 */
function checkReminder() {
  isWithinReminderHours().then(withinHours => {
    if (!withinHours) {
      return;
    }

    getTodayCount().then(count => {
      getSettings().then(settings => {
        if (count < settings.dailyGoal) {
          triggerReminder();
        }
      });
    });
  });
}

/**
 * Trigger reminder - show notification and animate icon
 */
function triggerReminder() {
  // Show notification
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'assets/icon-48.png',
    title: '喝水提醒',
    message: '该喝水了！点击此提醒打开喝水记录。',
    silent: false
  });

  // Trigger icon animation
  chrome.action.setIcon({
    path: {
      16: 'assets/icon-48.png',
      48: 'assets/icon-48.png',
      128: 'assets/icon-128.png'
    }
  });

  // After animation (in a real scenario, we'd swap to animated icons)
  setTimeout(() => {
    chrome.action.setIcon({
      path: {
        16: 'assets/icon-48.png',
        48: 'assets/icon-48.png',
        128: 'assets/icon-128.png'
      }
    });
  }, 5000);
}

/**
 * Check for backup (called at midnight or startup)
 */
function checkBackup() {
  const now = new Date();
  const lastBackupKey = 'drinkwater_last_backup_date';

  chrome.storage.local.get(lastBackupKey).then(result => {
    const lastBackupStr = result[lastBackupKey];
    let shouldBackup = false;

    if (!lastBackupStr) {
      // No backup yet, create one
      shouldBackup = true;
    } else {
      const lastBackup = new Date(lastBackupStr);
      const daysSinceBackup = Math.floor((now - lastBackup) / (1000 * 60 * 60 * 24));
      if (daysSinceBackup >= 1 || lastBackup.getDate() !== now.getDate()) {
        shouldBackup = true;
      }
    }

    if (shouldBackup && now.getHours() >= 0 && now.getHours() < 1) {
      // Only backup during the first hour of the day
      performBackup();
    }
  });
}

/**
 * Perform backup (requires user interaction with File System Access API)
 * Note: This is handled by the user in the settings page
 */
function performBackup() {
  // In background service worker, we can't access File System Access API
  // We store a flag that tells the user they should backup
  chrome.storage.local.set({ drinkwater_pending_backup: true });
}

/**
 * Setup alarms
 */
function setupAlarms() {
  // Clear existing alarms
  chrome.alarms.clearAll().then(() => {
    // Set up reminder check alarm - runs on the hour
    chrome.alarms.create(ALARM_NAMES.REMINDER_CHECK, {
      when: Date.now(),
      periodInMinutes: 60
    });

    // Set up backup check alarm - runs at midnight
    chrome.alarms.create(ALARM_NAMES.BACKUP_CHECK, {
      when: getNextMidnight(),
      periodInMinutes: 24 * 60
    });
  });
}

/**
 * Get next midnight timestamp
 */
function getNextMidnight() {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  midnight.setDate(midnight.getDate() + 1);
  return midnight.getTime();
}

/**
 * Process notification click
 */
chrome.notifications.onClicked.addListener((notificationId) => {
  // Open popup (this doesn't work directly, but we set badge)
  chrome.storage.local.set({ showReminder: true });

  // Since we can't directly open the popup from service worker,
  // the badge text will show in the popup
  chrome.action.setBadgeText({ text: '🚰' });
  chrome.action.setBadgeBackgroundColor({ color: '#4285f4' });

  setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
    chrome.storage.local.set({ showReminder: false });
  }, 30000);
});

/**
 * Handle alarm events
 */
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAMES.REMINDER_CHECK) {
    checkReminder();
  } else if (alarm.name === ALARM_NAMES.BACKUP_CHECK) {
    checkBackup();
  }
});

/**
 * Handle extension installation
 */
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    setupAlarms();
    // Check onboarding - handled by popup
  } else if (details.reason === 'update') {
    setupAlarms();
  }
});

/**
 * Handle extension startup (for persistent service worker)
 */
chrome.runtime.onStartup.addListener(() => {
  setupAlarms();
  checkBackup();
  checkReminder();
});

// Initialize on load
setupAlarms();