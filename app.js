const API_BASE = "https://api.escuelajs.co/api/v1";

const tbody = document.getElementById("tbody");
const statusEl = document.getElementById("status");
const btnReload = document.getElementById("btnReload");
const btnExportCsv = document.getElementById("btnExportCsv");

const searchInput = document.getElementById("searchInput");
const pageSizeSelect = document.getElementById("pageSizeSelect");
const statsBox = document.getElementById("statsBox");
const paginationEl = document.getElementById("pagination");
const pagingInfo = document.getElementById("pagingInfo");


const sortTitleBtn = document.getElementById("sortTitleBtn");
const sortPriceBtn = document.getElementById("sortPriceBtn");
const sortTitleIcon = document.getElementById("sortTitleIcon");
const sortPriceIcon = document.getElementById("sortPriceIcon");

let allProducts = [];
let filteredProducts = [];

let pageSize = Number(pageSizeSelect.value);
let currentPage = 1;


let sortState = { field: null, dir: null };


let currentViewRows = [];

async function fetchProducts() {
  statusEl.textContent = "Loading data from API...";
  tbody.innerHTML = "";
  paginationEl.innerHTML = "";
  pagingInfo.textContent = "—";

  try {
    const res = await fetch(`${API_BASE}/products`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    allProducts = data;
    filteredProducts = [...allProducts];
    currentPage = 1;

    statusEl.textContent = `Loaded: ${allProducts.length} items`;
    updateView();
  } catch (err) {
    console.error(err);
    statusEl.textContent = `Error: ${err.message}`;
  }
}

function updateView() {
  const sorted = applySort([...filteredProducts]);

  const totalItems = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  currentPage = Math.min(Math.max(currentPage, 1), totalPages);

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;

  const pageItems = sorted.slice(startIndex, endIndex);


  currentViewRows = pageItems;

  renderTable(pageItems);
  renderPagination(totalPages);
  updateSortIcons();

  statsBox.textContent = `Total: ${totalItems} | PageSize: ${pageSize}`;
  const from = totalItems === 0 ? 0 : startIndex + 1;
  const to = Math.min(endIndex, totalItems);
  pagingInfo.textContent = `Showing ${from}-${to} of ${totalItems} (Page ${currentPage}/${totalPages})`;
}

function applySort(arr) {
  const { field, dir } = sortState;
  if (!field || !dir) return arr;

  const mul = dir === "asc" ? 1 : -1;

  if (field === "title") {
    arr.sort((a, b) => {
      const A = (a.title || "").toLowerCase();
      const B = (b.title || "").toLowerCase();
      if (A < B) return -1 * mul;
      if (A > B) return  1 * mul;
      return 0;
    });
  } else if (field === "price") {
    arr.sort((a, b) => (Number(a.price ?? 0) - Number(b.price ?? 0)) * mul);
  }

  return arr;
}


function cycleSort(field) {
  if (sortState.field !== field) {
    sortState = { field, dir: "asc" };
  } else if (sortState.dir === "asc") {
    sortState = { field, dir: "desc" };
  } else {
    sortState = { field: null, dir: null };
  }
  currentPage = 1;
  updateView();
}

function updateSortIcons() {
  sortTitleIcon.textContent = "↕";
  sortPriceIcon.textContent = "↕";

  if (sortState.field === "title") {
    sortTitleIcon.textContent = sortState.dir === "asc" ? "↑" : "↓";
  }
  if (sortState.field === "price") {
    sortPriceIcon.textContent = sortState.dir === "asc" ? "↑" : "↓";
  }
}

function renderTable(items) {
  if (items.length === 0) {
    tbody.innerHTML = `
      <tr><td colspan="5" class="text-center text-secondary py-4">No data</td></tr>
    `;
    return;
  }

  tbody.innerHTML = items.map(p => {
    const catName = p?.category?.name ?? "-";
    const catId = p?.category?.id ?? "-";
    const img0 = (p.images && p.images[0]) ? p.images[0] : "";
    const desc = p?.description ?? "";

    return `
      <tr class="row-hover" title="${escapeHtml(desc)}">
        <td>${p.id}</td>
        <td>${escapeHtml(p.title)}</td>
        <td>$${p.price}</td>
        <td>${escapeHtml(catName)} <span class="text-secondary">(#${catId})</span></td>
        <td>
          ${
            img0
              ? `<img class="thumb" src="${img0}" alt="img">`
              : `<span class="text-secondary">No image</span>`
          }
        </td>
      </tr>
    `;
  }).join("");
}

function renderPagination(totalPages) {
  const makeBtn = (label, page, disabled = false, active = false) => {
    const cls = ["page-item", disabled ? "disabled" : "", active ? "active" : ""].join(" ").trim();
    return `
      <li class="${cls}">
        <button class="page-link" data-page="${page}" ${disabled ? "disabled" : ""}>${label}</button>
      </li>
    `;
  };

  let html = "";
  html += makeBtn("Prev", currentPage - 1, currentPage === 1);

  const maxButtons = 7;
  let start = Math.max(1, currentPage - Math.floor(maxButtons / 2));
  let end = start + maxButtons - 1;
  if (end > totalPages) {
    end = totalPages;
    start = Math.max(1, end - maxButtons + 1);
  }

  if (start > 1) {
    html += makeBtn("1", 1, false, currentPage === 1);
    if (start > 2) html += `<li class="page-item disabled"><span class="page-link">…</span></li>`;
  }

  for (let p = start; p <= end; p++) html += makeBtn(String(p), p, false, p === currentPage);

  if (end < totalPages) {
    if (end < totalPages - 1) html += `<li class="page-item disabled"><span class="page-link">…</span></li>`;
    html += makeBtn(String(totalPages), totalPages, false, currentPage === totalPages);
  }

  html += makeBtn("Next", currentPage + 1, currentPage === totalPages);

  paginationEl.innerHTML = html;

  paginationEl.querySelectorAll("button[data-page]").forEach(btn => {
    btn.addEventListener("click", () => {
      currentPage = Number(btn.dataset.page);
      updateView();
    });
  });
}


btnExportCsv.addEventListener("click", () => {
  if (!currentViewRows || currentViewRows.length === 0) {
    alert("View hiện tại không có dữ liệu để export.");
    return;
  }


  const headers = ["id", "title", "price", "category", "images"];
  const lines = [headers.join(",")];

  for (const p of currentViewRows) {
    const id = p.id ?? "";
    const title = csvCell(p.title ?? "");
    const price = p.price ?? "";
    const category = csvCell(p?.category?.name ?? "");
    const images = Array.isArray(p.images) ? p.images.join(" | ") : "";
    lines.push([id, title, price, category, csvCell(images)].join(","));
  }

  const csv = "\uFEFF" + lines.join("\n"); 
  downloadTextFile("products_view.csv", csv, "text/csv;charset=utf-8;");
});

function csvCell(val) {
  const s = String(val ?? "").replaceAll('"', '""');
  return `"${s}"`;
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  URL.revokeObjectURL(url);
}

searchInput.addEventListener("input", () => {
  const keyword = searchInput.value.toLowerCase().trim();
  filteredProducts = allProducts.filter(p =>
    (p.title || "").toLowerCase().includes(keyword)
  );
  currentPage = 1;
  statusEl.textContent = `Filtered: ${filteredProducts.length} items`;
  updateView();
});


pageSizeSelect.addEventListener("change", () => {
  pageSize = Number(pageSizeSelect.value);
  currentPage = 1;
  updateView();
});


sortTitleBtn.addEventListener("click", () => cycleSort("title"));
sortPriceBtn.addEventListener("click", () => cycleSort("price"));

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

btnReload.addEventListener("click", fetchProducts);
fetchProducts();
