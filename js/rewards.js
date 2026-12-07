const REWARD_KEY = "taskquest-rewards-v1";
const GAME_KEY = "taskquest-games-v1";
const CLEARED_KEY = "taskquest-events-cleared-v1"

// Page elements
const historyGame = document.getElementById("historyGame");
const historySummary = document.getElementById("historySummary");
const historyGroups = document.getElementById("historyGroups");
const clearButton = document.getElementById("clearHistory");
const statusText = document.getElementById("rewardStatus");

// Saved data
function load(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
        return [];
    }
}

// Loads event rewards 
function loadEventRewards() {
    if (!window.EventRewards) return [];

    try {
        const rows = window.EventRewards.history();
        const clearedAt = Number(localStorage.getItem(CLEARED_KEY)) || 0;
        const converted = [];
 
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
 
            if (row.status !== "earned") continue;
            if (new Date(row.date).getTime() <= clearedAt) continue;
 
            converted.push({
                id: row.id,
                title: row.source,
                gameId: row.gameId,
                rewards: [{ category: row.rewardName, amount: row.amount }],
                completedAt: row.date,
                fromEvent: true
            });
        }
        return converted;
    } catch (error) {
        return [];
    }
}

// Fill the game dropdown
function fillGameDropdown() {
    const games = load(GAME_KEY);

    historyGame.innerHTML = '<option value="all">All games</option>';

    games.forEach(game => {
        const option = document.createElement("option");
        option.value = game.id;
        option.textContent = game.name;
        historyGame.appendChild(option);
    });
}

// Show the history list and the totals
function render() {
    let history = load(REWARD_KEY).concat(loadEventRewards());

    if (historyGame.value !== "all") {
        history = history.filter(entry => entry.gameId === historyGame.value); 
    }

    history.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

    const totals = {};
    history.forEach(entry => {
        (entry.rewards || []).forEach(reward => {
            totals[reward.category] = (totals[reward.category] || 0) + reward.amount;
        });
    });

    const totalText = Object.entries(totals)
        .map(([category, amount]) => amount + " " + category)
        .join(" · ");

    historySummary.textContent = "Total earned: " + (totalText || "Nothing earned yet");

    historyGroups.innerHTML = "";

    if (history.length === 0) {
        const empty = document.createElement("div");
        empty.className = "rw-empty";
        empty.textContent = "No rewards yet.";
        historyGroups.appendChild(empty);
        return;
    }

    const list = document.createElement("ul");
    list.className = "rw-history-list";

    history.forEach(entry => {
        const item = document.createElement("li");
        item.className = "rw-history-item";

        const rewardText = (entry.rewards || [])
            .map(r => "+" + r.amount + " " + r.category)
            .join(" · ");

        const tag = entry.fromEvent ? "[Event] " : "[Task] ";

        item.textContent =
            tag + entry.title + " — " +
            new Date(entry.completedAt).toLocaleString() +
            " — " + rewardText;

        list.appendChild(item);
    });

    historyGroups.appendChild(list);
}

// Clear history
clearButton.addEventListener("click", () => {
    if (confirm("Clear your rewards history? This cannot be undone.")) {
        localStorage.setItem(REWARD_KEY, "[]");
        localStorage.setItem(CLEARED_KEY, String(Date.now()));
        statusText.textContent = "History cleared.";
        render();
    }
});

historyGame.addEventListener("change", render);

fillGameDropdown();
render();
