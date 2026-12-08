window.EventRewards = (() => {
    const EVENT_KEY = "taskquest-events-v1";
    const DAY = 86400000;

    // 1. Event types
    const isDaily = type =>
        ["daily-login", "daily-quest", "consecutive"].includes(type);

    // 2. Time zone conversion
    function fixedOffset(zone) {
        if (zone === "UTC") return 0;

        const m = /^UTC([+-])(\d{2}):(\d{2})$/.exec(zone);

        return m
            ? (m[1] === "-" ? -1 : 1) *
            (Number(m[2]) * 60 + Number(m[3]))
            : null;
    }

    function localParts(time, zone) {
        const offset = fixedOffset(zone);

        if (offset !== null) {
            return new Date(time + offset * 60000)
                .toISOString().slice(0, 16);
        }

        const parts = new Intl.DateTimeFormat("en-GB", {
            timeZone: zone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23"
        }).formatToParts(new Date(time));

        const p = Object.fromEntries(
            parts.map(x => [x.type, x.value])
        );
        return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
    }

    function toTimestamp(value, zone) {
        const target = Date.parse(value + ":00Z");
        if (!Number.isFinite(target)) throw Error("Invalid date.");

        const offset = fixedOffset(zone);
        if (offset !== null) return target - offset * 60000;

        const candidates = [];

        for (let h = -36; h <= 36; h += 6) {
            const sample = target + h * 3600000;
            const wall = Date.parse(localParts(sample, zone) + ":00Z");
            const time = target - (wall - sample);

            if (localParts(time, zone) === value) candidates.push(time);
        }
        if (!candidates.length) throw Error("Invalid local time.");
        return Math.min(...candidates);
    }
    function addDate(date, days) {
        return new Date(Date.parse(date + "T00:00:00Z") + days * DAY)
            .toISOString().slice(0, 10);
    }

    // 3. Generate completion opportunities
    function buildSlots(e) {
        if (!isDaily(e.type)) {
            return Array.from({
                length: e.type === "one-time" ? 1 : e.totalOpportunities
            }, (_, i) => ({
                id: `attempt-${i + 1}`,
                label: `#${i + 1}`,
                start: e.startAt,
                end: e.endAt
            }));
        }
        const slots = [];
        let date = addDate(localParts(e.startAt, e.timezone).slice(0, 10), -1);
        const last = localParts(e.endAt, e.timezone).slice(0, 10);

        while (date <= last) {
            const next = addDate(date, 1);
            const start = Math.max(e.startAt,
                toTimestamp(`${date}T${e.reset}`, e.timezone));

            const end = Math.min(e.endAt,
                toTimestamp(`${next}T${e.reset}`, e.timezone));

            if (start < end) {
                slots.push({
                    id: date,
                    label: `Day ${slots.length + 1}`,
                    start,
                    end
                });
            }
            if (slots.length > 365) throw Error("Maximum 365 opportunities.");
            date = next;
        }
        return slots;
    }

    // 4. Calculate progress and rewards
    function calculate(e, now = Date.now()) {
        const states = e.slots.map(s => {
            const record = e.records[s.id];

            if (record?.status === "missed") return "missed";
            if (record?.completedAt) return "completed";

            if (now >= s.end) return "missed";
            if (now < s.start) return "upcoming";

            return "current";
        });

        const completed = states.filter(s => s === "completed").length;
        const missed = states.filter(s => s === "missed").length;
        const remaining = states.length - completed - missed;

        let streak = 0, longestStreak = 0;

        states.forEach(s => {
            streak = s === "completed" ? streak + 1 : 0;
            longestStreak = Math.max(longestStreak, streak);
        });

        const progress = e.type === "consecutive"
            ? longestStreak : completed;
        const unlocked = progress >= e.required;
        const needed = Math.max(0, e.required - progress);

        const possibleStreak = states.join(",")
            .split("missed")
            .reduce((max, part) => {
                const count = part.split(",").filter(Boolean).length;
                return Math.max(max, count);
            }, 0);

        const achievable = e.type === "consecutive"
            ? possibleStreak >= e.required
            : completed + remaining >= e.required;

        const allowedMisses = Math.max(0, remaining - needed);

        const status = e.archived ? "archived" :
            now < e.startAt ? "upcoming" :
                now < e.endAt ? "active" :
                    unlocked ? "completed" : "expired";

        return {
            states, completed, missed, remaining,
            longestStreak, progress, unlocked, status,
            needed,
            achievable,
            allowedMisses,
            percentage: Math.min(100, progress / e.required * 100),

            dailyRewards: e.dailyRewards.map(r => ({
                name: r.name,
                earned: r.amount * completed,
                missed: r.amount * missed
            }))
        };
    }

    // 5. Countdown
    function countdown(target, now = Date.now()) {
        const s = Math.max(0, Math.floor((target - now) / 1000));

        return `${Math.floor(s / 86400)}d ` +
            `${Math.floor(s / 3600) % 24}h ` +
            `${Math.floor(s / 60) % 60}m ${s % 60}s`;
    }

    // 6. LocalStorage
    function loadEvents() {
        const events = JSON.parse(localStorage.getItem(EVENT_KEY) || "[]");
        if (!Array.isArray(events)) throw Error("Invalid event storage.");
        return events;
    }

    // 7. Reward history
    function history(events = loadEvents(), now = Date.now()) {
        const rows = [];

        events.forEach(e => {
            function addRewards(rewards, key, earned, date, final = false) {
                rewards.forEach((r, i) => rows.push({
                    id: `${e.id}:${key}:${i}`,
                    sourceType: "game-event",
                    eventId: e.id,
                    gameId: e.gameId,
                    source: e.name + (final ? " — Final Reward" : ""),
                    rewardName: r.name,
                    amount: r.amount,
                    status: earned ? "earned" : "missed",
                    date
                }));
            }
            e.slots.forEach(s => {
                const record = e.records[s.id];
                const earned = Boolean(record?.completedAt);
                const missed =
                    record?.status === "missed" ||
                    (!earned && now >= s.end);

                if (earned || missed) {
                    addRewards(
                        e.dailyRewards,
                        s.id,
                        earned,
                        record?.completedAt ||
                        record?.updatedAt ||
                        new Date(s.end).toISOString()
                    );
                }
            });

            if (e.claimedAt || (now >= e.endAt && !calculate(e, now).unlocked)) {
                addRewards(
                    e.finalRewards, "final", Boolean(e.claimedAt),
                    e.claimedAt || new Date(e.endAt).toISOString(), true
                );
            }
        });
        return rows.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    }

    // 8. Total earned rewards
    function totals(rows = history()) {
        const result = new Map();

        rows.filter(r => r.status === "earned").forEach(r => {
            const key = JSON.stringify([
                r.gameId, r.rewardName.trim().toLowerCase()
            ]);

            if (!result.has(key)) {
                result.set(key, {
                    gameId: r.gameId,
                    rewardName: r.rewardName,
                    amount: 0
                });
            }
            result.get(key).amount += r.amount;
        });
        return [...result.values()];
    }

    return {
        EVENT_KEY, isDaily, localParts, toTimestamp,
        buildSlots, calculate, countdown, loadEvents, history, totals
    };
})();
