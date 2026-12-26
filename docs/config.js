window.RHAZ_DOWNLOAD_URL = "https://github.com/aamoriino-coder/rhaz/releases/download/v1.1.0/Rhaz-Windows-Portable.exe";
document.addEventListener("DOMContentLoaded", () => {
  const windows = /Windows/i.test(navigator.userAgent);
  const primary = document.getElementById("primary-action");
  const windowsLink = document.getElementById("windows-action");
  if (windows) {
    primary.href = window.RHAZ_DOWNLOAD_URL;
    primary.innerHTML = 'Download Rhaz for Windows <span aria-hidden="true">↓</span>';
    windowsLink.hidden = true;
  } else {
    primary.href = "./app/";
    windowsLink.textContent = "Windows desktop version ↗";
  }
  const copy = document.getElementById("copy-checksum");
  copy?.addEventListener("click", async () => {
    const value = document.getElementById("checksum-value").textContent.trim();
    try { await navigator.clipboard.writeText(value); copy.textContent = "Copied"; }
    catch { copy.textContent = "Select the checksum above"; }
    setTimeout(() => { copy.textContent = "Copy checksum"; }, 2200);
  });
});
