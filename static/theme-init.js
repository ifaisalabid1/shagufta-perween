// Applies the saved/preferred colour scheme before first paint (avoids a light flash).
// Loaded as an external file so the Content-Security-Policy needs no inline-script hash.
(function () {
  try {
    var saved = localStorage.getItem("studyhub-theme");
    var isDark =
      saved === "dark" ||
      (saved !== "light" &&
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", Boolean(isDark));
  } catch {
    // Ignore storage access failures in private browsing contexts
  }
})();
