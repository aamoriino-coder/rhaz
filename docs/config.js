document.addEventListener("DOMContentLoaded", () => {
  const copy = document.getElementById("copy-checksum");
  copy?.addEventListener("click", async () => {
    const value = document.getElementById("checksum-value").textContent.trim();
    try { await navigator.clipboard.writeText(value); copy.textContent = "Copied"; }
    catch { copy.textContent = "Copy unavailable"; }
    setTimeout(() => { copy.textContent = "Copy"; }, 2200);
  });
});
