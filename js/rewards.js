const REWARD_KEY = "taskquest-rewards-v1";
const GAME_KEY = "taskquest-games-v1";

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
    let history = load(REWARD_KEY);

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

        item.textContent =
            entry.title + " — " +
            new Date(entry.completedAt).toLocaleString() +
            " — " + rewardText;

        list.appendChild(item);
    });

    historyGroups.appendChild(list);
}

// Clear history
clearButton.addEventListener("click", () => {
    if (confirm("Clear your task rewards history? This cannot be undone.")) {
        localStorage.setItem(REWARD_KEY, "[]");
        statusText.textContent = "History cleared.";
        render();
    }
});

historyGame.addEventListener("change", render);

fillGameDropdown();
render();
