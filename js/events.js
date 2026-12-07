/*创建，修改，删除，保存活动以及倒计时 */

/* =========================================
   TASKQUEST GAME EVENT MANAGEMENT
   ========================================= */

(() => {
    const R = window.EventRewards;
    const GAME_KEY = "taskquest-games-v1";
    const EVENT_KEY = R.EVENT_KEY;
    const $ = id => document.getElementById(id);

    let games = [];
    let events = [];
    let currentCover = "";
    let coverRequest = 0;
    let coverLoading = false;
    let storageAvailable = true;

    const dialog = $("eventDialog");
    const form = $("eventForm");
    const grid = $("eventGrid");

    const typeNames = {
        "daily-login": "Daily Login",
        "daily-quest": "Daily Quest",
        "total": "Total Completion",
        "consecutive": "Consecutive Login",
        "one-time": "One-time Event"
    };

    /* ELEMENT HELPERS */

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function button(text, action, className = "") {
        const node = element("button", className, text);
        node.type = "button";
        node.onclick = action;
        return node;
    }

    const status = message => $("eventStatus").textContent = message;

    const formMessage = message =>
        $("eventFormMessage").textContent = message;

    const validCover = value =>
        typeof value === "string" && /^data:image\/(png|jpeg|webp);base64,/.test(value);

    const getGame = id => games.find(game => game.id === id);

    /* GAME SELECTION */

    function populateGames() {
        $("eventGame").replaceChildren();
        $("filterGame").replaceChildren(
            new Option("All Games", "all")
        );

        games.forEach(game => {
            $("eventGame").add(
                new Option(game.name, game.id)
            );

            $("filterGame").add(
                new Option(game.name, game.id)
            );
        });
    }

    function applyGameSettings() {
        const game = getGame($("eventGame").value);

        if (!game) return;

        $("eventTimezone").value = game.timezone || "UTC";

        if (!$("eventTimezone").value) {
            $("eventTimezone").value = "UTC";
        }
        $("eventReset").value = game.dailyReset || "04:00";

        updateSummary();
    }

    /* MULTIPLE REWARD INPUTS */

    function addRewardRow(container, reward = {}) {
        const row = element("div", "ev-reward-row");

        const name = element("input");
        name.type = "text";
        name.placeholder = "Reward name";
        name.maxLength = 60;
        name.required = true;
        name.value = reward.name || "";
        name.setAttribute("aria-label", "Reward name");

        const amount = element("input");
        amount.type = "number";
        amount.min = "1";
        amount.max = "1000000000";
        amount.step = "1";
        amount.required = true;
        amount.placeholder = "Amount";
        amount.value = reward.amount || "";
        amount.setAttribute("aria-label", "Reward amount");

        const remove = button("✕", () => row.remove());

        remove.setAttribute("aria-label", "Remove reward");

        row.append(name, amount, remove);
        container.append(row);
    }

    function readRewards(container) {
        const rows = [...container.querySelectorAll(
            ".ev-reward-row"
        )];

        const rewards = rows.map(row => {
            const inputs = row.querySelectorAll("input");

            const name = inputs[0].value.trim();
            const amount = Number(inputs[1].value);

            if (!name ||
                !Number.isSafeInteger(amount) ||
                amount < 1 ||
                amount > 1000000000) {
                throw new Error("Enter a valid reward name and amount.");
            }
            return { name, amount };
        });

        const names = rewards.map(
            reward => reward.name.toLowerCase()
        );

        if (new Set(names).size !== names.length) {
            throw new Error(
                "Do not enter the same reward twice in one reward list."
            );
        }
        return rewards;
    }

    $("addDailyReward").addEventListener("click", () => {
        addRewardRow($("dailyRewardList"));
    });

    $("addFinalReward").addEventListener("click", () => {
        addRewardRow($("finalRewardList"));
    });

    /* EVENT COVER UPLOAD */

    function updateCoverPreview() {
        const preview = $("eventCoverPreview");

        if (validCover(currentCover)) {
            preview.src = currentCover;
            preview.hidden = false;
        } else {
            preview.removeAttribute("src");
            preview.hidden = true;
        }
    }

    function cancelCoverRequest() {
        coverRequest++;
        coverLoading = false;
        $("saveEventButton").disabled = false;
    }

    $("eventCover").addEventListener("change", () => {
        cancelCoverRequest();

        const file = $("eventCover").files[0];

        if (!file) return;

        if (!["image/png", "image/jpeg", "image/webp"]
            .includes(file.type)) {
            formMessage("Please select PNG, JPEG or WEBP.");
            $("eventCover").value = "";
            return;
        }

        if (file.size > 1024 * 1024) {
            formMessage("The image must be smaller than 1 MB.");
            $("eventCover").value = "";
            return;
        }

        const request = coverRequest;

        coverLoading = true;
        $("saveEventButton").disabled = true;

        const reader = new FileReader();

        reader.onload = () => {
            if (request !== coverRequest) return;

            currentCover = String(reader.result);
            coverLoading = false;
            $("saveEventButton").disabled = false;

            updateCoverPreview();
            formMessage("");
        };

        reader.onerror = () => {
            if (request !== coverRequest) return;

            coverLoading = false;
            $("saveEventButton").disabled = false;
            formMessage("Unable to read image.");
        };
        reader.readAsDataURL(file);
    });

    $("removeEventCover").addEventListener("click", () => {
        cancelCoverRequest();

        currentCover = "";
        $("eventCover").value = "";

        updateCoverPreview();
    });

    /* READ EVENT SCHEDULE */

    function readSchedule() {
        const type = $("eventType").value;
        const timezone = $("eventTimezone").value;

        const startLocal = $("eventStart").value;
        const endLocal = $("eventEnd").value;

        const startAt = R.toTimestamp(startLocal, timezone);
        const endAt = R.toTimestamp(endLocal, timezone);

        if (endAt <= startAt) {
            throw new Error("End time must be after start time.");
        }

        if (endAt - startAt > 366 * 86400000) {
            throw new Error("Event duration cannot exceed 366 days.");
        }

        const totalOpportunities = type === "one-time"
            ? 1
            : Number($("totalOpportunities").value);

        const required = type === "one-time"
            ? 1
            : Number($("requiredCompletions").value);

        if (!R.isDaily(type) &&
            (!Number.isInteger(totalOpportunities) ||
                totalOpportunities < 1 ||
                totalOpportunities > 365)) {

            throw new Error("Invalid number of opportunities.");
        }

        const schedule = {
            type,
            timezone,
            startLocal,
            endLocal,
            startAt,
            endAt,
            reset: $("eventReset").value || "04:00",
            totalOpportunities,
            required
        };

        schedule.slots = R.buildSlots(schedule);
        schedule.totalOpportunities = schedule.slots.length;

        if (!Number.isInteger(required) ||
            required < 1 ||
            required > schedule.slots.length) {

            throw new Error(
                "Minimum completions must be between 1 and " +
                schedule.slots.length + "."
            );
        }
        return schedule;
    }

    /* DYNAMIC FORM SETTINGS */

    function updateSummary() {
        const type = $("eventType").value;
        const daily = R.isDaily(type);
        const oneTime = type === "one-time";

        $("opportunityField").hidden = daily || oneTime;
        $("totalOpportunities").disabled = daily || oneTime;

        $("resetField").hidden = !daily;
        $("eventReset").disabled = !daily;

        $("requiredCompletions").readOnly = oneTime;

        if (oneTime) {
            $("requiredCompletions").value = 1;
        }

        try {
            const schedule = readSchedule();

            $("scheduleSummary").textContent =
                `${schedule.slots.length} available opportunities · ` +
                `${schedule.required} required · ` +
                `${schedule.slots.length - schedule.required} ` +
                "extra opportunities";

            if (type === "consecutive") {
                $("scheduleSummary").textContent +=
                    " · Required days must be consecutive.";
            }
        } catch (error) {
            $("scheduleSummary").textContent = error.message;
        }
    }

    [
        "eventType",
        "eventTimezone",
        "eventStart",
        "eventEnd",
        "eventReset",
        "totalOpportunities",
        "requiredCompletions"
    ].forEach(id => {
        $(id).addEventListener("input", updateSummary);
    });

    $("eventGame").addEventListener(
        "change", applyGameSettings
    );

    /* OPEN CREATE EVENT */

    function openCreateEvent() {
        if (!games.length) {
            status("Please add a game to your Game Library first.");
            return;
        }

        cancelCoverRequest();
        form.reset();

        $("eventId").value = "";
        $("eventDialogTitle").textContent = "Create Event";

        currentCover = "";
        updateCoverPreview();

        const selectedGame = $("filterGame").value;

        if (selectedGame !== "all" && getGame(selectedGame)) {
            $("eventGame").value = selectedGame;
        }

        applyGameSettings();

        const zone = $("eventTimezone").value;

        $("eventStart").value = R.localParts(
            Date.now(), zone
        );

        $("eventEnd").value = R.localParts(
            Date.now() + 7 * 86400000, zone
        );

        $("requiredCompletions").value = 7;

        $("dailyRewardList").replaceChildren();
        $("finalRewardList").replaceChildren();

        const game = getGame($("eventGame").value);

        addRewardRow($("dailyRewardList"), {
            name: game.currency || "",
            amount: 1
        });

        formMessage("");
        updateSummary();

        dialog.showModal();
    }

    /* OPEN EDIT EVENT */

    function editEvent(id) {
        const event = events.find(item => item.id === id);

        if (!event) return;

        if (event.archived) {
            status("Restore the event before editing.");
            return;
        }

        cancelCoverRequest();
        form.reset();

        $("eventId").value = event.id;
        $("eventDialogTitle").textContent = "Edit Event";

        $("eventGame").value = event.gameId;
        $("eventName").value = event.name;
        $("eventType").value = event.type;
        $("eventTimezone").value = event.timezone;
        $("eventDescription").value = event.description;

        $("eventStart").value = event.startLocal;
        $("eventEnd").value = event.endLocal;
        $("eventReset").value = event.reset;

        $("totalOpportunities").value = event.totalOpportunities;

        $("requiredCompletions").value = event.required;

        $("afterRequirement").value = event.afterRequirement;

        $("allowBackfill").checked = event.allowBackfill;

        currentCover = event.cover || "";
        updateCoverPreview();

        $("dailyRewardList").replaceChildren();
        $("finalRewardList").replaceChildren();

        event.dailyRewards.forEach(reward => {
            addRewardRow($("dailyRewardList"), reward);
        });

        event.finalRewards.forEach(reward => {
            addRewardRow($("finalRewardList"), reward);
        });

        formMessage("");
        updateSummary();

        dialog.showModal();
    }

    /* SAVE EVENT */

    form.addEventListener("submit", event => {
        event.preventDefault();

        if (coverLoading) return;

        try {
            const existing = events.find(
                item => item.id === $("eventId").value
            );

            const gameId = $("eventGame").value;
            const name = $("eventName").value.trim();

            if (!getGame(gameId)) {
                throw new Error("Please select an existing game.");
            }

            if (!name) {
                throw new Error("Please enter an event name.");
            }

            const schedule = readSchedule();

            const dailyRewards = readRewards(
                $("dailyRewardList")
            );

            const finalRewards = readRewards(
                $("finalRewardList")
            );

            const nextEvent = {
                id: existing?.id || crypto.randomUUID(),
                gameId, name,
                description: $("eventDescription").value.trim(),
                cover: currentCover,
                ...schedule,
                dailyRewards,
                finalRewards,

                allowBackfill: $("allowBackfill").checked,
                afterRequirement: $("afterRequirement").value,

                records: existing?.records || {},
                claimedAt: existing?.claimedAt || null,
                archived: existing?.archived || false,

                createdAt: existing?.createdAt ||
                    new Date().toISOString(),

                updatedAt: new Date().toISOString()
            };

            // Protect existing completion and reward history.
            if (existing &&
                (Object.keys(existing.records).length ||
                    existing.claimedAt ||
                    Date.now() >= existing.startAt)) {

                const protectedFields = [
                    "gameId", "type", "timezone", "startAt", "endAt", "reset", "required", "totalOpportunities", "dailyRewards", "finalRewards"
                ];

                const changed = protectedFields.some(key =>
                    JSON.stringify(existing[key]) !==
                    JSON.stringify(nextEvent[key])
                );

                if (changed) {
                    throw new Error(
                        "Schedule and reward rules cannot be changed " +
                        "after an event has started or has recorded progress."
                    );
                }
            }

            const nextEvents = existing
                ? events.map(item =>
                    item.id === existing.id ? nextEvent : item
                )
                : [...events, nextEvent];

            if (!saveEvents(nextEvents)) return;

            dialog.close();

            $("searchEvents").value = "";
            $("filterGame").value = "all";
            $("filterStatus").value = "all";

            renderEvents();
            status("Event saved successfully.");

        } catch (error) {
            formMessage(error.message);
        }
    });

    /* COMPLETE OR BACKFILL AN OPPORTUNITY */

    function canEditSlot(event, slot, now = Date.now()) {
        return !event.archived &&
            !event.claimedAt &&
            now >= slot.start &&
            (now < slot.end || event.allowBackfill);
    }

    function canComplete(event, slot, now = Date.now()) {
        return canEditSlot(event, slot, now) &&
            !event.records[slot.id]?.completedAt;
    }

    function setSlotStatus(eventId, slotId, state) {
        const event = events.find(e => e.id === eventId);
        const slot = event?.slots.find(s => s.id === slotId);

        if (!slot || !canEditSlot(event, slot)) return;

        const records = { ...event.records };
        const now = new Date().toISOString();

        if (state === "completed") {
            records[slotId] = {
                status: "completed",
                completedAt: now,
                backfilled: Date.now() >= slot.end
            };
        } else if (state === "missed") {
            records[slotId] = {
                status: "missed",
                updatedAt: now
            };
        } else {
            delete records[slotId];
        }

        updateEvent({
            ...event,
            records
        });
    }

    function completeSlot(eventId, slotId) {
        setSlotStatus(eventId, slotId, "completed");
    }

    function toggleSlot(eventId, slotId) {
        const event = events.find(e => e.id === eventId);
        if (!event) return;

        const record = event.records[slotId];
        const next = record?.completedAt
            ? "missed"
            : record?.status === "missed"
                ? "pending"
                : "completed";

        setSlotStatus(eventId, slotId, next);
    }


    /* MANUAL FINAL REWARD CLAIM */

    function claimReward(id) {
        const event = events.find(e => e.id === id);

        if (!event || event.archived || event.claimedAt) return;

        if (!R.calculate(event).unlocked ||
            !event.finalRewards.length) return;

        if (!confirm("Confirm final reward received?")) return;

        if (updateEvent({
            ...event,
            claimedAt: new Date().toISOString()
        })) {
            status("Final reward recorded.");
        }
    }

    /* ARCHIVE AND DELETE */

    function toggleArchive(id) {
        const event = events.find(e => e.id === id);

        if (!event) return;

        if (!event.archived && Date.now() < event.endAt) {
            status("Only ended events can be archived.");
            return;
        }

        updateEvent({
            ...event,
            archived: !event.archived
        });
    }

    function deleteEvent(id) {
        const event = events.find(e => e.id === id);

        if (!event) return;

        if (!confirm(
            `Delete "${event.name}" and its reward history?`
        )) return;

        if (saveEvents(events.filter(e => e.id !== id))) {
            renderEvents();
            status("Event deleted.");
        }
    }

    /* REWARD TABLE */

    function createRewardTable(result) {
        const table = element("table", "ev-reward-table");

        const head = element("thead");
        const heading = element("tr");

        ["Reward", "Earned", "Missed"].forEach(label => {
            heading.append(element("th", "", label));
        });

        head.append(heading);

        const body = element("tbody");

        result.dailyRewards.forEach(reward => {
            const row = element("tr");

            row.append(
                element("td", "", reward.name),
                element("td", "ev-earned",
                    reward.earned.toLocaleString()),
                element("td", "ev-missed",
                    reward.missed.toLocaleString())
            );
            body.append(row);
        });
        table.append(head, body);
        return table;
    }

    /* CREATE EVENT CARD */

    function createEventCard(event) {
        const result = R.calculate(event);
        const game = getGame(event.gameId);

        const card = element("article", "ev-card");

        // Event cover is independent of the game cover.
        const cover = element("div", "ev-cover");

        if (/^#[0-9a-f]{6}$/i.test(game?.color || "")) {
            cover.style.setProperty("--event-color", game.color);
        }

        if (validCover(event.cover)) {
            const image = element("img");
            image.src = event.cover;
            image.alt = event.name + " cover";
            image.loading = "lazy";
            cover.append(image);
        } else {
            cover.textContent = "🎮";
        }

        const content = element("div", "ev-card-content");

        // Heading and status.
        const heading = element("div", "ev-card-heading");
        const title = element("div");

        title.append(
            element("h2", "", event.name),
            element("p", "ev-help",
                `${game?.name || "Unknown Game"} · ` +
                typeNames[event.type])
        );

        heading.append(
            title,
            element("span",
                `ev-status ${result.status}`,
                result.status.toUpperCase())
        );

        content.append(heading);

        if (event.description) {
            content.append(
                element("p", "", event.description)
            );
        }

        // Countdown.
        const timer = element("div", "ev-countdown");

        timer.dataset.eventId = event.id;
        content.append(timer);

        content.append(
            element("p", "ev-help",
                `${event.startLocal.replace("T", " ")} — ` +
                `${event.endLocal.replace("T", " ")} ` +
                `(${event.timezone})`)
        );

        // Completion progress.
        const progressLabel = event.type === "consecutive"
            ? "Longest Streak" : "Completion Progress";

        content.append(
            element("strong", "",
                `${progressLabel}: ${result.progress} / ${event.required}`)
        );

        const track = element("div", "ev-progress-track");
        const bar = element("div", "ev-progress-bar");

        bar.style.width = result.percentage + "%";

        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-label", progressLabel);
        track.setAttribute("aria-valuemin", "0");
        track.setAttribute("aria-valuemax", "100");
        track.setAttribute(
            "aria-valuenow",
            String(Math.round(result.percentage))
        );

        track.append(bar);
        content.append(track);

        content.append(
            element("p", "ev-help",
                `${result.completed} completed · ` +
                `${result.missed} missed · ` +
                `${result.remaining} remaining`)
        );

        // Daily completion buttons.

        const legend = element(
            "p",
            "ev-help",
            "✓ Completed · × Missed · — Pending"
        );

        content.append(legend);

        const days = element("div", "ev-days");

        event.slots.forEach((slot, index) => {
            const state = result.states[index];

            const symbol = state === "completed"
                ? " ✓"
                : state === "missed"
                    ? " ×"
                    : " —";

            const dayButton = button(
                slot.label + symbol,
                () => toggleSlot(event.id, slot.id),
                `ev-day ${state}`
            );

            dayButton.disabled = !canEditSlot(event, slot);

            dayButton.title = `${slot.label} — ${state}`;

            days.append(dayButton);
        });

        content.append(days);

        content.append(
            element(
                "p",
                "ev-help",
                "Click an available day to change its status."
            )
        );


        // Rewards per completion.
        if (event.dailyRewards.length) {
            content.append(
                element("strong", "", "Completion Rewards"),
                createRewardTable(result)
            );
        }

        // Final bonus rewards.
        if (event.finalRewards.length) {
            const finalBox = element("div", "ev-final-reward");

            finalBox.append(
                element("strong", "", "Final Bonus Rewards")
            );

            event.finalRewards.forEach(reward => {
                finalBox.append(
                    element("p", "",
                        `${reward.amount.toLocaleString()} ${reward.name}`)
                );
            });

            let message;

            if (event.claimedAt) {
                message = "Final reward claimed.";

            } else if (result.unlocked) {
                message =
                    "Congratulations! Your final reward is ready to claim.";

            } else if (event.type === "consecutive") {
                message =
                    `Reach a streak of ${event.required} days. ` +
                    `Longest streak: ${result.longestStreak}.`;

            } else if (!result.achievable) {
                message = event.allowBackfill
                    ? "Record eligible past completions to reach the requirement."
                    : "Not enough remaining opportunities to unlock the final reward.";

            } else {
                message =
                    `Complete ${result.needed} more day(s). ` +
                    `You can miss up to ${result.allowedMisses} more day(s).`;
            }


            finalBox.append(
                element("p", "ev-help", message)
            );

            const claim = button(
                event.claimedAt
                    ? "Reward Claimed"
                    : result.unlocked
                        ? "Claim Final Reward"
                        : "Final Reward Locked",
                () => claimReward(event.id),
                "ev-primary"
            );

            claim.disabled =
                !result.unlocked ||
                Boolean(event.claimedAt) ||
                event.archived;

            finalBox.append(claim);
            content.append(finalBox);
        }

        // Complete the current opportunity.
        const currentSlot = event.slots.find(
            (slot, index) => result.states[index] === "current"
        );

        const complete = button(
            R.isDaily(event.type)
                ? "Complete Today's Quest"
                : "Record Completion",

            () => {
                if (currentSlot) {
                    completeSlot(event.id, currentSlot.id);
                }
            },
            "ev-primary"
        );

        complete.disabled =
            !currentSlot ||
            event.archived ||
            Boolean(event.claimedAt);
        content.append(complete);

        // In-site reminder.
        if (!event.archived &&
            result.status === "active" &&
            currentSlot &&
            !(result.unlocked &&
                event.afterRequirement === "stop-reminders")) {

            content.append(
                element("p", "ev-help",
                    "Reminder: You have an available completion.")
            );
        }

        // Card actions.
        const actions = element("div", "ev-actions");

        const edit = button(
            "Edit", () => editEvent(event.id)
        );

        edit.disabled = event.archived;

        const archive = button(
            event.archived ? "Restore" : "Archive",
            () => toggleArchive(event.id)
        );

        archive.disabled = !event.archived && Date.now() < event.endAt;

        actions.append(
            edit, archive,
            button("Delete",
                () => deleteEvent(event.id),
                "ev-delete")
        );
        content.append(actions);
        card.append(cover, content);
        return card;
    }

    /* STATISTICS */

    function updateStatistics() {
        const now = Date.now();
        const visible = events.filter(e => !e.archived);

        const active = visible.filter(e =>
            e.startAt <= now && now < e.endAt
        );

        $("activeEvents").textContent = active.length;

        $("readyRewards").textContent = visible.filter(e =>
            R.calculate(e, now).unlocked &&
            !e.claimedAt &&
            e.finalRewards.length
        ).length;

        $("endingSoon").textContent = active.filter(e =>
            e.endAt - now <= 86400000
        ).length;
    }
    /* RENDER EVENTS */

    function renderEvents() {
        const search = $("searchEvents").value
            .trim().toLowerCase();

        const gameFilter = $("filterGame").value;
        const statusFilter = $("filterStatus").value;

        const filtered = events.filter(event => {
            const result = R.calculate(event);
            const game = getGame(event.gameId);

            const searchable = `${event.name} ${game?.name || ""}`.toLowerCase();

            const matchesSearch = searchable.includes(search);

            const matchesGame = gameFilter === "all" || event.gameId === gameFilter;

            const matchesStatus = statusFilter === "all"
                ? !event.archived : result.status === statusFilter;

            return matchesSearch &&
                matchesGame &&
                matchesStatus;
        });

        filtered.sort((a, b) => a.endAt - b.endAt);

        grid.replaceChildren();

        if (!filtered.length) {
            grid.append(
                element("div", "ev-empty",
                    "No events found. Create your next adventure!")
            );
        }

        filtered.forEach(event => {
            grid.append(createEventCard(event));
        });

        updateStatistics();
        updateCountdowns();

        lastSignature = getSignature();
    }

    /* REAL-TIME COUNTDOWN */

    function updateCountdowns() {
        const now = Date.now();

        document.querySelectorAll(".ev-countdown").forEach(timer => {
            const e = events.find(
                item => item.id === timer.dataset.eventId
            );

            if (!e) return;

            timer.textContent = now < e.startAt
                ? "Starts in " + R.countdown(e.startAt, now)
                : now < e.endAt
                    ? "Ends in " + R.countdown(e.endAt, now)
                    : "Event Ended";
        });
    }
    // Re-render when a reset boundary or event status changes.
    function getSignature() {
        return JSON.stringify(events.map(event => {
            const result = R.calculate(event);

            return [
                event.id, result.status, result.states
            ];
        }));
    }
    let lastSignature = "";

    /* EVENT LISTENERS */

    $("createEventButton").addEventListener(
        "click", openCreateEvent
    );

    $("closeEventDialog").addEventListener(
        "click", () => dialog.close()
    );

    $("cancelEventButton").addEventListener(
        "click", () => dialog.close()
    );

    dialog.addEventListener("close", cancelCoverRequest);

    $("searchEvents").addEventListener(
        "input", renderEvents
    );

    $("filterGame").addEventListener(
        "change", renderEvents
    );

    $("filterStatus").addEventListener(
        "change", renderEvents
    );

    /* Function was not initialized */

    function loadData() {
        try {
            const savedGames = JSON.parse(
                localStorage.getItem(GAME_KEY) || "[]"
            );

            if (!Array.isArray(savedGames)) {
                throw new Error("Invalid game storage.");
            }

            games = savedGames.filter(game =>
                game &&
                typeof game.id === "string" &&
                typeof game.name === "string"
            );

            events = R.loadEvents();
            storageAvailable = true;

            return true;
        } catch (error) {
            games = [];
            events = [];
            storageAvailable = false;

            status("Unable to load saved games and events.");
            console.error(error);

            return false;
        }
    }

    /* Function was not initialized */

    function saveEvents(nextEvents) {
        try {
            localStorage.setItem(EVENT_KEY, JSON.stringify(nextEvents));
            events = nextEvents;

            return true;
        } catch (error) {
            status("Unable to save events. Browser storage may be full.");
            console.error(error);

            return false;
        }
    }

    /* Function was not defined */
    function updateEvent(updatedEvent) {
        const nextEvents = events.map(item =>
            item.id === updatedEvent.id ? updatedEvent : item
        );

        if (!saveEvents(nextEvents)) return false;

        renderEvents();
        return true;
    }



    /* INITIALIZATION */

    if (!loadData()) {
        $("createEventButton").disabled = true;
        return;
    }

    populateGames();

    const params = new URLSearchParams(window.location.search);
    const selectedGame = params.get("gameId");

    if (selectedGame && getGame(selectedGame)) {
        $("filterGame").value = selectedGame;
    }

    renderEvents();

    setInterval(() => {
        const signature = getSignature();
        if (signature !== lastSignature) {
            renderEvents();
        } else {
            updateCountdowns();
            updateStatistics();
        }
    }, 1000);

    // Refresh data when another browser tab changes storage.
    window.addEventListener("storage", event => {
        if (event.key === EVENT_KEY || event.key === GAME_KEY) {
            if (!dialog.open) {
                const previousFilter = $("filterGame").value;

                if (!loadData()) return;
                populateGames();

                if (getGame(previousFilter)) {
                    $("filterGame").value = previousFilter;
                }
                renderEvents();
            } else {
                status("Data changed in another tab. Reopen this page before saving.");
                $("saveEventButton").disabled = true;
            }
        }
    });
    console.log("TaskQuest Game Event Management is running.");
})();
