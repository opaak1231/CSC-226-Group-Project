/* =========================================
   SHARED THEME CONTROLLER
   ========================================= */

(() => {
    const key = "taskquest-theme";
    const themes = ["system", "light", "dark"];
    const button = document.getElementById("themeToggle");

    let theme = "system";

    try {
        const saved = localStorage.getItem(key);
        if (themes.includes(saved)) theme = saved;
    } catch { }

    function applyTheme() {
        const root = document.documentElement;

        if (theme === "system") {
            root.removeAttribute("data-theme");
        } else {
            root.dataset.theme = theme;
        }

        if (button) {
            button.textContent =
                "Theme: " + theme[0].toUpperCase() + theme.slice(1);
        }
    }

    button?.addEventListener("click", () => {
        theme = themes[(themes.indexOf(theme) + 1) % themes.length];

        try {
            localStorage.setItem(key, theme);
        } catch { }

        applyTheme();
    });
    applyTheme();
})();
