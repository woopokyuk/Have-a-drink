/**
 * Onboarding Logic
 */

let currentStep = 1;
let onboardingData = {
  dailyGoal: 8,
  reminderFrom: '09:00',
  reminderTo: '21:00',
  reminderInterval: 1,
  lunchBreakEnabled: true,
  lunchBreak: ['12:00', '14:00']
};

// DOM elements
const steps = document.querySelectorAll('.step');
const goalBtns = document.querySelectorAll('.goal-btn');
const customGoalInput = document.getElementById('custom-goal-input');
const reminderFrom = document.getElementById('reminder-from');
const reminderTo = document.getElementById('reminder-to');
const reminderInterval = document.getElementById('reminder-interval');
const lunchBreakEnabled = document.getElementById('lunch-break-enabled');
const lunchBreakStart = document.getElementById('lunch-break-start');
const lunchBreakEnd = document.getElementById('lunch-break-end');
const lunchBreakTimes = document.getElementById('lunch-break-times');
const summaryGoal = document.getElementById('summary-goal');
const summaryTime = document.getElementById('summary-time');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  updateProgressDots();
});

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Navigation buttons
  document.querySelectorAll('[data-next]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const nextStep = parseInt(e.target.dataset.next);
      goToStep(nextStep);
    });
  });

  document.querySelectorAll('[data-prev]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const prevStep = parseInt(e.target.dataset.prev);
      goToStep(prevStep);
    });
  });

  document.querySelectorAll('[data-finish]').forEach(btn => {
    btn.addEventListener('click', finishOnboarding);
  });

  // Goal selection
  goalBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const value = parseInt(e.target.dataset.value);
      selectGoal(value);
      customGoalInput.value = value;
    });
  });

  customGoalInput.addEventListener('input', (e) => {
    const value = parseInt(e.target.value) || 8;
    selectGoal(value);
  });

  // Lunch break toggle
  lunchBreakEnabled.addEventListener('change', (e) => {
    onboardingData.lunchBreakEnabled = e.target.checked;
    lunchBreakTimes.classList.toggle('hidden', !e.target.checked);
  });

  // Time inputs
  [reminderFrom, reminderTo, lunchBreakStart, lunchBreakEnd].forEach(input => {
    input.addEventListener('change', updateSummary);
  });

  reminderInterval.addEventListener('change', (e) => {
    onboardingData.reminderInterval = parseInt(e.target.value);
  });
}

/**
 * Select a goal value
 */
function selectGoal(value) {
  // Unhighlight all buttons
  goalBtns.forEach(btn => {
    btn.classList.toggle('highlighted', parseInt(btn.dataset.value) === value);
  });
  onboardingData.dailyGoal = value;
  updateSummary();
}

/**
 * Go to a specific step
 */
function goToStep(stepNum) {
  // Hide current step
  steps.forEach(s => s.classList.add('hidden'));

  // Show new step
  const newStep = document.getElementById(`step-${stepNum}`);
  if (newStep) {
    newStep.classList.remove('hidden');
  }

  currentStep = stepNum;
  updateProgressDots();

  // Update summary when reaching step 4
  if (stepNum === 4) {
    updateSummary();
  }
}

/**
 * Update progress dots
 */
function updateProgressDots() {
  // Remove existing dots
  const existingDots = document.querySelectorAll('.progress-dot');
  existingDots.forEach(dot => dot.remove());

  const dots = document.createElement('div');
  dots.className = 'progress-dots';

  for (let i = 1; i <= 4; i++) {
    const dot = document.createElement('div');
    dot.className = `progress-dot ${i <= currentStep ? 'active' : ''}`;
    dots.appendChild(dot);
  }

  document.body.appendChild(dots);
}

/**
 * Update summary
 */
function updateSummary() {
  summaryGoal.textContent = onboardingData.dailyGoal;
  summaryTime.textContent = `${onboardingData.reminderFrom} - ${onboardingData.reminderTo}`;
}

/**
 * Finish onboarding
 */
function finishOnboarding() {
  // Gather all data
  onboardingData.reminderFrom = reminderFrom.value;
  onboardingData.reminderTo = reminderTo.value;
  onboardingData.reminderInterval = parseInt(reminderInterval.value);
  onboardingData.lunchBreak = lunchBreakEnabled.checked
    ? [lunchBreakStart.value, lunchBreakEnd.value]
    : [];

  // Save settings
  const settings = {
    dailyGoal: onboardingData.dailyGoal,
    reminderFrom: onboardingData.reminderFrom,
    reminderTo: onboardingData.reminderTo,
    reminderInterval: onboardingData.reminderInterval,
    lunchBreak: onboardingData.lunchBreak,
    backupDirHandle: null
  };

  // Mark onboarding as complete
  chrome.storage.local.set({
    drinkwater_settings: settings,
    drinkwater_onboarding_completed: true
  }).then(() => {
    // Success message
    alert('设置完成！现在可以开始记录饮水了。');
    // Close the tab
    window.close();
  });
}