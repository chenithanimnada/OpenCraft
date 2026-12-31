(() => {
  const DEMO_SERVER = "https://opencraft.chenithaheremail.workers.dev";
  const STORAGE_KEY = "opencraft.desktop.server-url";
  const form = document.getElementById("connect-form");
  const input = document.getElementById("server-url");
  const button = document.getElementById("connect-button");
  const status = document.getElementById("status");
  const demoButton = document.getElementById("demo-button");

  const saved = localStorage.getItem(STORAGE_KEY);
  input.value = saved || "";

  function validateServer(raw) {
    let parsed;
    try { parsed = new URL(raw.trim()); } catch { throw new Error("Enter a valid server URL, including https://."); }
    const localDevelopment = parsed.protocol === "http:" && ["localhost", "127.0.0.1", "10.0.2.2"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !localDevelopment) {
      throw new Error("For security, OpenCraft servers must use HTTPS. HTTP is allowed only for localhost testing.");
    }
    if (!parsed.hostname || parsed.username || parsed.password) throw new Error("Enter a server address without embedded credentials.");
    parsed.hash = "";
    parsed.search = "";
    return parsed.toString().replace(/\/+$/, "");
  }

  async function checkAndOpen(raw) {
    status.className = "status";
    status.textContent = "Checking your server…";
    button.disabled = true;
    try {
      const server = validateServer(raw);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      let reachable = true;
      try {
        // Opaque health check: the client checks host reachability without reading server data.
        await fetch(new URL("/health", server).toString(), {
          method: "GET", mode: "no-cors", cache: "no-store", signal: controller.signal
        });
      } catch {
        reachable = false;
      } finally {
        clearTimeout(timer);
      }
      localStorage.setItem(STORAGE_KEY, server);
      status.textContent = reachable ? "Opening OpenCraft…" : "Could not verify the connection. Opening the server anyway…";
      window.location.assign(server);
    } catch (error) {
      status.className = "status error";
      status.textContent = error.message || "Enter a valid server URL.";
    } finally {
      button.disabled = false;
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    void checkAndOpen(input.value);
  });
  demoButton.addEventListener("click", () => {
    input.value = DEMO_SERVER;
    void checkAndOpen(DEMO_SERVER);
  });
  if (saved) {
    status.textContent = "Saved server: " + saved + ". Connect to continue or use the native app menu to change servers.";
  }
})();
