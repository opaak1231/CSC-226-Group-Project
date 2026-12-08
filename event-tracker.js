
(() => {
    const R = window.EventRewards;
    const tracker = document.getElementById("eventTracker");

    if (!R || !tracker) return;

    function updateTracker() {
        const events = R.loadEvents();
        const now = Date.now();

        // Show active events
        const activeEvents = events.filter(event =>
            !event.archived &&
            now >= event.startAt &&
            now < event.endAt
        );

       if (activeEvents.length === 0) {
    tracker.innerHTML = `
        <div class="tracker-card">
            <h3>No Active Events</h3>
            <p>Time remaining: --</p>

            <div class="tracker-bar">
                <div class="tracker-fill" style="width: 0%"></div>
            </div>

            <p>0% completed</p>
        </div>
    `;
    return;
}
        tracker.innerHTML = activeEvents.map(event => {
            const totalTime = event.endAt - event.startAt;
            const elapsedTime = now - event.startAt;

            const progress = Math.min(
                100,
                Math.max(0, (elapsedTime / totalTime) * 100)
            );

            const timeLeft = R.countdown(event.endAt, now);

            return `
                <div class="tracker-card">
                    <h3>${event.name}</h3>

                    <p>Time remaining: ${timeLeft}</p>

                    <div class="tracker-bar">
                        <div class="tracker-fill"
                            style="width: ${progress}%">
                        </div>
                    </div>

                    <p>${progress.toFixed(1)}% of event time passed</p>
                </div>
            `;
        }).join("");
    }

    updateTracker();
    setInterval(updateTracker, 1000);
})();
