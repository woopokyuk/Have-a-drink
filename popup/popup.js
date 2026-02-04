/**
 * Popup Logic
 */

let settings = null;

// DOM elements
const mainPopup = document.getElementById('main-popup');
const currentCountEl = document.getElementById('current-count');
const dailyGoalEl = document.getElementById('daily-goal');
const waterLevelEl = document.getElementById('water-level');
const progressFillEl = document.getElementById('progress-fill');
const progressPercentEl = document.getElementById('progress-percent');
const currentDateEl = document.getElementById('current-date');
const drinkBtn = document.getElementById('btn-drink');
const snoozeBtn = document.getElementById('btn-snooze');
const reminderBadge = document.getElementById('reminder-badge');
const dismissReminderBtn = document.getElementById('dismiss-reminder');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  checkOnboarding();
  initEventListeners();
  updateDateDisplay();
  loadData();
  checkReminder();
});

/**
 * Check if onboarding is completed
 */
function checkOnboarding() {
  chrome.storage.local.get('drinkwater_onboarding_completed').then(result => {
    if (!result.drinkwater_onboarding_completed) {
      // Open onboarding
      chrome.tabs.create({ url: chrome.runtime.getURL('onboarding/index.html') });
      // Close the popup
      window.close();
    }
  });
}

/**
 * Initialize event listeners
 */
function initEventListeners() {
  drinkBtn.addEventListener('click', recordDrink);
  snoozeBtn.addEventListener('click', snoozeReminder);
  dismissReminderBtn.addEventListener('click', dismissReminder);

  // Navigation
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const page = e.currentTarget.dataset.page;
      openPage(page);
    });
  });
}

/**
 * Update date display
 */
function updateDateDisplay() {
  const now = new Date();
  const options = { weekday: 'long', month: 'long', day: 'numeric' };
  currentDateEl.textContent = now.toLocaleDateString('zh-CN', options);
}

/**
 * Load data update display
 */
function loadData() {
  Promise.all([
    chrome.storage.local.get('drinkwater_records'),
    chrome.storage.local.get('drinkwater_settings')
  ]).then(([records, settingsData]) => {
    settings = settingsData.drinkwater_settings || {
      dailyGoal: 8,
      reminderFrom: '09:00',
      reminderTo: '21:00',
      lunchBreak: ['12:00', '14:00'],
      reminderInterval: 1
    };

    updateDisplay(records.drinkwater_records || []);
  });
}

/**
 * Update display with current data
 */
function updateDisplay(records) {
  const today = new Date().toISOString().split('T')[0];
  const todayRecords = records.filter(r => r.date === today);
  const count = todayRecords.length;
  const goal = settings.dailyGoal;
  const percentage = Math.min(100, Math.round((count / goal) * 100));

  // Update count display
  currentCountEl.textContent = count;
  dailyGoalEl.textContent = goal;

  // Update water level
  waterLevelEl.style.height = `${percentage}%`;

  // Update progress bar
  progressFillEl.style.width = `${percentage}%`;
  progressPercentEl.textContent = percentage;

  // Add celebration effect if goal is met
  if (count >= goal && count > 0) {
    mainPopup.classList.add('goal-met');
    drinkBtn.innerHTML = '<span class="icon">✨</span> 继续加油';
  } else {
    mainPopup.classList.remove('goal-met');
    drinkBtn.innerHTML = '<span class="icon">💧</span> 我喝了';
  }
}

/**
 * Record a drink
 */
function recordDrink() {
  // Add a record
  chrome.storage.local.get('drinkwater_records').then(result => {
    const records = result.drinkwater_records || [];
    const now = new Date();
    const record = {
      timestamp: now.toISOString(),
      date: now.toISOString().split('T')[0]
    };
    records.push(record);
    return chrome.storage.local.set({ drinkwater_records: records }).then(() => {
      loadData();
      showNotification('已记录', '继续保持！');
    });
  });
}

/**
 * Snooze reminder
 */
function snoozeReminder() {
  chrome.storage.local.set({ showReminder: false });
  showNotification('稍后提醒', '30分钟后再次提醒');
}

/**
 * Check for pending reminder
 */
function checkReminder() {
  chrome.storage.local.get('showReminder').then(result => {
    if (result.showReminder) {
      showReminderBadge();
    }
  });
}

/**
 * Show reminder badge
 */
function showReminderBadge() {
  reminderBadge.classList.remove('hidden');
}

/**
 * Dismiss reminder
 */
function dismissReminder() {
  reminderBadge.classList.add('hidden');
  chrome.storage.local.set({ showReminder: false });
}

/**
 * Show notification
 */
function showNotification(title, message) {
  // Chrome doesn't support notifications from popup
  // But we can flash the button
  drinkBtn.classList.add('flash');
  setTimeout(() => {
    drinkBtn.classList.remove('flash');
  }, 500);
}

/**
 * Open a page
 */
function openPage(page) {
  chrome.tabs.create({ url: chrome.runtime.getURL(`${page}/index.html`) });
}

/**
 * Listen for storage changes to update display in real-time
 */
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    if (changes.drinkwater_records) {
      const records = changes.drinkwater_records.newValue || [];
      updateDisplay(records);
    }
  }
});