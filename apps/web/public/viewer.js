async function request(action, fields = {}) {
  const res = await fetch("/api/viewer", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...fields }), keepalive: action === "save",
    signal: AbortSignal.timeout(action === "load" ? 2500 : 10000),
  });
  if (res.status === 429) throw new Error("Too many attempts. Please wait before trying again.");
  if (res.status === 404 && action === "load") return null;
  if (!res.ok) throw new Error(res.status === 409
    ? action === "save" ? "Profile changed elsewhere. Reload to use the latest version." : "Username unavailable."
    : res.status === 401 ? "Check your username and password." : "Account service unavailable. Try again.",
    { cause: res.status });
  return res.json();
}

export async function connect() {
  const account = await request("load");
  const queue = new Map();
  const failures = new Map();
  function warning() {
    return [...failures].map(([profile, conflict]) =>
      `Profile ${profile.slot + 1} not synced. ${conflict ? "Profile changed elsewhere." : "Connection failed."}`
    ).join(" ");
  }
  function showWarning() {
    const message = warning();
    const label = document.querySelector("#accountStatus");
    if (label) label.textContent = message;
    let banner = document.getElementById("syncWarning");
    if (!message) {
      banner?.remove();
      return;
    }
    if (!banner) {
      banner = document.createElement("button");
      banner.id = "syncWarning";
      document.body.append(banner);
    }
    const retryable = [...failures].filter(([, conflict]) => !conflict);
    banner.textContent = message + (retryable.length ? " Retry" : " Reload");
    banner.onclick = async () => {
      if (retryable.length) {
        for (const [profile] of retryable) save(profile);
      } else {
        await flush();
        if (confirm("Reload and discard unsynced changes?")) location.reload();
      }
    };
  }
  async function flush() {
    while (queue.size) await Promise.all([...queue.values()].map(job => job.promise));
  }
  function save(profile) {
    if (failures.get(profile)) return;
    const prior = queue.get(profile);
    if (prior) { prior.pending = true; return; }
    const job = { pending: true };
    queue.set(profile, job);
    job.promise = Promise.resolve().then(async () => {
      try {
        while (job.pending) {
          job.pending = false;
          const send = () => request("save", {username: account.username, slot:profile.slot,revision:profile.revision,state:profile.state});
          let result;
          try {
            result = await send();
          } catch (error) {
            if (error.cause < 500) throw error;
            // Keep the same revision on retry so an ambiguous timeout cannot overwrite a newer save.
            await new Promise(resolve => setTimeout(resolve, 500));
            job.pending = false;
            result = await send();
          }
          profile.revision = result.revision;
          if (failures.delete(profile)) showWarning();
        }
      } catch (error) {
        failures.set(profile, error.cause === 409);
        showWarning();
      } finally {
        queue.delete(profile);
      }
    });
  }
  return {
    signedIn: !!account,
    history(slot) { return account?.profiles[slot].history ?? []; },
    read(slot, key, fallback) {
      return account.profiles[slot].state[key] ?? fallback;
    },
    write(slot, key, value) {
      const profile = account.profiles[slot];
      profile.state[key] = structuredClone(value);
      save(profile);
    },
    mount(container) {
      const form = document.createElement("form");
      form.className = "accountForm";
      form.innerHTML = account
        ? '<span></span><button value="logout">Sign out</button>'
        : `<h3>Sync across devices</h3>
          <label>Username<input name="username" autocomplete="username" pattern="[a-zA-Z0-9_]{3,24}" required></label>
          <label>Password<input name="password" type="password" autocomplete="current-password" minlength="12" maxlength="128" required></label>
          <small>Use 3–24 letters, digits or underscores and a password of 12 or more characters. Guest history stays on this device.</small>
          <button value="login">Sign in</button><button value="register">Create account</button>`;
      if (account) {
        form.querySelector("span").textContent = "Signed in as " + account.username;
        container.querySelector("p").textContent = "Each profile has its own synced list, preferences and viewing history.";
      }
      const status = document.createElement("p");
      status.id = "accountStatus";
      status.setAttribute("role", "status");
      status.textContent = warning();
      form.append(status);
      form.onsubmit = async (event) => {
        event.preventDefault();
        const action = event.submitter?.value || "login";
        const fields = Object.fromEntries(new FormData(form));
        for (const button of form.querySelectorAll("button")) button.disabled = true;
        status.textContent = "Connecting…";
        try {
          await flush();
          if (failures.size && !confirm("Sign out and discard unsynced changes?")) {
            status.textContent = warning();
            return;
          }
          await request(action, fields);
          const episode = new URLSearchParams(location.search).get("signin");
          if (action !== "logout" && episode && /^[a-z0-9-]{1,64}$/.test(episode)) location.replace("/watch/" + episode);
          else location.replace("/");
        } catch (error) {
          status.textContent = error.message;
        } finally {
          for (const button of form.querySelectorAll("button")) button.disabled = false;
        }
      };
      container.append(form);
    },
  };
}
