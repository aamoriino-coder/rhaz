// Windows portable release
window.RHAZ_DOWNLOAD_URL = "https://github.com/aamoriino-coder/rhaz/releases/download/v1.1.0/Rhaz-Windows-Portable.exe";
document.addEventListener("DOMContentLoaded", () => {
  const link = document.getElementById("download");
  link.href = window.RHAZ_DOWNLOAD_URL;
  link.removeAttribute("download");
});
