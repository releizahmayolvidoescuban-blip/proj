/* Equipment Borrowing System - Interactive JavaScript */
document.addEventListener("DOMContentLoaded", () => {
    const currentSession = (() => { try { return JSON.parse(localStorage.getItem("schoolBorrowingSession") || "null"); } catch { return null; } })();
    const page = location.pathname.split("/").pop() || "index.html";
    // If the server session expired, drop the stale browser session.
    if (currentSession) {
        fetch("api/auth.php?action=me").then(r => r.json()).then(j => {
            if (!j.user) { localStorage.removeItem("schoolBorrowingSession"); location.reload(); }
        }).catch(() => {});
    }
    // Keep the primary navigation in the same order on every page.
    const header = document.querySelector("header");
    const navList = header?.querySelector("nav ul");
    if (navList) {
        const links = [
            '<li><a href="index.html">Home</a></li>',
            '<li><a href="equipment.html">Browse Equipment</a></li>',
            '<li><a href="about.html">About</a></li>'
        ];
        if (currentSession?.role === "student") {
            links.splice(2, 0, '<li><a href="request.html">Borrow Equipment</a></li>');
            links.splice(3, 0, '<li><a href="my-borrowings.html">My Borrowings</a></li>');
        }
        if (currentSession?.role === "admin") {
            links.splice(2, 0, '<li><a href="admin.html">Borrowing List</a></li>');
        }
        navList.innerHTML = links.join("");
        navList.querySelectorAll("a").forEach(a => { if (a.getAttribute("href") === page) { a.classList.add("active-page"); a.setAttribute("aria-current", "page"); } });
    }
    if (header) {
        let actions = header.querySelector(".auth-nav");
        if (!actions) { actions = document.createElement("div"); actions.className = "auth-nav"; header.appendChild(actions); }
        actions.innerHTML = currentSession ? `<span class="session-greeting">Hi, ${String(currentSession.name || "User").replace(/[<>]/g, "")} </span><a href="#" id="logout-link">Log Out</a>` : '<a href="login.html">Log In</a><a class="signup-link" href="signup.html">Sign Up</a>';
        document.getElementById("logout-link")?.addEventListener("click", e => { e.preventDefault(); fetch("api/auth.php?action=logout", { method: "POST" }).finally(() => { localStorage.removeItem("schoolBorrowingSession"); location.href = "index.html"; }); });
    }
    if (page === "request.html" && currentSession?.role !== "student") {
        const next = encodeURIComponent("request.html" + location.search);
        location.replace("login.html?next=" + next); return;
    }
    if (page === "my-borrowings.html" && currentSession?.role !== "student") {
        location.replace("login.html?next=my-borrowings.html"); return;
    }
    if (page === "admin.html" && currentSession?.role !== "admin") {
        location.replace("login.html?next=admin.html"); return;
    }
    // Student details come from the signed-in student account.
    if (page === "request.html" && currentSession?.role === "student") {
        const nameField = document.querySelector("#name");
        const idField = document.querySelector("#student-id");
        const emailField = document.querySelector("#email");
        if (nameField) { nameField.value = currentSession.name || ""; nameField.readOnly = true; }
        if (idField) { idField.value = currentSession.id || ""; idField.readOnly = true; }
        if (emailField) { emailField.value = currentSession.email || ""; emailField.readOnly = true; }
    }

    // Highlight the current page in the navigation.
    const currentPage = location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll("nav a").forEach(link => {
        const href = link.getAttribute("href");
        if (href === currentPage) {
            link.classList.add("active-page");
            link.setAttribute("aria-current", "page");
        }
    });

    // Small scroll-to-top button for longer pages.
    const topButton = document.createElement("button");
    topButton.type = "button";
    topButton.className = "back-to-top";
    topButton.textContent = "↑";
    topButton.title = "Back to top";
    topButton.setAttribute("aria-label", "Back to top");
    document.body.appendChild(topButton);

    window.addEventListener("scroll", () => {
        topButton.classList.toggle("show", window.scrollY > 300);
    });
    topButton.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Interactive hero equipment slideshow: arrows, dots, and keyboard-friendly controls.
    const carousel = document.querySelector(".hero-carousel");
    if (carousel) {
        const slides = [...carousel.querySelectorAll(".hero-slide")];
        const dots = carousel.querySelector(".carousel-dots");
        let activeIndex = 0;
        const showSlide = index => {
            activeIndex = (index + slides.length) % slides.length;
            slides.forEach((slide, i) => slide.classList.toggle("active", i === activeIndex));
            [...dots.children].forEach((dot, i) => {
                dot.classList.toggle("active", i === activeIndex);
                dot.setAttribute("aria-current", i === activeIndex ? "true" : "false");
            });
        };
        slides.forEach((slide, i) => {
            const dot = document.createElement("button");
            dot.type = "button";
            dot.className = "carousel-dot";
            dot.setAttribute("aria-label", `Show equipment photo ${i + 1}: ${slide.querySelector("img").alt}`);
            dot.addEventListener("click", () => showSlide(i));
            dots.appendChild(dot);
        });
        carousel.querySelector(".prev").addEventListener("click", () => showSlide(activeIndex - 1));
        carousel.querySelector(".next").addEventListener("click", () => showSlide(activeIndex + 1));
        showSlide(0);
    }

    // Allow equipment cards to preselect an item on the borrowing form via URL.
    const requestedEquipment = new URLSearchParams(location.search).get("equipment");
    const equipmentField = document.querySelector("#equipment");
    if (requestedEquipment && equipmentField) {
        const option = [...equipmentField.options].find(opt => opt.value === requestedEquipment);
        if (option) equipmentField.value = requestedEquipment;
    }

    // Equipment page: live search/filter.
    const equipmentGrid = document.querySelector(".equipment-grid");
    if (equipmentGrid) {
        const section = equipmentGrid.closest("section");
        const heading = section?.querySelector("h2");
        if (heading) {
            const controls = document.createElement("div");
            controls.className = "equipment-controls";
            controls.innerHTML = `
                <label for="equipment-search">Search equipment</label>
                <input id="equipment-search" type="search"
                       placeholder="Search laptop, projector, camera..."
                       autocomplete="off">
                <span id="equipment-count" aria-live="polite"></span>
            `;
            heading.insertAdjacentElement("afterend", controls);

            const cards = [...equipmentGrid.querySelectorAll(".equipment-card")];
            const search = controls.querySelector("#equipment-search");
            const count = controls.querySelector("#equipment-count");

            const filterCards = () => {
                const query = search.value.trim().toLowerCase();
                let visible = 0;
                cards.forEach(card => {
                    const matches = card.textContent.toLowerCase().includes(query);
                    card.hidden = !matches;
                    if (matches) visible++;
                });
                count.textContent = `${visible} of ${cards.length} equipment shown`;
            };
            search.addEventListener("input", filterCards);
            filterCards();
        }
    }

    // Request form: validate dates and save submitted requests locally.
    const form = document.querySelector('form[action="#"]');
    if (form && document.querySelector("#borrow-date")) {
        const borrowDate = document.querySelector("#borrow-date");
        const returnDate = document.querySelector("#return-date");
        const today = new Date();
        const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
            .toISOString().split("T")[0];

        borrowDate.min = localToday;
        returnDate.min = localToday;

        borrowDate.addEventListener("change", () => {
            returnDate.min = borrowDate.value || localToday;
            if (returnDate.value && returnDate.value < returnDate.min) {
                returnDate.value = "";
            }
        });

        form.addEventListener("submit", async event => {
            event.preventDefault();

            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            if (returnDate.value < borrowDate.value) {
                alert("Return date cannot be earlier than the borrow date.");
                returnDate.focus();
                return;
            }

            const request = {
                action: "create",
                equipment: document.querySelector("#equipment").value,
                borrowDate: borrowDate.value,
                returnDate: returnDate.value,
                purpose: document.querySelector("#purpose").value.trim()
            };
            try { await apiPost("api/requests.php", request); }
            catch (err) { alert(err.message); return; }
            await loadStock();

            showMessage(form, `Request submitted successfully! Your request for ${request.equipment} is now Pending. `);
            const msgBox = form.querySelector(".form-message");
            if (msgBox) {
                const viewLink = document.createElement("a");
                viewLink.href = "my-borrowings.html";
                viewLink.textContent = "View My Borrowings";
                msgBox.appendChild(viewLink);
            }
            const navUl = document.querySelector("header nav ul");
            if (navUl && !navUl.querySelector('a[href="my-borrowings.html"]')) {
                const li = document.createElement("li");
                li.innerHTML = '<a href="my-borrowings.html">My Borrowings</a>';
                const borrowItem = navUl.querySelector('a[href="request.html"]')?.parentElement;
                borrowItem ? borrowItem.after(li) : navUl.appendChild(li);
            }
            form.reset();
            borrowDate.min = localToday;
            returnDate.min = localToday;
        });

        form.addEventListener("reset", () => {
            setTimeout(() => {
                borrowDate.min = localToday;
                returnDate.min = localToday;
            }, 0);
        });
    }

    // Equipment details page: pass the selected equipment to the request page.
    document.querySelectorAll(".request-button").forEach(button => {
        button.addEventListener("click", () => {
            const title = document.querySelector("article h2")?.textContent.trim();
            if (title) sessionStorage.setItem("selectedEquipment", title);
        });
    });

    // Preselect equipment when arriving from an equipment-details page.
    const equipmentSelect = document.querySelector("#equipment");
    const selectedEquipment = sessionStorage.getItem("selectedEquipment");
    if (equipmentSelect && selectedEquipment) {
        const option = [...equipmentSelect.options].find(
            opt => opt.text.trim().toLowerCase() === selectedEquipment.toLowerCase()
        );
        if (option) equipmentSelect.value = option.value;
        sessionStorage.removeItem("selectedEquipment");
    }

    // Admin dashboard: load real locally-submitted requests.
    const adminTable = document.querySelector("table tbody");
    if (adminTable) {
        renderAdminRequests(adminTable);
    }

    // Stock: browse cards, details pages and dashboard totals.
    loadStock().then(() => {
        initStockOnBrowsePage();
        initStockOnDetailsPage(currentSession);
        updateStockStats();
    });

    // Add a small interaction to stat cards.
    document.querySelectorAll(".stat-card").forEach(card => {
        card.tabIndex = 0;
        card.addEventListener("click", () => card.classList.toggle("selected-stat"));
        card.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                card.classList.toggle("selected-stat");
            }
        });
    });
});

function showMessage(form, message) {
    let box = form.querySelector(".form-message");
    if (!box) {
        box = document.createElement("div");
        box.className = "form-message";
        form.prepend(box);
    }
    box.textContent = message;
    box.scrollIntoView({ behavior: "smooth", block: "center" });
}

function todayString() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// An approved request is overdue once its return date has passed and it has not been returned.
function isOverdue(request) {
    return request.status === "Approved" && !!request.returnDate && request.returnDate < todayString();
}

async function renderAdminRequests(tbody) {
    let stored = [];
    try { stored = await apiGet("api/requests.php"); }
    catch (err) {
        tbody.innerHTML = `<tr><td colspan="8">${escapeHtml(err.message)}</td></tr>`;
        return;
    }
    await loadStock();
    tbody.innerHTML = "";
    if (!stored.length) {
        tbody.innerHTML = '<tr><td colspan="8">No student borrowing requests yet.</td></tr>';
    }

    stored.forEach(request => {
        const row = document.createElement("tr");
        row.innerHTML = `
            <td>${escapeHtml(request.student)}</td>
            <td>${escapeHtml(request.studentId || "")}</td>
            <td>${escapeHtml(request.email || "")}</td>
            <td>${escapeHtml(formatEquipment(request.equipment))}</td>
            <td>${escapeHtml(request.borrowDate || "")}</td>
            <td>${escapeHtml(request.returnDate || "")}</td>
            <td><strong class="request-status">${escapeHtml(request.status || "Pending")}</strong>${isOverdue(request) ? ' <span class="badge overdue">Overdue</span>' : ""}</td>
            <td class="request-actions">
                <button type="button" class="approve-request" data-request-id="${Number(request.id)}" ${request.status !== "Pending" ? "disabled" : ""}>Accept</button>
                <button type="button" class="reject-request" data-request-id="${Number(request.id)}" ${request.status !== "Pending" ? "disabled" : ""}>Reject</button>
                <button type="button" class="return-request" data-request-id="${Number(request.id)}" ${request.status !== "Approved" ? "disabled" : ""}>Mark as Returned</button>
            </td>`;
        tbody.appendChild(row);
    });

    tbody.querySelectorAll(".approve-request, .reject-request, .return-request").forEach(button => {
        button.addEventListener("click", async () => {
            const action = button.classList.contains("approve-request") ? "approve"
                         : button.classList.contains("reject-request") ? "reject" : "return";
            try { await apiPost("api/requests.php", { action, id: Number(button.dataset.requestId) }); }
            catch (err) { alert(err.message); }
            renderAdminRequests(tbody);
        });
    });
    updateRequestCount(stored.length);
    updateStockStats();
}

function updateRequestCount(count) {
    const statCards = document.querySelectorAll(".stat-card h3");
    if (statCards.length >= 3) statCards[2].textContent = String(count);
}

function formatEquipment(value) {
    return {
        laptop: "Laptop",
        projector: "Projector",
        camera: "Digital Camera",
        printer: "Printer",
        karaoke: "Speaker & Microphones",
        whiteboard: "Mobile Whiteboard",
        "power-strip": "Extension Power Strip"
    }[value] || value;
}

function escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = String(value);
    return div.innerHTML;
}


/* ---------- API helpers ---------- */
async function apiRequest(url, options) {
    let res, data;
    try { res = await fetch(url, options); }
    catch { throw new Error("Cannot reach the server. Start Apache + MySQL in XAMPP and open the site at http://localhost/EQUIPMENT/"); }
    try { data = await res.json(); } catch { throw new Error("The server sent an unexpected response. Check that PHP is running."); }
    if (!res.ok) throw new Error(data.error || "Request failed.");
    return data;
}
const apiGet = url => apiRequest(url);
const apiPost = (url, body) => apiRequest(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/* ---------- Inventory / stock (loaded from the database) ---------- */
let stockCache = {};
async function loadStock() {
    try {
        const list = await apiGet("api/equipment.php");
        stockCache = {};
        list.forEach(item => { stockCache[item.key] = item; });
    } catch (err) { console.error(err); }
}
const getStockLeft = key => stockCache[key]?.left ?? 0;
const getBorrowedCount = key => stockCache[key]?.borrowed ?? 0;
const getTotalStock = key => stockCache[key]?.total ?? 0;
async function setStockLeft(key, left) {
    await apiPost("api/equipment.php", { key, left: Number(left) });
    await loadStock();
}

function stockLabel(left) {
    return left > 0 ? `Available: ${left} left` : "Out of stock";
}

function updateStockStats() {
    const cards = document.querySelectorAll(".stat-card h3");
    if (cards.length < 2) return;
    const keys = Object.keys(stockCache);
    if (!keys.length) return;
    cards[0].textContent = String(keys.reduce((n, k) => n + getTotalStock(k), 0));
    cards[1].textContent = String(keys.reduce((n, k) => n + getStockLeft(k), 0));
}

// Browse Equipment cards: show how many are left.
function initStockOnBrowsePage() {
    document.querySelectorAll(".equipment-card").forEach(card => {
        const link = card.querySelector(".details-button");
        const status = card.querySelector(".status");
        if (!link || !status) return;
        const key = equipmentKeyFromDetailsLink(link.getAttribute("href"));
        if (key && stockCache[key]) status.textContent = stockLabel(getStockLeft(key));
    });
}

function equipmentKeyFromDetailsLink(href) {
    if (!href) return null;
    const m = href.match(/^(laptop|projector|camera)-details\.html/);
    if (m) return m[1];
    return new URLSearchParams(href.split("?")[1] || "").get("equipment");
}

// Details pages: admins see stock controls instead of the request button.
function initStockOnDetailsPage(session) {
    const button = document.querySelector(".request-button");
    if (!button) return;
    const key = new URLSearchParams((button.getAttribute("href") || "").split("?")[1] || "").get("equipment");
    if (!key) return;

    const statusBox = document.querySelector(".detail-content .status");
    const refresh = () => {
        if (!stockCache[key]) return;
        const left = getStockLeft(key);
        if (statusBox) statusBox.textContent = stockLabel(left);
        if (session?.role !== "admin") {
            button.classList.toggle("disabled-request", left === 0);
            if (left === 0) { button.removeAttribute("href"); button.textContent = "Out of Stock"; button.setAttribute("aria-disabled", "true"); }
        }
    };

    if (session?.role === "admin") {
        // Admins manage equipment, they don't borrow it.
        const panel = document.createElement("div");
        panel.className = "admin-stock-panel";
        panel.innerHTML = `
            <h3>Manage Stock</h3>
            <p class="muted">Currently borrowed: <strong id="stock-borrowed"></strong> · Total owned: <strong id="stock-total"></strong></p>
            <label for="stock-input">Units left</label>
            <div class="admin-stock-row">
                <input id="stock-input" type="number" min="0" step="1">
                <button type="button" id="stock-save" class="stock-save">Save</button>
            </div>
            <p id="stock-msg" class="muted" aria-live="polite"></p>`;
        button.replaceWith(panel);
        const input = panel.querySelector("#stock-input");
        const msg = panel.querySelector("#stock-msg");
        const render = () => {
            input.value = getStockLeft(key);
            panel.querySelector("#stock-borrowed").textContent = getBorrowedCount(key);
            panel.querySelector("#stock-total").textContent = getTotalStock(key);
            refresh();
        };
        panel.querySelector("#stock-save").addEventListener("click", async () => {
            if (input.value === "" || Number(input.value) < 0) { msg.textContent = "Enter a number that is 0 or more."; return; }
            try { await setStockLeft(key, input.value); render(); msg.textContent = "Stock updated."; }
            catch (err) { msg.textContent = err.message; }
        });
        render();
        return;
    }
    refresh();
}
