/* Portfolio Theme Switcher (Light Aurora Pastel <-> Dark Midnight Plum) */
(function () {
    const STORAGE_KEY = "portfolio-theme";
    const root = document.documentElement;

    function getTheme() {
        return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    }

    function updateButtons(theme) {
        const isDark = theme === "dark";
        document.querySelectorAll(".theme-toggle-btn").forEach((btn) => {
            btn.setAttribute("aria-pressed", String(isDark));
            btn.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
            btn.setAttribute("title", isDark ? "Switch to light theme" : "Switch to dark theme");
            const moon = btn.querySelector(".icon-moon");
            const sun = btn.querySelector(".icon-sun");
            if (moon) moon.style.display = isDark ? "none" : "block";
            if (sun) sun.style.display = isDark ? "block" : "none";
        });
    }

    function applyTheme(theme) {
        const next = theme === "dark" ? "dark" : "light";
        if (next === "dark") {
            root.setAttribute("data-theme", "dark");
        } else {
            root.removeAttribute("data-theme");
        }
        try {
            localStorage.setItem(STORAGE_KEY, next);
        } catch (_) {}
        updateButtons(next);
        window.dispatchEvent(new CustomEvent("portfolio-theme-change", { detail: { theme: next } }));
    }

    window.togglePortfolioTheme = function () {
        applyTheme(getTheme() === "dark" ? "light" : "dark");
    };

    document.addEventListener("DOMContentLoaded", () => {
        updateButtons(getTheme());
        document.querySelectorAll(".theme-toggle-btn").forEach((btn) => {
            btn.addEventListener("click", window.togglePortfolioTheme);
        });
    });
})();
