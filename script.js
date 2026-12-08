const byId = id => document.getElementById(id);

function normalize(text) {
  return text.toLowerCase().normalize("NFKD")
    .replace(/\p{Mark}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
}

function matches(query, text) {
  const words = normalize(query).split(" ");
  const haystack = normalize(text);
  return words.every(word => haystack.includes(word));
}

const intro = byId("intro");
const introButton = byId("intro-toggle");
const introStatus = byId("intro-status");

async function playIntro() {
  introButton.disabled = true;
  introStatus.textContent = "";
  try {
    if (!intro.getAttribute("src")) intro.src = intro.dataset.src;
    await intro.play();
    introButton.textContent = "Pause intro";
  } catch (error) {
    if (error.name !== "NotAllowedError") {
      intro.removeAttribute("src");
      intro.load();
      introStatus.textContent = "The intro video could not be played.";
    }
  } finally {
    introButton.disabled = false;
  }
}

introButton.hidden = false;
introButton.addEventListener("click", () => {
  if (intro.paused) {
    playIntro();
  } else {
    intro.pause();
    introButton.textContent = "Play intro";
  }
});
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) playIntro();

const title = byId("animatedTitle");
if (title && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const name = title.textContent;
  title.setAttribute("aria-label", name);
  title.replaceChildren(...Array.from(name, (character, index) => {
    const letter = document.createElement("span");
    letter.className = "char";
    letter.setAttribute("aria-hidden", "true");
    letter.style.animationDelay = index * 0.1 + "s";
    letter.textContent = character === " " ? "\u00a0" : character;
    return letter;
  }));
}

const feature = document.querySelector(".fade-section");
if (feature && "IntersectionObserver" in window &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    feature.classList.add("fade-in");
    observer.disconnect();
  }, { threshold: 0.1 });
  observer.observe(feature);
}

const groups = [...document.querySelectorAll("[data-group]")];
const profiles = [...document.querySelectorAll(".profile[tabindex]")];

function profileText(card) {
  return [card.querySelector(".card-content").textContent, card.dataset.featured, card.dataset.identity]
    .filter(Boolean).join(" ");
}

if (profiles.length) {
  const dialog = document.createElement("dialog");
  dialog.className = "profile-dialog";
  dialog.setAttribute("aria-labelledby", "profile-dialog-name");
  dialog.innerHTML = `
    <div class="profile-dialog-header">
      <h2 id="profile-dialog-name"></h2>
      <form method="dialog"><button type="submit" autofocus>Close</button></form>
    </div>
    <div class="profile-dialog-grid">
      <div class="profile-dialog-art"></div>
      <div>
        <p class="profile-dialog-summary"></p>
        <dl>
          <dt>Featured appearance</dt><dd class="profile-dialog-featured"></dd>
          <dt>Archive section</dt><dd class="profile-dialog-section"></dd>
          <dt class="profile-dialog-identity-label">Identity</dt><dd class="profile-dialog-identity"></dd>
        </dl>
        <p class="profile-dialog-related-label">Related profiles</p>
        <ul class="profile-dialog-related"></ul>
      </div>
    </div>`;
  document.body.append(dialog);
  let opener;

  function showProfile(card) {
    const name = card.querySelector("h3").textContent;
    const group = card.closest(".group");
    const art = card.querySelector(".portrait-frame, img").cloneNode(true);
    const image = art.matches("img") ? art : art.querySelector("img");
    image.loading = "eager";
    image.alt = name;
    dialog.querySelector("h2").textContent = name;
    dialog.querySelector(".profile-dialog-art").replaceChildren(art);
    dialog.querySelector(".profile-dialog-summary").textContent = card.querySelector(".card-content p").textContent;
    dialog.querySelector(".profile-dialog-featured").textContent = card.dataset.featured;
    dialog.querySelector(".profile-dialog-section").textContent = group.querySelector("h2").textContent;
    const identity = dialog.querySelector(".profile-dialog-identity");
    identity.textContent = card.dataset.identity || "";
    identity.hidden = dialog.querySelector(".profile-dialog-identity-label").hidden = !card.dataset.identity;

    const related = profiles.filter(other => other !== card);
    const sharedAppearance = related.filter(other => other.dataset.featured === card.dataset.featured);
    const sharedSection = related.filter(other => other.closest(".group") === group);
    const choices = [...new Set([...sharedAppearance, ...sharedSection])].slice(0, 4);
    const list = dialog.querySelector(".profile-dialog-related");
    dialog.querySelector(".profile-dialog-related-label").hidden = !choices.length;
    list.replaceChildren(...choices.map(other => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = other.querySelector("h3").textContent;
      button.addEventListener("click", () => showProfile(other));
      item.append(button);
      return item;
    }));
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("form button").focus();
    dialog.scrollTop = 0;
  }

  for (const card of profiles) {
    card.setAttribute("role", "button");
    card.setAttribute("aria-haspopup", "dialog");
    card.setAttribute("aria-label", card.querySelector("h3").textContent);
    card.addEventListener("click", () => {
      opener = card;
      showProfile(card);
    });
    card.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        card.click();
      }
    });
  }
  dialog.addEventListener("close", () => opener?.focus());

  // Search links open the result directly; ordinary section anchors still work as before.
  const requestedProfile = new URLSearchParams(location.search).get("profile");
  const selected = requestedProfile && byId(requestedProfile);
  if (selected && profiles.includes(selected)) {
    opener = selected;
    showProfile(selected);
  }
}

const form = byId("archive-search");
const query = byId("query");
const category = byId("category");
const searchStatus = byId("search-status");
form.hidden = false;

function filterProfiles() {
  let count = 0;
  for (const group of groups) {
    const groupName = group.querySelector("h2").textContent;
    let visible = 0;
    for (const card of group.querySelectorAll(".profile")) {
      card.hidden = Boolean(category.value && group.dataset.group !== category.value)
        || !matches(query.value, groupName + " " + profileText(card));
      if (!card.hidden) visible++;
    }
    group.hidden = visible === 0;
    count += visible;
  }
  searchStatus.textContent = count ? count + (count === 1 ? " profile" : " profiles") : "No matching profiles.";
}

const worlds = [...document.querySelectorAll("nav a:not([aria-current])")]
  .filter(link => link.getAttribute("href") !== "index.html");
const cachedCatalogs = new Map();

async function loadCatalog(link) {
  const url = link.getAttribute("href");
  if (cachedCatalogs.has(url)) return cachedCatalogs.get(url);
  const response = await fetch(url);
  if (!response.ok) throw new Error("Archive unavailable");
  const doc = new DOMParser().parseFromString(await response.text(), "text/html");
  const profiles = [...doc.querySelectorAll(".profile")].map(card => ({
    name: card.querySelector("h3").textContent,
    identity: card.dataset.identity || "",
    text: card.closest(".group").querySelector("h2").textContent + " " + profileText(card),
    url: url + "?profile=" + encodeURIComponent(card.id) + "#" + encodeURIComponent(card.id),
    world: link.textContent
  }));
  if (!profiles.length) throw new Error("Archive is empty");
  cachedCatalogs.set(url, profiles);
  return profiles;
}

if (category) {
  byId("profile-filters").hidden = false;
  query.addEventListener("input", filterProfiles);
  category.addEventListener("change", filterProfiles);
  form.addEventListener("submit", event => {
    event.preventDefault();
    filterProfiles();
  });
  filterProfiles();
} else {
  const results = byId("search-results");
  searchStatus.tabIndex = -1;
  form.setAttribute("aria-controls", results.id);
  let revision = 0;

  function relevance(term, profile) {
    const normalizedTerm = normalize(term);
    const compact = value => normalize(value).replaceAll(" ", "");
    if (normalize(profile.name) === normalizedTerm) return 4;
    if (compact(profile.name) === compact(term)) return 3;
    if (profile.identity && normalize(profile.identity) === normalizedTerm) return 2;
    if (matches(term, profile.name)) return 1;
    return 0;
  }
  query.addEventListener("input", () => {
    revision++;
    results.hidden = true;
    searchStatus.textContent = "";
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const request = ++revision;
    const term = query.value.trim();
    results.replaceChildren();
    results.hidden = true;
    if (!normalize(term)) {
      searchStatus.textContent = "Enter a character, team, or universe.";
      return;
    }
    searchStatus.textContent = "Searching the archives…";
    const catalogs = await Promise.allSettled(worlds.map(loadCatalog));
    if (request !== revision) return;
    const profiles = catalogs.flatMap(result => result.status === "fulfilled" ? result.value : []);
    const found = profiles
      .map(profile => ({ profile, rank: relevance(term, profile) }))
      .filter(({ profile, rank }) => rank || matches(term, profile.world + " " + profile.text))
      .sort((a, b) => b.rank - a.rank || a.profile.name.localeCompare(b.profile.name))
      .map(({ profile }) => profile);
    for (const profile of found) {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = profile.url;
      link.textContent = profile.name + " · " + profile.world;
      item.append(link);
      results.append(item);
    }
    const unavailable = catalogs.filter(result => result.status === "rejected").length;
    results.hidden = !found.length;
    const count = found.length ? found.length + (found.length === 1 ? " match." : " matches.") : "No matching profiles.";
    searchStatus.textContent = count + (unavailable
      ? " Some archives could not be loaded. Try again."
      : found.length ? "" : " Try a character’s name or team.");
    // Move to the result count only if the visitor is still using the search.
    // Their next Tab lands on the first result instead of traversing the video.
    if (form.contains(document.activeElement)) searchStatus.focus();
  });
}

const fridayToggle = byId("friday-toggle");
const fridayPanel = byId("friday-panel");
const fridayForm = byId("friday-form");
const chat = byId("chatbox");
const chatInput = byId("userInput");
const fridayStatus = byId("friday-status");
const volume = byId("volumeControl");
const canSpeak = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const mic = byId("mic");
const send = fridayForm.querySelector('[type="submit"]');
fridayToggle.hidden = false;
byId("voice-control").hidden = !canSpeak;
mic.hidden = !Recognition;

function toggleFriday(open) {
  fridayPanel.hidden = !open;
  fridayToggle.setAttribute("aria-expanded", String(open));
  if (open) {
    chatInput.focus();
  } else {
    if (canSpeak) speechSynthesis.cancel();
    fridayToggle.focus();
  }
}

fridayToggle.addEventListener("click", () => toggleFriday(fridayPanel.hidden));
fridayPanel.addEventListener("keydown", event => {
  if (event.key === "Escape") toggleFriday(false);
});

function appendMessage(text, source) {
  const message = document.createElement("p");
  message.textContent = text;
  if (text.startsWith("FRIDAY: ")) message.classList.add("ai-msg");
  if (source) {
    const link = document.createElement("a");
    link.href = source;
    link.textContent = "Wikipedia article";
    message.append(" ", link);
  }
  chat.append(message);
  chat.scrollTop = chat.scrollHeight;
}

fridayForm.addEventListener("submit", async event => {
  event.preventDefault();
  const term = chatInput.value.trim();
  if (!term || send.disabled) return;
  chatInput.value = "";
  appendMessage("You: " + term);
  send.disabled = true;
  fridayStatus.textContent = "Looking up " + term + "…";
  try {
    const localCard = [...document.querySelectorAll(".profile")].find(card =>
      normalize(card.querySelector("h3").textContent) === normalize(term)
    );
    let answer;
    let source;
    if (localCard) {
      answer = localCard.querySelector("p").textContent;
    } else {
      const route = "https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(term);
      const response = await fetch(route, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error("Summary unavailable");
      const data = await response.json();
      if (!data.extract) throw new Error("Missing summary");
      answer = data.extract;
      source = "https://en.wikipedia.org/wiki/" + encodeURIComponent(data.titles?.canonical || term);
    }
    appendMessage("FRIDAY: " + answer, source);
    if (canSpeak && !fridayPanel.hidden && Number(volume.value) > 0) {
      const utterance = new SpeechSynthesisUtterance(answer);
      utterance.volume = Number(volume.value);
      utterance.lang = "en-US";
      speechSynthesis.cancel();
      speechSynthesis.speak(utterance);
    }
  } catch {
    appendMessage("FRIDAY: I couldn’t load a summary. Try a full character name or try again later.");
  } finally {
    send.disabled = false;
    fridayStatus.textContent = "";
  }
});

if (Recognition) {
  const recognizer = new Recognition();
  recognizer.lang = "en-US";
  let speechError = false;
  recognizer.addEventListener("result", event => {
    chatInput.value = event.results[0][0].transcript;
    if (!fridayPanel.hidden) fridayForm.requestSubmit();
  });
  recognizer.addEventListener("error", () => {
    speechError = true;
    fridayStatus.textContent = "Microphone unavailable. You can still type your question.";
  });
  recognizer.addEventListener("end", () => {
    mic.disabled = false;
    if (!speechError && !send.disabled) fridayStatus.textContent = "";
  });
  mic.addEventListener("click", () => {
    speechError = false;
    try {
      recognizer.start();
      mic.disabled = true;
      fridayStatus.textContent = "Listening…";
    } catch {
      fridayStatus.textContent = "Microphone unavailable. You can still type your question.";
    }
  });
}
