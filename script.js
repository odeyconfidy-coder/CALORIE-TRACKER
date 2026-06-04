/* ========================================
   CalorieFlow — Application Logic
   ======================================== */

(function () {
    'use strict';

    // --- Constants ---
    const STORAGE_KEY = 'calorieflow_data';
    const DEFAULT_GOAL = 2000;
    const CIRCUMFERENCE = 2 * Math.PI * 85; // matches SVG circle r=85

    // Meal emoji map
    const MEAL_EMOJI = {
        breakfast: '🌅',
        lunch: '☀️',
        dinner: '🌙',
        snacks: '🍿'
    };

    // --- State ---
    let state = {
        goal: DEFAULT_GOAL,
        currentDate: getTodayString(),
        entries: {} // keyed by date string, each value is an array of entries
    };

    // --- DOM References ---
    const dom = {
        currentDate: document.getElementById('current-date'),
        btnPrevDay: document.getElementById('btn-prev-day'),
        btnNextDay: document.getElementById('btn-next-day'),
        progressRingFill: document.getElementById('progress-ring-fill'),
        caloriesConsumed: document.getElementById('calories-consumed'),
        statGoalValue: document.getElementById('stat-goal-value'),
        statRemainingValue: document.getElementById('stat-remaining-value'),
        statEntriesValue: document.getElementById('stat-entries-value'),
        foodForm: document.getElementById('food-form'),
        foodName: document.getElementById('food-name'),
        foodCalories: document.getElementById('food-calories'),
        foodMeal: document.getElementById('food-meal'),
        foodLog: document.getElementById('food-log'),
        emptyState: document.getElementById('empty-state'),
        breakfastCal: document.getElementById('breakfast-cal'),
        lunchCal: document.getElementById('lunch-cal'),
        dinnerCal: document.getElementById('dinner-cal'),
        snacksCal: document.getElementById('snacks-cal'),
        breakfastBar: document.getElementById('breakfast-bar'),
        lunchBar: document.getElementById('lunch-bar'),
        dinnerBar: document.getElementById('dinner-bar'),
        snacksBar: document.getElementById('snacks-bar'),
        btnSettings: document.getElementById('btn-settings'),
        btnClearDay: document.getElementById('btn-clear-day'),
        settingsModal: document.getElementById('settings-modal'),
        btnCloseModal: document.getElementById('btn-close-modal'),
        presetBtns: document.querySelectorAll('.preset-btn'),
        customGoal: document.getElementById('custom-goal'),
        btnSaveGoal: document.getElementById('btn-save-goal'),
        toast: document.getElementById('toast'),
        toastMessage: document.getElementById('toast-message')
    };

    // --- Utility Functions ---

    function getTodayString() {
        return new Date().toISOString().slice(0, 10);
    }

    function formatDate(dateStr) {
        const date = new Date(dateStr + 'T12:00:00');
        const today = new Date();
        const todayStr = getTodayString();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().slice(0, 10);

        if (dateStr === todayStr) return 'Today — ' + date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        if (dateStr === yesterdayStr) return 'Yesterday — ' + date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

        return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    }

    function formatTime(isoString) {
        return new Date(isoString).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    // --- Persistence ---

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                goal: state.goal,
                entries: state.entries
            }));
        } catch (e) {
            console.warn('Could not save to localStorage:', e);
        }
    }

    function loadState() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                state.goal = parsed.goal || DEFAULT_GOAL;
                state.entries = parsed.entries || {};
            }
        } catch (e) {
            console.warn('Could not load from localStorage:', e);
        }
    }

    // --- Data Helpers ---

    function getEntriesForDate(dateStr) {
        return state.entries[dateStr] || [];
    }

    function getTotalCalories(dateStr) {
        return getEntriesForDate(dateStr).reduce((sum, entry) => sum + entry.calories, 0);
    }

    function getMealCalories(dateStr, meal) {
        return getEntriesForDate(dateStr)
            .filter(e => e.meal === meal)
            .reduce((sum, entry) => sum + entry.calories, 0);
    }

    // --- UI Update Functions ---

    function updateDateDisplay() {
        dom.currentDate.textContent = formatDate(state.currentDate);

        // Hide next button if viewing today
        const isToday = state.currentDate === getTodayString();
        dom.btnNextDay.style.opacity = isToday ? '0.3' : '1';
        dom.btnNextDay.style.pointerEvents = isToday ? 'none' : 'auto';
    }

    function updateProgressRing() {
        const consumed = getTotalCalories(state.currentDate);
        const ratio = Math.min(consumed / state.goal, 1);
        const offset = CIRCUMFERENCE - (ratio * CIRCUMFERENCE);
        const isOver = consumed > state.goal;

        dom.progressRingFill.style.strokeDashoffset = offset;

        if (isOver) {
            dom.progressRingFill.classList.add('over-budget');
            dom.caloriesConsumed.classList.add('over-budget');
        } else {
            dom.progressRingFill.classList.remove('over-budget');
            dom.caloriesConsumed.classList.remove('over-budget');
        }
    }

    function animateNumber(element, target) {
        const current = parseInt(element.textContent) || 0;
        if (current === target) return;

        const duration = 400;
        const steps = 20;
        const stepDuration = duration / steps;
        const increment = (target - current) / steps;
        let step = 0;

        element.classList.add('count-up');

        const timer = setInterval(() => {
            step++;
            if (step >= steps) {
                element.textContent = target;
                clearInterval(timer);
                setTimeout(() => element.classList.remove('count-up'), 100);
            } else {
                element.textContent = Math.round(current + increment * step);
            }
        }, stepDuration);
    }

    function updateStats() {
        const consumed = getTotalCalories(state.currentDate);
        const remaining = Math.max(state.goal - consumed, 0);
        const entries = getEntriesForDate(state.currentDate).length;

        animateNumber(dom.caloriesConsumed, consumed);
        animateNumber(dom.statGoalValue, state.goal);
        animateNumber(dom.statRemainingValue, remaining);
        animateNumber(dom.statEntriesValue, entries);
    }

    function updateMealBars() {
        const total = getTotalCalories(state.currentDate) || 1; // avoid division by 0
        const meals = ['breakfast', 'lunch', 'dinner', 'snacks'];

        meals.forEach(meal => {
            const cal = getMealCalories(state.currentDate, meal);
            const percent = total > 0 ? (cal / state.goal) * 100 : 0;

            dom[meal + 'Cal'].textContent = cal + ' cal';
            dom[meal + 'Bar'].style.width = Math.min(percent, 100) + '%';
        });
    }

    function renderFoodLog() {
        const entries = getEntriesForDate(state.currentDate);

        // Remove existing food items (not empty state)
        const existingItems = dom.foodLog.querySelectorAll('.food-item');
        existingItems.forEach(item => item.remove());

        if (entries.length === 0) {
            dom.emptyState.style.display = 'block';
            return;
        }

        dom.emptyState.style.display = 'none';

        // Sort by time, newest first
        const sorted = [...entries].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        sorted.forEach((entry, index) => {
            const item = createFoodItemElement(entry, index);
            dom.foodLog.appendChild(item);
        });
    }

    function createFoodItemElement(entry, index) {
        const item = document.createElement('div');
        item.className = 'food-item';
        item.style.animationDelay = `${index * 0.05}s`;
        item.dataset.id = entry.id;

        item.innerHTML = `
            <div class="food-item-icon ${entry.meal}">
                ${MEAL_EMOJI[entry.meal] || '🍽️'}
            </div>
            <div class="food-item-details">
                <div class="food-item-name" title="${escapeHtml(entry.name)}">${escapeHtml(entry.name)}</div>
                <div class="food-item-time">${formatTime(entry.timestamp)}</div>
            </div>
            <span class="food-item-calories">${entry.calories} cal</span>
            <button class="food-item-delete" aria-label="Delete ${escapeHtml(entry.name)}" title="Remove entry">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
            </button>
        `;

        // Delete handler
        const deleteBtn = item.querySelector('.food-item-delete');
        deleteBtn.addEventListener('click', () => deleteEntry(entry.id));

        return item;
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function refreshUI() {
        updateDateDisplay();
        updateProgressRing();
        updateStats();
        updateMealBars();
        renderFoodLog();
    }

    // --- Actions ---

    function addEntry(name, calories, meal) {
        const dateStr = state.currentDate;
        if (!state.entries[dateStr]) {
            state.entries[dateStr] = [];
        }

        const entry = {
            id: generateId(),
            name: name.trim(),
            calories: parseInt(calories),
            meal,
            timestamp: new Date().toISOString()
        };

        state.entries[dateStr].push(entry);
        saveState();
        refreshUI();
        showToast(`Added "${entry.name}" — ${entry.calories} cal`);
    }

    function deleteEntry(id) {
        const dateStr = state.currentDate;
        const entries = state.entries[dateStr];
        if (!entries) return;

        const index = entries.findIndex(e => e.id === id);
        if (index === -1) return;

        const entry = entries[index];

        // Animate out
        const itemEl = dom.foodLog.querySelector(`[data-id="${id}"]`);
        if (itemEl) {
            itemEl.style.transition = 'all 0.3s ease';
            itemEl.style.opacity = '0';
            itemEl.style.transform = 'translateX(20px)';
            itemEl.style.maxHeight = itemEl.offsetHeight + 'px';

            setTimeout(() => {
                itemEl.style.maxHeight = '0';
                itemEl.style.padding = '0 12px';
                itemEl.style.margin = '0';
                itemEl.style.borderWidth = '0';
            }, 150);

            setTimeout(() => {
                entries.splice(index, 1);
                if (entries.length === 0) delete state.entries[dateStr];
                saveState();
                refreshUI();
                showToast(`Removed "${entry.name}"`);
            }, 350);
        } else {
            entries.splice(index, 1);
            if (entries.length === 0) delete state.entries[dateStr];
            saveState();
            refreshUI();
        }
    }

    function clearDay() {
        const dateStr = state.currentDate;
        if (!state.entries[dateStr] || state.entries[dateStr].length === 0) {
            showToast('No entries to clear');
            return;
        }

        if (confirm('Clear all entries for this day?')) {
            delete state.entries[dateStr];
            saveState();
            refreshUI();
            showToast('Day cleared');
        }
    }

    function setGoal(goal) {
        const value = parseInt(goal);
        if (isNaN(value) || value < 100 || value > 10000) {
            showToast('Please enter a valid goal (100–10,000)');
            return;
        }
        state.goal = value;
        saveState();
        refreshUI();
        closeModal();
        showToast(`Daily goal set to ${value} calories`);
    }

    function navigateDay(direction) {
        const date = new Date(state.currentDate + 'T12:00:00');
        date.setDate(date.getDate() + direction);
        const newDateStr = date.toISOString().slice(0, 10);

        // Don't go into the future
        if (newDateStr > getTodayString()) return;

        state.currentDate = newDateStr;
        refreshUI();
    }

    // --- Modal ---

    function openModal() {
        dom.settingsModal.classList.add('active');
        dom.customGoal.value = state.goal;
        updatePresetButtons(state.goal);
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        dom.settingsModal.classList.remove('active');
        document.body.style.overflow = '';
    }

    function updatePresetButtons(value) {
        dom.presetBtns.forEach(btn => {
            btn.classList.toggle('active', parseInt(btn.dataset.goal) === value);
        });
    }

    // --- Toast ---

    function showToast(message) {
        dom.toastMessage.textContent = message;
        dom.toast.classList.add('show');
        clearTimeout(showToast._timer);
        showToast._timer = setTimeout(() => {
            dom.toast.classList.remove('show');
        }, 2500);
    }

    // --- Event Listeners ---

    function bindEvents() {
        // Form submission
        dom.foodForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = dom.foodName.value.trim();
            const calories = dom.foodCalories.value;
            const meal = dom.foodMeal.value;

            if (!name || !calories) return;

            addEntry(name, calories, meal);

            // Reset form
            dom.foodName.value = '';
            dom.foodCalories.value = '';
            dom.foodName.focus();
        });

        // Date navigation
        dom.btnPrevDay.addEventListener('click', () => navigateDay(-1));
        dom.btnNextDay.addEventListener('click', () => navigateDay(1));

        // Keyboard navigation for dates
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
            if (e.key === 'ArrowLeft') navigateDay(-1);
            if (e.key === 'ArrowRight') navigateDay(1);
        });

        // Settings
        dom.btnSettings.addEventListener('click', openModal);
        dom.btnCloseModal.addEventListener('click', closeModal);
        dom.settingsModal.addEventListener('click', (e) => {
            if (e.target === dom.settingsModal) closeModal();
        });

        // Escape key closes modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && dom.settingsModal.classList.contains('active')) {
                closeModal();
            }
        });

        // Preset buttons
        dom.presetBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const goal = parseInt(btn.dataset.goal);
                dom.customGoal.value = goal;
                updatePresetButtons(goal);
            });
        });

        // Custom goal input updates presets
        dom.customGoal.addEventListener('input', () => {
            updatePresetButtons(parseInt(dom.customGoal.value));
        });

        // Save goal
        dom.btnSaveGoal.addEventListener('click', () => {
            setGoal(dom.customGoal.value);
        });

        // Clear day
        dom.btnClearDay.addEventListener('click', clearDay);

        // Enter key on custom goal saves
        dom.customGoal.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                setGoal(dom.customGoal.value);
            }
        });
    }

    // --- Auto-detect meal based on time ---
    function autoSelectMeal() {
        const hour = new Date().getHours();
        if (hour >= 5 && hour < 11) dom.foodMeal.value = 'breakfast';
        else if (hour >= 11 && hour < 15) dom.foodMeal.value = 'lunch';
        else if (hour >= 15 && hour < 21) dom.foodMeal.value = 'dinner';
        else dom.foodMeal.value = 'snacks';
    }

    // --- Initialization ---

    function init() {
        loadState();
        autoSelectMeal();
        bindEvents();
        refreshUI();

        // Set initial ring dasharray
        dom.progressRingFill.style.strokeDasharray = CIRCUMFERENCE;
        dom.progressRingFill.style.strokeDashoffset = CIRCUMFERENCE;

        // Trigger initial animation after a small delay
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                updateProgressRing();
            });
        });
    }

    // Start the app
    init();
})();
