const TASK_KEY = "taskquest-tasks-v1";
const REWARD_KEY = "taskquest-rewards-v1";
const GAME_KEY = "taskquest-games-v1";

function getRank(priority) {
    if (priority === "High") {
        return 0;
    } else if (priority === "Medium") {
        return 1;
    } else {
        return 2;
    }
}

function $(id) {
    return document.getElementById(id);
}

// Page elements
const taskList = $("taskList");
const statusText = $("taskStatus");
const filterTasks = $("filterTasks");
const filterGame = $("filterGame");
const sortTasks = $("sortTasks");
const taskDialog = $("taskDialog");
const taskForm = $("taskForm");
const formMessage = $("taskFormMessage");
const taskId = $("taskId");
const taskTitle = $("taskTitle");
const taskGame = $("taskGame");
const taskPriority = $("taskPriority");
const taskDeadline = $("taskDeadline");
const taskRepeat = $("taskRepeat");
const taskNotes = $("taskNotes");
const rewardRows = $("taskRewardList");

function makeId() {
    return Date.now() + "-" + Math.floor(Math.random() * 10000);
}

// Saved data
function load(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch (error) {
        return [];
    }
}

function save(key, list) {
    localStorage.setItem(key, JSON.stringify(list));
}

let tasks = load(TASK_KEY);
const games = load(GAME_KEY);

function gameName(id) {
    const game = games.find(function (g) {
        return g.id === id;
    });
    return game ? game.name : "";
}

function fillGameDropdowns() {
    filterGame.innerHTML =
        '<option value="all">All games</option>' +
        '<option value="none">No game</option>';
    taskGame.innerHTML = '<option value="">No game</option>';

    games.forEach(function (game) {
        const filterOption = document.createElement("option");
        filterOption.value = game.id;
        filterOption.textContent = game.name;
        filterGame.appendChild(filterOption);

        const taskOption = document.createElement("option");
        taskOption.value = game.id;
        taskOption.textContent = game.name;
        taskGame.appendChild(taskOption);
    });

    $("rewardCategories").innerHTML = '<option value="XP"><option value="Gold">';
}

// Tasks with no deadline go to the end of the list
function compareDeadlines(a, b) {
    if (!a.deadline && !b.deadline) return 0;
    if (!a.deadline) return 1;
    if (!b.deadline) return -1;
    return a.deadline.localeCompare(b.deadline);
}

// Repeatable tasks
function toInputValue(date) {
    function pad(n) {
        return String(n).padStart(2, "0");
    }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" +
        pad(date.getDate()) + "T" + pad(date.getHours()) + ":" +
        pad(date.getMinutes());
}
 
function nextDeadline(deadline, repeat, anchorDay, now) {
    now = now || new Date();
    const date = new Date(deadline);
 
    if (repeat !== "daily" && repeat !== "weekly" && repeat !== "monthly") {
        return "";
    }
 
    do {
        if (repeat === "daily") {
            date.setDate(date.getDate() + 1);
        } else if (repeat === "weekly") {
            date.setDate(date.getDate() + 7);
        } else {
            date.setDate(1);
            date.setMonth(date.getMonth() + 1);
            const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
            date.setDate(Math.min(anchorDay, lastDay));
        }
    } while (date <= now);
 
    return toInputValue(date);
}

// Show tasks and stats
function render() {
    const visible = [];
    for (let i = 0; i < tasks.length; i++) {
        const task = tasks[i];

        if (filterTasks.value === "active" && task.completed) continue;
        if (filterTasks.value === "completed" && !task.completed) continue;

        if (filterGame.value === "none" && task.gameId) continue;
        if (filterGame.value !== "all" && filterGame.value !== "none" &&
            task.gameId !== filterGame.value) continue;

        visible.push(task);
    }

    visible.sort(function (a, b) {
        const priorityDiff = getRank(a.priority) - getRank(b.priority);
        const deadlineDiff = compareDeadlines(a, b);

        if (sortTasks.value === "priority") {
            if (priorityDiff !== 0) {
                return priorityDiff;
            }
            return deadlineDiff;
        } else {
            if (deadlineDiff !== 0) {
                return deadlineDiff;
            }
            return priorityDiff;
        }
    });

    taskList.innerHTML = "";

    if (visible.length === 0) {
        const empty = document.createElement("li");
        empty.className = "tk-empty";
        empty.textContent = "No tasks to show.";
        taskList.appendChild(empty);
    }

    visible.forEach(function (task) {
        taskList.appendChild(makeTaskItem(task));
    });

    const now = new Date();
    let pending = 0;
    let completed = 0;
    let overdue = 0;

    for (let i = 0; i < tasks.length; i++) {
        const t = tasks[i];
        if (t.completed) {
            completed++;
        } else {
            pending++;
            if (t.deadline && new Date(t.deadline) < now) {
                overdue++;
            }
        }
    }

    $("pendingCount").textContent = pending;
    $("completedCount").textContent = completed;
    $("overdueCount").textContent = overdue;
    $("overdueCount").classList.toggle("has-overdue", overdue > 0);

    updateTime();
}

function makeButton(className, text, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = text;
    button.addEventListener("click", onClick);
    return button;
}

function makeTaskItem(task) {
    const item = document.createElement("li");
    item.className = "tk-task priority-" + task.priority +
        (task.completed ? " completed" : "");

    const check = makeButton("tk-check", "✓", function () {
        completeTask(task.id);
    });
    check.disabled = task.completed;

    const body = document.createElement("div");
    body.className = "tk-body";

    const title = document.createElement("h3");
    title.className = "tk-title";
    title.textContent = task.title;

    const parts = [task.priority];
    if (task.repeat) parts.push("Repeats " + task.repeat);
    if (gameName(task.gameId)) parts.push(gameName(task.gameId));
    if (task.deadline) parts.push("Due: " + new Date(task.deadline).toLocaleString());

    if (task.rewards && task.rewards.length > 0) {
        const rewardParts = [];
        for (let i = 0; i < task.rewards.length; i++) {
            rewardParts.push(task.rewards[i].amount + " " + task.rewards[i].category);
        }
        parts.push("Reward: " + rewardParts.join(", "));
    }

    const meta = document.createElement("p");
    meta.className = "tk-meta";
    meta.textContent = parts.join(" · ");

    body.appendChild(title);
    body.appendChild(meta);

    if (task.deadline && !task.completed) {
        const countdown = document.createElement("p");
        countdown.className = "tk-countdown";
        countdown.dataset.deadline = task.deadline;
        body.appendChild(countdown);
    }

    if (task.notes) {
        const notes = document.createElement("p");
        notes.className = "tk-notes";
        notes.textContent = task.notes;
        body.appendChild(notes);
    }

    const actions = document.createElement("div");
    actions.className = "tk-actions";

    if (!task.completed) {
        actions.appendChild(makeButton("tk-edit", "Edit", function () {
            openDialog(task.id);
        }));
    }
    actions.appendChild(makeButton("tk-delete", "Delete", function () {
        deleteTask(task.id);
    }));

    item.appendChild(check);
    item.appendChild(body);
    item.appendChild(actions);
    return item;
}

// Complete a task and record its rewards in the history
function completeTask(id) {
    const task = tasks.find(function (t) {
        return t.id === id;
    });
    if (!task || task.completed) return;

    const now = new Date().toISOString();
    task.completed = true;
    task.completedAt = now;

    const history = load(REWARD_KEY);
    history.unshift({
        id: makeId(),
        title: task.title,
        gameId: task.gameId,
        gameName: gameName(task.gameId),
        rewards: task.rewards,
        completedAt: now
    });

    let nextText = "";
 
    if (task.repeat && task.deadline) {
        const next = nextDeadline(
            task.deadline,
            task.repeat,
            task.repeatDay || Number(task.deadline.slice(8, 10))
        );

        if (next) {
            tasks.push({
                id: makeId(),
                title: task.title,
                gameId: task.gameId,
                priority: task.priority,
                deadline: next,
                notes: task.notes,
                rewards: (task.rewards || []).map(function (r) {
                    return { category: r.category, amount: r.amount };
                }),
                repeat: task.repeat,
                repeatDay: task.repeatDay,
                completed: false,
                completedAt: ""
            });
            nextText = " Next one is due " + new Date(next).toLocaleString() + ".";
        }
    }

    save(TASK_KEY, tasks);
    save(REWARD_KEY, history);
    statusText.textContent = "Task completed!" + nextText;
    render();
}

function deleteTask(id) {
    const task = tasks.find(function (t) {
        return t.id === id;
    });
    if (!task || !confirm('Delete "' + task.title + '"?')) return;

    tasks = tasks.filter(function (t) {
        return t.id !== id;
    });
    save(TASK_KEY, tasks);
    statusText.textContent = "Task deleted.";
    render();
}

// Add/edit dialog

function addRewardRow(category, amount) {
    category = category || "";
    amount = amount || "";

    const row = document.createElement("div");
    row.className = "tk-reward-row";

    const categoryInput = document.createElement("input");
    categoryInput.className = "tk-reward-category";
    categoryInput.placeholder = "Category (XP, Gold...)";
    categoryInput.setAttribute("list", "rewardCategories");
    categoryInput.value = category;

    const amountInput = document.createElement("input");
    amountInput.className = "tk-reward-amount";
    amountInput.type = "number";
    amountInput.min = "0";
    amountInput.placeholder = "Amount";
    amountInput.value = amount;

    const remove = makeButton("tk-reward-remove", "✕", function () {
        row.remove();
    });

    row.appendChild(categoryInput);
    row.appendChild(amountInput);
    row.appendChild(remove);
    rewardRows.appendChild(row);
}

function openDialog(id) {
    const task = tasks.find(function (t) {
        return t.id === id;
    });

    taskForm.reset();
    rewardRows.innerHTML = "";
    formMessage.textContent = "";
    taskId.value = task ? task.id : "";
    $("taskDialogTitle").textContent = task ? "Edit Task" : "Add Task";

    if (task) {
        taskTitle.value = task.title;
        taskGame.value = task.gameId;
        taskPriority.value = task.priority;
        taskDeadline.value = task.deadline;
        taskRepeat.value = task.repeat || "none";
        taskNotes.value = task.notes;

        for (let i = 0; i < task.rewards.length; i++) {
            addRewardRow(task.rewards[i].category, task.rewards[i].amount);
        }
    }

    if (rewardRows.children.length === 0) addRewardRow();

    taskDialog.showModal();
}

taskForm.addEventListener("submit", function (event) {
    event.preventDefault();

    // Reads the reward rows. Skip empty ones
    const rewards = [];
    const rows = rewardRows.querySelectorAll(".tk-reward-row");

    for (let i = 0; i < rows.length; i++) {
        const category = rows[i].querySelector(".tk-reward-category").value.trim();
        const amount = Number(rows[i].querySelector(".tk-reward-amount").value);
        if (category && amount > 0) {
            rewards.push({ category: category, amount: amount });
        }
    }

    const existing = tasks.find(function (t) {
        return t.id === taskId.value;
    });

    const task = {
        id: existing ? existing.id : makeId(),
        title: taskTitle.value.trim(),
        gameId: taskGame.value,
        priority: taskPriority.value,
        deadline: taskDeadline.value,
        notes: taskNotes.value.trim(),
        rewards: rewards,
        repeat: taskRepeat.value === "none" ? "" : taskRepeat.value,
        repeatDay: taskDeadline.value ? Number(taskDeadline.value.slice(8, 10)) : 0,
        completed: false,
        completedAt: ""
    };

    if (!task.title) {
        formMessage.textContent = "Task title is required.";
        return;
    }

    if (task.repeat && !task.deadline) {
        formMessage.textContent = "Repeating tasks need a deadline.";
        return;
    }

    if (existing) {
        tasks = tasks.map(function (t) {
            return t.id === task.id ? task : t;
        });
    } else {
        tasks.push(task);
    }

    save(TASK_KEY, tasks);
    taskDialog.close();
    statusText.textContent = existing ? "Task updated." : "Task added.";
    render();
});

// Buttons and filters
$("addTaskButton").addEventListener("click", function () {
    openDialog(null);
});
$("closeTaskDialog").addEventListener("click", function () {
    taskDialog.close();
});
$("cancelTaskButton").addEventListener("click", function () {
    taskDialog.close();
});
$("addTaskReward").addEventListener("click", function () {
    addRewardRow();
});

filterTasks.addEventListener("change", render);
filterGame.addEventListener("change", render);
sortTasks.addEventListener("change", render);

// Updates time as deadline approaches 
function updateTime() {
    const now = Date.now();

    document.querySelectorAll(".tk-countdown").forEach(el => {
        const deadline = new Date(el.dataset.deadline).getTime();
        const overdue = deadline <= now;

        el.textContent = overdue
            ? "Overdue"
            : "Time left: " + EventRewards.countdown(deadline, now);

        el.classList.toggle("overdue", overdue);
    });

    const overdueCount = tasks.filter(task =>
        !task.completed && task.deadline &&
        new Date(task.deadline).getTime() <= now
    ).length;

    $("overdueCount").textContent = overdueCount;

    $("overdueCount").classList.toggle(
        "has-overdue", overdueCount > 0
    );
}
// Initialization
fillGameDropdowns();
render();

setInterval(updateTime, 1000);
