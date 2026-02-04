/**
 * Calendar Logic
 */

let currentDate = new Date();
let currentMonth = currentDate.getMonth();
let currentYear = currentDate.getFullYear();
let records = {};
let settings = null;
let dailyGoal = 8;

// DOM elements
const monthTitle = document.getElementById('month-title');
const calendarDays = document.getElementById('calendar-days');
const prevMonthBtn = document.getElementById('prev-month');
const nextMonthBtn = document.getElementById('next-month');
const dayDetail = document.getElementById('day-detail');
const detailDate = document.getElementById('detail-date');
const detailCount = document.getElementById('detail-count');
const detailStatus = document.getElementById('detail-status');
const detailRecords = document.getElementById('detail-records');
const closeDetailBtn = document.getElementById('close-detail');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  initEventListeners();
  loadData();
  renderCalendar();
});

/**
 * Initialize event listeners
 */
function initEventListeners() {
  prevMonthBtn.addEventListener('click', () => {
    currentMonth--;
    if (currentMonth < 0) {
      currentMonth = 11;
      currentYear--;
    }
    renderCalendar();
  });

  nextMonthBtn.addEventListener('click', () => {
    currentMonth++;
    if (currentMonth > 11) {
      currentMonth = 0;
      currentYear++;
    }
    renderCalendar();
  });

  closeDetailBtn.addEventListener('click', closeDetail);

  // Close on overlay click
  document.addEventListener('click', (e) => {
    if (e.target === document.querySelector('.overlay')) {
      closeDetail();
    }
  });
}

/**
 * Load data
 */
function loadData() {
  chrome.storage.local.get('drinkwater_records').then(result => {
    const allRecords = result.drinkwater_records || [];

    // Group records by date
    records = {};
    allRecords.forEach(record => {
      const date = record.date;
      if (!records[date]) {
        records[date] = [];
      }
      records[date].push(record);
    });
  });

  chrome.storage.local.get('drinkwater_settings').then(result => {
    settings = result.drinkwater_settings || {};
    dailyGoal = settings.dailyGoal || 8;
  });
}

/**
 * Render the calendar
 */
function renderCalendar() {
  // Update title
  const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月',
                      '7月', '8月', '9月', '10月', '11月', '12月'];
  monthTitle.textContent = `${currentYear}年 ${monthNames[currentMonth]}`;

  // Clear existing days
  calendarDays.innerHTML = '';

  // Get first day of month
  const firstDay = new Date(currentYear, currentMonth, 1);
  const lastDay = new Date(currentYear, currentMonth + 1, 0);

  // Get the day of the week for the first day
  const startingDay = firstDay.getDay();

  // Get today
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  // Add empty cells for the starting days
  for (let i = 0; i < startingDay; i++) {
    const emptyDay = document.createElement('div');
    emptyDay.className = 'day empty';
    calendarDays.appendChild(emptyDay);
  }

  // Add days
  for (let day = 1; day <= lastDay.getDate(); day++) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayDate = new Date(currentYear, currentMonth, day);
    const dateObj = dayDate.toISOString().split('T')[0];

    const dayEl = document.createElement('div');
    dayEl.className = 'day';
    dayEl.textContent = day;

    // Check if today
    if (dateStr === todayStr) {
      dayEl.classList.add('today');
    }

    // Check if has records
    const dayRecords = records[dateObj];
    if (dayRecords && dayRecords.length > 0) {
      // Check if goal is met
      if (dayRecords.length >= dailyGoal) {
        dayEl.classList.add('completed');
      } else {
        dayEl.classList.add('partial');
      }
    } else if (dayDate < today) {
      // Past day with no records
      dayEl.classList.add('missing');
    }

    // Add click event
    dayEl.addEventListener('click', () => {
      showDayDetail(dateObj, dayRecords);
    });

    calendarDays.appendChild(dayEl);
  }
}

/**
 * Show day detail
 */
function showDayDetail(date, dayRecords) {
  const dateObj = new Date(date);
  const monthNames = ['1月', '2月', '3月', '4月', '5月', '6月',
                      '7月', '8月', '9月', '10月', '11月', '12月'];

  detailDate.textContent = `${monthNames[dateObj.getMonth()]}${dateObj.getDate()}日`;

  if (!dayRecords || dayRecords.length === 0) {
    detailCount.textContent = '0 次';
    detailStatus.textContent = '没有记录';
    detailStatus.className = 'detail-status';
    detailRecords.innerHTML = '<p style="text-align:center;color:#999;padding:20px;">这一天没有喝水记录</p>';
  } else {
    const count = dayRecords.length;
    detailCount.textContent = `${count} 次`;

    if (count >= dailyGoal) {
      detailStatus.textContent = '🎉 达标！';
      detailStatus.className = 'detail-status success';
    } else {
      detailStatus.textContent = `还差 ${dailyGoal - count} 次`;
      detailStatus.className = 'detail-status fail';
    }

    // Show records
    detailRecords.innerHTML = '';
    dayRecords.forEach(record => {
      const recordTime = new Date(record.timestamp);
      const recordEl = document.createElement('div');
      recordEl.className = 'record-item';
      recordEl.innerHTML = `
        <span class="record-icon">💧</span>
        <span class="record-time">${formatTime(recordTime)}</span>
      `;
      detailRecords.appendChild(recordEl);
    });
  }

  // Show detail with overlay
  dayDetail.classList.remove('hidden');

  // Create overlay if not exists
  if (!document.querySelector('.overlay')) {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    document.body.appendChild(overlay);
  }
}

/**
 * Format time
 */
function formatTime(date) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

/**
 * Close detail
 */
function closeDetail() {
  dayDetail.classList.add('hidden');
  const overlay = document.querySelector('.overlay');
  if (overlay) {
    overlay.remove();
  }
}

/**
 * Listen for storage changes
 */
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    loadData();
    renderCalendar();
  }
});