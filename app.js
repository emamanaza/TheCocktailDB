const API_BASE = "https://www.thecocktaildb.com/api/json/v1/1";
const DEFAULT_QUERY = "a";
const MAX_GROUP_SIZE = 7;
const INSTRUCTION_LIMIT = 15;

// Inline SVG icons (no emoji)
const ICONS = {
  plus: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg>`,
  check: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`,
  info: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`,
  close: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`
};

// Application state
let currentDrinks = [];
let selectedGroup = [];
let activeModalDrink = null;

// DOM references
const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const resetSearchBtn = document.getElementById("resetSearchBtn");
const statusResetBtn = document.getElementById("statusResetBtn");
const brandReset = document.getElementById("brandReset");
const quickTagButtons = document.querySelectorAll(".quick-tag-btn");

const resultsEyebrow = document.getElementById("resultsEyebrow");
const resultsHeading = document.getElementById("resultsHeading");
const resultsCount = document.getElementById("resultsCount");
const loadingSpinner = document.getElementById("loadingSpinner");
const statusMessage = document.getElementById("statusMessage");
const statusTitle = document.getElementById("statusTitle");
const statusText = document.getElementById("statusText");
const drinkContainer = document.getElementById("drinkContainer");

const navGroupCount = document.getElementById("navGroupCount");
const totalDrinksCount = document.getElementById("totalDrinksCount");
const footerTotalCount = document.getElementById("footerTotalCount");
const capacityFill = document.getElementById("capacityFill");
const capacityPercent = document.getElementById("capacityPercent");
const groupAlert = document.getElementById("groupAlert");
const groupAlertText = document.getElementById("groupAlertText");
const groupAlertClose = document.getElementById("groupAlertClose");
const groupEmptyState = document.getElementById("groupEmptyState");
const groupListWrapper = document.getElementById("groupListWrapper");
const groupListBody = document.getElementById("groupListBody");
const remainingSlotsText = document.getElementById("remainingSlotsText");
const clearGroupBtn = document.getElementById("clearGroupBtn");

const drinkModalElement = document.getElementById("drinkDetailsModal");
const drinkModalBody = document.getElementById("drinkModalBody");
const drinkModalMeta = document.getElementById("drinkModalMeta");
const modalAddToGroupBtn = document.getElementById("modalAddToGroupBtn");
const drinkModal = new bootstrap.Modal(drinkModalElement);

// Helpers
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text == null ? "" : String(text);
  return div.innerHTML;
}

function truncateInstructions(text, limit = INSTRUCTION_LIMIT) {
  if (!text || typeof text !== "string") {
    return "No instructions";
  }
  const cleanText = text.trim();
  if (cleanText.length <= limit) {
    return cleanText;
  }
  return cleanText.slice(0, limit) + "...";
}

function isDrinkInGroup(drinkId) {
  return selectedGroup.some((item) => item.idDrink === drinkId);
}

function extractIngredients(drink) {
  const ingredients = [];
  for (let i = 1; i <= 15; i += 1) {
    const ingredient = drink[`strIngredient${i}`];
    const measure = drink[`strMeasure${i}`];
    if (ingredient && ingredient.trim() !== "") {
      const formattedMeasure = measure ? measure.trim() + " " : "";
      ingredients.push(formattedMeasure + ingredient.trim());
    }
  }
  return ingredients;
}

// UI State Helpers
function setLoading(isLoading) {
  if (isLoading) {
    loadingSpinner.classList.remove("d-none");
    drinkContainer.classList.add("d-none");
    statusMessage.classList.add("d-none");
  } else {
    loadingSpinner.classList.add("d-none");
    drinkContainer.classList.remove("d-none");
  }
}

function showStatusMessage(title, message) {
  drinkContainer.innerHTML = "";
  drinkContainer.classList.add("d-none");
  statusTitle.textContent = title;
  statusText.textContent = message;
  statusMessage.classList.remove("d-none");
  resultsCount.textContent = "0 drinks";
}

function showGroupAlert(message, type = "danger") {
  groupAlert.className = `alert alert-${type} alert-dismissible fade show py-2 px-3 small mb-3`;
  groupAlertText.textContent = message;
}

function hideGroupAlert() {
  groupAlert.classList.add("d-none");
}

// Fetch Drinks (Question 1 & 2)
async function fetchDrinks(query, isDefault = false) {
  setLoading(true);
  resultsEyebrow.textContent = isDefault ? "Collection" : "Search Results";
  resultsHeading.textContent = isDefault ? "Featured Drinks" : `"${query}"`;

  if (isDefault) {
    resetSearchBtn.classList.add("d-none");
  } else {
    resetSearchBtn.classList.remove("d-none");
  }

  try {
    const url = `${API_BASE}/search.php?s=${encodeURIComponent(query)}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status}`);
    }

    const data = await response.json();
    setLoading(false);

    if (!data.drinks || data.drinks.length === 0) {
      currentDrinks = [];
      showStatusMessage(
        "Drink Not Found",
        `No drinks matched "${query}". Please try searching for another drink name.`
      );
      return;
    }

    currentDrinks = data.drinks;
    renderDrinks(currentDrinks);
  } catch (error) {
    console.error("Failed to fetch drinks:", error);
    setLoading(false);
    currentDrinks = [];
    showStatusMessage(
      "Unable to Load Drinks",
      "Could not reach TheCocktailDB API. Please check your connection and try again."
    );
  }
}

// Render Drink Cards (Question 1 & 3)
function renderDrinks(drinks) {
  statusMessage.classList.add("d-none");
  drinkContainer.classList.remove("d-none");
  resultsCount.textContent = `${drinks.length} ${drinks.length === 1 ? "drink" : "drinks"}`;

  drinkContainer.innerHTML = drinks
    .map((drink, idx) => {
      const id = escapeHtml(drink.idDrink);
      const name = escapeHtml(drink.strDrink || "Unnamed Drink");
      const category = escapeHtml(drink.strCategory || "Uncategorized");
      const thumb = escapeHtml(drink.strDrinkThumb || "");
      const shortInstructions = escapeHtml(
        truncateInstructions(drink.strInstructions, INSTRUCTION_LIMIT)
      );
      const added = isDrinkInGroup(drink.idDrink);
      const delay = Math.min(idx * 35, 350);

      return `
        <div class="col">
          <article class="card h-100 drink-card ${added ? "is-selected" : ""}" data-card-id="${id}" style="animation-delay: ${delay}ms;">
            <div class="drink-card-img-wrap">
              <img
                src="${thumb}"
                class="drink-card-img"
                alt="${name}"
                loading="lazy"
              />
              <div class="drink-img-scrim" aria-hidden="true"></div>
              <span class="category-badge">${category}</span>
              ${
                added
                  ? `<span class="selected-tag">${ICONS.check}<span>In Group</span></span>`
                  : `<span class="selected-tag d-none">${ICONS.check}<span>In Group</span></span>`
              }
            </div>
            <div class="card-body drink-card-body d-flex flex-column">
              <h3 class="drink-card-title mb-2">${name}</h3>
              <p class="drink-instructions mb-3">
                <span class="drink-instructions-label">Instructions:</span>
                ${shortInstructions}
              </p>
              <div class="mt-auto drink-card-actions d-flex gap-2">
                <button
                  type="button"
                  class="btn flex-fill card-action-btn ${added ? "btn-added" : "btn-accent"} add-group-btn"
                  data-id="${id}"
                  ${added ? "disabled" : ""}
                >
                  ${added ? `${ICONS.check}<span>Added</span>` : `${ICONS.plus}<span>Add to Group</span>`}
                </button>
                <button
                  type="button"
                  class="btn btn-details card-action-btn details-btn"
                  data-id="${id}"
                >
                  ${ICONS.info}<span>Details</span>
                </button>
              </div>
            </div>
          </article>
        </div>
      `;
    })
    .join("");
}

// Render Selected Group Sidebar (Question 4, 5 & 6)
function renderGroup() {
  const count = selectedGroup.length;
  const percent = Math.round((count / MAX_GROUP_SIZE) * 100);
  const remaining = MAX_GROUP_SIZE - count;

  totalDrinksCount.textContent = String(count);
  footerTotalCount.textContent = String(count);
  navGroupCount.textContent = String(count);

  capacityFill.style.width = `${percent}%`;
  capacityFill.classList.toggle("is-full", count >= MAX_GROUP_SIZE);
  capacityPercent.textContent = `${percent}%`;

  remainingSlotsText.textContent =
    remaining === 0
      ? "Limit reached (7/7 drinks)"
      : `${remaining} ${remaining === 1 ? "slot" : "slots"} remaining`;

  if (count === 0) {
    groupEmptyState.classList.remove("d-none");
    groupListWrapper.classList.add("d-none");
    clearGroupBtn.classList.add("d-none");
    groupListBody.innerHTML = "";
    return;
  }

  groupEmptyState.classList.add("d-none");
  groupListWrapper.classList.remove("d-none");
  clearGroupBtn.classList.remove("d-none");

  groupListBody.innerHTML = selectedGroup
    .map((drink, index) => {
      const id = escapeHtml(drink.idDrink);
      const name = escapeHtml(drink.strDrink || "Unnamed Drink");
      const category = escapeHtml(drink.strCategory || "Drink");
      const thumb = escapeHtml(drink.strDrinkThumb || "");

      return `
        <li class="group-item">
          <span class="group-index">${String(index + 1).padStart(2, "0")}</span>
          <img src="${thumb}" alt="${name}" class="group-thumb" />
          <div class="flex-grow-1 min-w-0">
            <div class="group-item-name text-truncate">${name}</div>
            <div class="group-item-cat text-truncate">${category}</div>
          </div>
          <button
            type="button"
            class="remove-icon-btn remove-group-btn"
            data-id="${id}"
            aria-label="Remove ${name}"
            title="Remove ${name}"
          >
            ${ICONS.close}
          </button>
        </li>
      `;
    })
    .join("");
}

function updateCardStates() {
  const cards = drinkContainer.querySelectorAll(".drink-card");
  cards.forEach((card) => {
    const id = card.getAttribute("data-card-id");
    const added = isDrinkInGroup(id);
    card.classList.toggle("is-selected", added);

    const tag = card.querySelector(".selected-tag");
    if (tag) {
      tag.classList.toggle("d-none", !added);
    }

    const btn = card.querySelector(".add-group-btn");
    if (btn) {
      if (added) {
        btn.disabled = true;
        btn.classList.remove("btn-accent");
        btn.classList.add("btn-added");
        btn.innerHTML = `${ICONS.check}<span>Added</span>`;
      } else {
        btn.disabled = false;
        btn.classList.remove("btn-added");
        btn.classList.add("btn-accent");
        btn.innerHTML = `${ICONS.plus}<span>Add to Group</span>`;
      }
    }
  });

  updateModalAddButton();
}

function updateModalAddButton() {
  if (!activeModalDrink) {
    return;
  }
  const added = isDrinkInGroup(activeModalDrink.idDrink);
  if (added) {
    modalAddToGroupBtn.disabled = true;
    modalAddToGroupBtn.classList.remove("btn-accent");
    modalAddToGroupBtn.classList.add("btn-added");
    modalAddToGroupBtn.innerHTML = `${ICONS.check}<span class="ms-1">Added to Group</span>`;
  } else {
    modalAddToGroupBtn.disabled = false;
    modalAddToGroupBtn.classList.remove("btn-added");
    modalAddToGroupBtn.classList.add("btn-accent");
    modalAddToGroupBtn.textContent = "Add to Group";
  }
}

// Add / Remove Group Handlers (Question 5 & 6)
function handleAddToGroup(drink) {
  if (!drink) {
    return;
  }

  if (isDrinkInGroup(drink.idDrink)) {
    showGroupAlert(`"${drink.strDrink}" is already in your group.`, "warning");
    return;
  }

  if (selectedGroup.length >= MAX_GROUP_SIZE) {
    const message = `You cannot add more than ${MAX_GROUP_SIZE} drinks to a group.`;
    showGroupAlert(message, "danger");
    window.alert(message);
    return;
  }

  hideGroupAlert();
  selectedGroup.push(drink);
  renderGroup();
  updateCardStates();
}

function handleRemoveFromGroup(drinkId) {
  selectedGroup = selectedGroup.filter((item) => item.idDrink !== drinkId);
  hideGroupAlert();
  renderGroup();
  updateCardStates();
}

// Drink Details Modal (Question 7)
async function openDrinkDetails(drinkId) {
  const cachedDrink =
    currentDrinks.find((d) => d.idDrink === drinkId) ||
    selectedGroup.find((d) => d.idDrink === drinkId) ||
    null;

  activeModalDrink = cachedDrink;
  updateModalAddButton();

  drinkModalBody.innerHTML = `
    <div class="text-center py-5">
      <div class="spinner-border text-accent" role="status" aria-hidden="true"></div>
      <p class="text-muted small mt-3 mb-0">Loading full recipe...</p>
    </div>
  `;
  drinkModal.show();

  let detailDrink = cachedDrink;
  try {
    const response = await fetch(`${API_BASE}/lookup.php?i=${encodeURIComponent(drinkId)}`);
    if (response.ok) {
      const data = await response.json();
      if (data.drinks && data.drinks.length > 0) {
        detailDrink = data.drinks[0];
      }
    }
  } catch (error) {
    console.error("Failed to fetch drink details:", error);
  }

  if (!detailDrink) {
    drinkModalBody.innerHTML = `
      <div class="p-4">
        <div class="alert alert-warning mb-0">
          Could not load details for this drink. Please try again.
        </div>
      </div>
    `;
    return;
  }

  activeModalDrink = detailDrink;
  updateModalAddButton();

  const name = escapeHtml(detailDrink.strDrink || "N/A");
  const thumb = escapeHtml(detailDrink.strDrinkThumb || "");
  const category = escapeHtml(detailDrink.strCategory || "N/A");
  const alcoholic = escapeHtml(detailDrink.strAlcoholic || "N/A");
  const glass = escapeHtml(detailDrink.strGlass || "N/A");
  const drinkIdText = escapeHtml(detailDrink.idDrink || "N/A");
  const instructions = escapeHtml(detailDrink.strInstructions || "No instructions available.");
  const ingredients = extractIngredients(detailDrink);

  drinkModalMeta.textContent = `Drink ID #${drinkIdText}`;

  const ingredientsHtml =
    ingredients.length > 0
      ? ingredients
          .map((item) => `<span class="ingredient-pill">${escapeHtml(item)}</span>`)
          .join("")
      : `<span class="text-muted small">Not listed</span>`;

  drinkModalBody.innerHTML = `
    <div class="row g-0">
      <div class="col-md-5 modal-hero-img-col">
        <img src="${thumb}" alt="${name}" class="modal-drink-img" />
      </div>
      <div class="col-md-7 modal-detail-panel">
        <p class="modal-eyebrow mb-1">${category}</p>
        <h3 class="modal-drink-title mb-3" id="drinkModalLabel">${name}</h3>

        <div class="row g-2 mb-3">
          <div class="col-6">
            <div class="detail-tile">
              <div class="detail-label">Category</div>
              <div class="detail-value">${category}</div>
            </div>
          </div>
          <div class="col-6">
            <div class="detail-tile">
              <div class="detail-label">Alcoholic Type</div>
              <div class="detail-value">${alcoholic}</div>
            </div>
          </div>
          <div class="col-6">
            <div class="detail-tile">
              <div class="detail-label">Glass Type</div>
              <div class="detail-value">${glass}</div>
            </div>
          </div>
          <div class="col-6">
            <div class="detail-tile">
              <div class="detail-label">Drink ID</div>
              <div class="detail-value">${drinkIdText}</div>
            </div>
          </div>
        </div>

        <div class="mb-3">
          <div class="detail-label mb-2">Ingredients</div>
          <div>${ingredientsHtml}</div>
        </div>

        <div>
          <div class="detail-label mb-1">Instructions</div>
          <p class="modal-instructions-text mb-0">${instructions}</p>
        </div>
      </div>
    </div>
  `;
}

// Event Listeners
searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (!query) {
    fetchDrinks(DEFAULT_QUERY, true);
    return;
  }
  fetchDrinks(query, false);
});

quickTagButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const query = btn.getAttribute("data-query") || "";
    searchInput.value = query;
    fetchDrinks(query, false);
  });
});

function resetToDefault(event) {
  if (event) {
    event.preventDefault();
  }
  searchInput.value = "";
  fetchDrinks(DEFAULT_QUERY, true);
}

resetSearchBtn.addEventListener("click", resetToDefault);
statusResetBtn.addEventListener("click", resetToDefault);
brandReset.addEventListener("click", resetToDefault);

drinkContainer.addEventListener("click", (event) => {
  const addBtn = event.target.closest(".add-group-btn");
  if (addBtn) {
    const id = addBtn.getAttribute("data-id");
    const drink = currentDrinks.find((d) => d.idDrink === id);
    handleAddToGroup(drink);
    return;
  }

  const detailsBtn = event.target.closest(".details-btn");
  if (detailsBtn) {
    const id = detailsBtn.getAttribute("data-id");
    openDrinkDetails(id);
  }
});

groupListBody.addEventListener("click", (event) => {
  const removeBtn = event.target.closest(".remove-group-btn");
  if (removeBtn) {
    const id = removeBtn.getAttribute("data-id");
    handleRemoveFromGroup(id);
  }
});

clearGroupBtn.addEventListener("click", () => {
  selectedGroup = [];
  hideGroupAlert();
  renderGroup();
  updateCardStates();
});

groupAlertClose.addEventListener("click", () => {
  hideGroupAlert();
});

modalAddToGroupBtn.addEventListener("click", () => {
  if (activeModalDrink) {
    handleAddToGroup(activeModalDrink);
  }
});

// Initial load (Question 1)
document.addEventListener("DOMContentLoaded", () => {
  renderGroup();
  fetchDrinks(DEFAULT_QUERY, true);
});
