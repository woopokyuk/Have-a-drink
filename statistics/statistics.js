/**
 * Statistics Logic
 */

let settings = null;

// DOM elements
const dateRangeSelect = document.getElementById('date-range');
const consecutiveDaysEl = document.getElementById('consecutive-days');
const completionRateEl = document.getElementById('completion-rate');
const totalRecordsEl = document.getElementById('total-records');
const ctx = document.getElementById('progress-chart').getContext('2d');

// Storage helper functions
function getRecords() {
  return chrome.storage.local.get('drinkwater_records')
    .then(result => result.drinkwater_records || []);
}

function getRecordsByDateRange(startDate, endDate) {
  return getRecords().then(records => {
    return records.filter(r => {
      const recordDate = new Date(r.date);
      return recordDate >= new Date(startDate) && recordDate <= new Date(endDate);
    });
  });
}

function getRecordsByDate(date) {
  return getRecords().then(records => {
    return records.filter(r => r.date === date);
  });
}

function getSettings() {
  return chrome.storage.local.get('drinkwater_settings')
    .then(result => result.drinkwater_settings || {
      dailyGoal: 8,
      reminderFrom: '09:00',
      reminderTo: '21:00',
      lunchBreak: ['12:00', '14:00'],
      reminderInterval: 1
    });
}

function getConsecutiveCompliantDays() {
  return getRecords().then(records => {
    return getSettings().then(settings => {
      const recordsByDate = {};
      records.forEach(r => {
        if (!recordsByDate[r.date]) recordsByDate[r.date] = 0;
        recordsByDate[r.date]++;
      });

      const dates = Object.keys(recordsByDate).sort().reverse();
      let consecutiveDays = 0;
      let currentDate = new Date();
      currentDate.setDate(currentDate.getDate() - 1);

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

function getOverallCompletionRate() {
  return getRecords().then(records => {
    return getSettings().then(settings => {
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

function addRecord() {
  return getRecords().then(records => {
    const now = new Date();
    const record = {
      timestamp: now.toISOString(),
      date: now.toISOString().split('T')[0]
    };
    records.push(record);
    return chrome.storage.local.set({ drinkwater_records: records }).then(() => record);
  });
}

// Custom chart rendering function
function drawChart(labels, data, goal) {
  const canvas = document.getElementById('progress-chart');
  const ctx = canvas.getContext('2d');

  // Set canvas size
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.scale(dpr, dpr);

  const width = rect.width;
  const height = rect.height;
  const padding = 40;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  // Clear canvas
  ctx.clearRect(0, 0, width, height);

  // Find max value for y-axis
  const maxVal = Math.max(goal, ...data, 0);
  const yStep = Math.ceil(maxVal / 4) || 1;

  // Draw y-axis labels
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.font = '10px sans-serif';
  for (let i = 0; i <= 4; i++) {
    const val = i * yStep;
    const y = padding + chartHeight - (val / (4 * yStep)) * chartHeight;
    ctx.fillText(val.toString(), 10, y + 3);

    // Draw grid line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  // Draw bars
  const barWidth = (chartWidth / labels.length) * 0.6;
  const barGap = (chartWidth / labels.length) * 0.4;

  labels.forEach((label, i) => {
    const x = padding + (chartWidth / labels.length) * i + barGap / 2;
    const val = data[i];

    // Draw goal line
    const goalY = padding + chartHeight - (goal / (4 * yStep)) * chartHeight;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    if (i === 0) {
      ctx.moveTo(padding, goalY);
      ctx.lineTo(width - padding, goalY);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw actual bar
    if (val > 0) {
      const barHeight = (val / (4 * yStep)) * chartHeight;
      const y = padding + chartHeight - barHeight;

      // Create gradient
      const gradient = ctx.createLinearGradient(0, y, 0, y + barHeight);
      gradient.addColorStop(0, 'rgba(79, 172, 254, 0.9)');
      gradient.addColorStop(1, 'rgba(0, 242, 254, 0.7)');

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 4);
      ctx.fill();

      // Draw value on hover
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(val.toString(), x + barWidth / 2, y - 5);
    }

    // Draw x-axis label
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + barWidth / 2, height - 10);
  });
}

/**
 * Initialize event listeners
 */
function initEventListeners() {
  dateRangeSelect.addEventListener('change', () => {
    updateStats();
    renderChart();
  });

  document.querySelector('.btn-back').addEventListener('click', (e) => {
    e.preventDefault();
    window.close();
  });
}

/**
 * Load data
 */
function loadData() {
  return getSettings().then(s => {
    settings = s;
  });
}

/**
 * Update statistics cards
 */
function updateStats() {
  const days = parseInt(dateRangeSelect.value);
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  // Get consecutive days
  getConsecutiveCompliantDays().then(count => {
    consecutiveDaysEl.textContent = count;
  });

  // Get overall completion rate
  getOverallCompletionRate().then(rate => {
    completionRateEl.textContent = `${rate}%`;
  });

  // Get total records
  getRecordsByDateRange(
    startDate.toISOString().split('T')[0],
    endDate.toISOString().split('T')[0]
  ).then(records => {
    totalRecordsEl.textContent = records.length;
  });
}

/**
 * Render chart
 */
function renderChart() {
  const days = parseInt(dateRangeSelect.value);
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days + 1);

  // Get daily records for the range
  getRecordsByDateRange(
    startDate.toISOString().split('T')[0],
    endDate.toISOString().split('T')[0]
  ).then(records => {
    // Group by date
    const dailyRecords = {};
    records.forEach(r => {
      if (!dailyRecords[r.date]) dailyRecords[r.date] = 0;
      dailyRecords[r.date]++;
    });

    // Prepare data for chart
    const labels = [];
    const data = [];
    const goal = settings ? settings.dailyGoal : 8;

    for (let i = 0; i < days; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().split('T')[0];
      const dayNum = d.getDate();

      labels.push(`${dayNum}日`);
      data.push(dailyRecords[dateStr] || 0);
    }

    drawChart(labels, data, goal);
  });
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  initEventListeners();
  loadData().then(() => {
    updateStats();
    renderChart();
  });
});

/**
 * Listen for storage changes
 */
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    if (changes.drinkwater_settings) {
      settings = changes.drinkwater_settings.newValue || {};
    }
    loadThrottledUpdate();
  }
});

// Debounce updates to avoid excessive re-renders
let updateTimeout = null;
function loadThrottledUpdate() {
  if (updateTimeout) {
    clearTimeout(updateTimeout);
  }
  updateTimeout = setTimeout(() => {
    updateStats();
    renderChart();
  }, 300);
}