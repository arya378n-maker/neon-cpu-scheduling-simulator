/* ============================================================
   NEON CPU SIMULATOR — FRONTEND CONTROLLER
   Preserves full C++17 / Python API integration while adding
   beginner-friendly, analogy-driven DSA visualizations.
   ============================================================ */

const API_URL = "/api/simulate";
const HEALTH_URL = "/api/health";
const SVG_NS = "http://www.w3.org/2000/svg";

const $ = (id) => document.getElementById(id);

// Deterministic modern palette for process chips & Gantt bars
const PROCESS_PALETTE = [
    "#38BDF8", // sky
    "#22D3EE", // cyan
    "#34D399", // emerald
    "#FBBF24", // amber
    "#A78BFA", // violet
    "#FB7185", // rose
    "#60A5FA", // blue
    "#F472B6", // pink
    "#4ADE80", // green
    "#FDBA74"  // orange
];

const colorCache = new Map();
function getProcessColor(processId) {
    if (!processId || processId === "IDLE") return "#475569";
    if (colorCache.has(processId)) return colorCache.get(processId);
    let hash = 0;
    for (let i = 0; i < processId.length; i++) {
        hash = (hash * 31 + processId.charCodeAt(i)) >>> 0;
    }
    const color = PROCESS_PALETTE[hash % PROCESS_PALETTE.length];
    colorCache.set(processId, color);
    return color;
}

function assignProcessColors(list) {
    list.forEach((p, idx) => {
        const id = typeof p === "string" ? p : p.processId;
        if (id && id !== "IDLE") {
            colorCache.set(id, PROCESS_PALETTE[idx % PROCESS_PALETTE.length]);
        }
    });
}

function createSvgElement(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
}

function setBadge(id, text, state) {
    const el = $(id);
    if (!el) return;
    el.textContent = text;
    el.className = "dsa-status-badge " + state;
}

function setModeTag(id, isLive, label) {
    const el = $(id);
    if (!el) return;
    el.textContent = label || (isLive ? "Live C++ Trace" : "Practice");
    el.className = "dsa-mode-tag" + (isLive ? " live" : "");
}

function setExplain(id, opLabel, opClass, message) {
    const box = $(id);
    if (!box) return;
    box.innerHTML = "";
    const pill = document.createElement("span");
    pill.className = "explain-op " + (opClass || "");
    pill.textContent = opLabel;
    const text = document.createElement("span");
    text.className = "explain-text";
    text.textContent = message;
    box.append(pill, text);
}

function markChallenge(id, text) {
    const el = $(id);
    if (!el) return;
    el.textContent = text || "Completed ✓";
    el.classList.add("done");
}

function resetChallenge(id) {
    const el = $(id);
    if (!el) return;
    el.textContent = "Pending";
    el.classList.remove("done");
}

function validateTaskId(raw) {
    const id = (raw || "").trim();
    if (!id) return { ok: false, error: "Please enter a Process ID first (e.g. P4)." };
    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(id)) {
        return { ok: false, error: "Use only letters, numbers, _ or - (max 30 characters)." };
    }
    return { ok: true, id };
}

function nextAutoId(existingIds) {
    const upper = new Set(existingIds.map((x) => String(x).toUpperCase()));
    for (let i = 1; i <= 99; i++) {
        const candidate = "P" + i;
        if (!upper.has(candidate)) return candidate;
    }
    return "T" + Math.floor(Math.random() * 90 + 10);
}

/* ============================================================
   APPLICATION STATE
   ============================================================ */

let processes = [];
let editingIndex = null;
let lastResults = null;

// Real C++ trace playback state
let queueStepIndex = 0;
let cqStepIndex = 0;
let queuePlayTimer = null;
let cqPlayTimer = null;

// Interactive DSA playground states
let dllState = {
    nodes: [],
    selectedId: null,
    walkingId: null,
    walkTimer: null,
    isLive: false,
    addedFront: false,
    walkedBackward: false
};

let queueState = {
    items: [],
    isLive: false,
    dequeuedOnce: false,
    traceActive: false
};

let cqState = {
    slots: [],
    capacity: 5,
    front: 0,
    rear: 0,
    size: 0,
    isLive: false,
    wrappedOnce: false,
    lastWrapMsg: "",
    traceActive: false
};

let stackState = {
    // stored bottom -> top so top is index length - 1
    items: [],
    isLive: false,
    pushedOnce: false,
    poppedAfterPush: false
};

let bstState = {
    root: null,
    nodes: new Map(), // id -> { processId, left, right }
    isLive: false,
    searchPath: [],
    searchFoundId: null,
    lastSearchSteps: [],
    foundNotFound: false
};

const ALGO_INFO = {
    FCFS: {
        label: "NON-PREEMPTIVE",
        title: "First Come First Serve (FCFS)",
        desc: "Tasks run strictly in the order they arrive — just like people waiting at a ticket counter. Uses a Queue (FIFO)."
    },
    SJF: {
        label: "NON-PREEMPTIVE",
        title: "Shortest Job First (SJF)",
        desc: "Among the tasks that have arrived, the CPU picks the shortest one first to keep average waiting time low."
    },
    RR: {
        label: "PREEMPTIVE",
        title: "Round Robin (RR)",
        desc: "Every task gets a fixed turn (time quantum) on the CPU. If it isn't done yet, it rotates back to the rear using a Circular Queue."
    }
};

const PAGE_META = {
    "overview": { crumb: "WORKSPACE // OVERVIEW", title: "NEON CPU Simulator" },
    "process-monitor": { crumb: "INPUT MODULE // PROCESSES", title: "Process Management" },
    "scheduler-control": { crumb: "DISPATCH // SIMULATION", title: "Simulation Control" },
    "execution-trace": { crumb: "CPU CORE // EXECUTION TRACE", title: "Execution Analysis" },
    "dsaVisualizationSection": { crumb: "LEARNING LAB // 5 CUSTOM DSAs", title: "Data Structure Visualizer" },
    "comparison": { crumb: "BENCHMARK // SUITE", title: "Algorithm Comparison" },
    "about-project": { crumb: "DOCUMENTATION // PROJECT", title: "About NEON CPU" }
};

/* ============================================================
   HEALTH CHECK & LEARNING MODE
   ============================================================ */

async function checkBackendHealth() {
    const dot = $("sidebarStatusDot");
    const txt = $("sidebarStatusText");
    const pill = $("sysStatusPill");
    try {
        const res = await fetch(HEALTH_URL, { method: "GET" });
        if (res.ok) {
            if (dot) dot.className = "status-dot online";
            if (txt) txt.textContent = "ENGINE ONLINE";
            if (pill) {
                pill.textContent = "ENGINE READY";
                pill.className = "status-pill ready";
            }
        } else {
            throw new Error("Offline");
        }
    } catch {
        if (dot) dot.className = "status-dot offline";
        if (txt) txt.textContent = "OFFLINE / DEMO";
        if (pill) {
            pill.textContent = "DEMO MODE";
            pill.className = "status-pill offline";
        }
    }
}

function initLearningMode() {
    const toggle = $("learningModeToggle");
    const stateEl = $("learningModeState");
    const saved = localStorage.getItem("neonLearningMode");
    const enabled = saved === null ? true : saved === "true";

    const apply = (on) => {
        document.body.classList.toggle("learning-mode", on);
        if (toggle) {
            toggle.classList.toggle("active", on);
            toggle.setAttribute("aria-pressed", String(on));
        }
        if (stateEl) stateEl.textContent = on ? "ON" : "OFF";
    };

    apply(enabled);

    if (toggle) {
        toggle.addEventListener("click", () => {
            const next = !document.body.classList.contains("learning-mode");
            apply(next);
            localStorage.setItem("neonLearningMode", String(next));
        });
    }
}

/* ============================================================
   PROCESS MANAGEMENT (ADD / EDIT / REMOVE)
   ============================================================ */

function showProcessStatus(message, isError = false) {
    const status = $("processStatus");
    if (!status) return;
    status.textContent = message;
    status.style.color = isError ? "#FB7185" : "#34D399";
}

function resetProcessForm() {
    editingIndex = null;
    $("processId").value = "";
    $("arrivalTime").value = "";
    $("burstTime").value = "";
    $("processId").disabled = false;
    if ($("processFormLabel")) $("processFormLabel").textContent = "NEW PROCESS";
    if ($("processFormTitle")) $("processFormTitle").textContent = "Add Process";
    const addBtn = $("addProcessBtn");
    if (addBtn) addBtn.querySelector("span").textContent = "＋ Add Process";
    if ($("cancelEditBtn")) $("cancelEditBtn").classList.add("hidden");
}

function startEditProcess(index) {
    const proc = processes[index];
    if (!proc) return;
    editingIndex = index;
    $("processId").value = proc.processId;
    $("arrivalTime").value = String(proc.arrivalTime);
    $("burstTime").value = String(proc.burstTime);
    if ($("processFormLabel")) $("processFormLabel").textContent = "MODIFY PROCESS";
    if ($("processFormTitle")) $("processFormTitle").textContent = "Edit " + proc.processId;
    $("addProcessBtn").querySelector("span").textContent = "Save Changes";
    $("cancelEditBtn").classList.remove("hidden");
    $("arrivalTime").focus();
    showProcessStatus("Editing " + proc.processId + ". Update the values and click Save Changes.");
}

$("cancelEditBtn").addEventListener("click", () => {
    resetProcessForm();
    showProcessStatus("Edit cancelled.");
});

$("addProcessBtn").addEventListener("click", () => {
    const processId = $("processId").value.trim();
    const arrivalValue = $("arrivalTime").value.trim();
    const burstValue = $("burstTime").value.trim();

    if (!processId || arrivalValue === "" || burstValue === "") {
        showProcessStatus("Please fill in all three fields.", true);
        return;
    }

    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(processId)) {
        showProcessStatus("Invalid Process ID. Use letters, numbers, _ or - only.", true);
        return;
    }

    const duplicate = processes.some((p, i) =>
        i !== editingIndex && p.processId.toLowerCase() === processId.toLowerCase()
    );
    if (duplicate) {
        showProcessStatus("This Process ID already exists. Choose a unique name.", true);
        return;
    }

    const arrivalTime = Number(arrivalValue);
    const burstTime = Number(burstValue);

    if (!Number.isInteger(arrivalTime) || arrivalTime < 0) {
        showProcessStatus("Arrival Time must be a non-negative whole number (0, 1, 2...).", true);
        return;
    }

    if (!Number.isInteger(burstTime) || burstTime <= 0) {
        showProcessStatus("Burst Time must be a positive whole number (1 or higher).", true);
        return;
    }

    if (editingIndex !== null) {
        processes[editingIndex] = { processId, arrivalTime, burstTime };
        assignProcessColors(processes);
        resetProcessForm();
        renderProcesses();
        resetResults();
        showProcessStatus("✓ Updated " + processId + " successfully!");
        return;
    }

    processes.push({ processId, arrivalTime, burstTime });
    assignProcessColors(processes);
    resetProcessForm();
    renderProcesses();
    resetResults();
    showProcessStatus("✓ Process " + processId + " added successfully!");
});

// Submit form with Enter key
["processId", "arrivalTime", "burstTime"].forEach((id) => {
    const el = $(id);
    if (el) {
        el.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                $("addProcessBtn").click();
            }
        });
    }
});

function renderProcesses() {
    const table = $("processTable");
    const emptyState = $("processEmptyState");
    const badge = $("processTableCount");
    table.innerHTML = "";

    if (badge) {
        badge.textContent = processes.length + (processes.length === 1 ? " TASK" : " TASKS");
    }

    if (emptyState) {
        emptyState.classList.toggle("hidden", processes.length > 0);
    }

    processes.forEach((process, index) => {
        const row = document.createElement("tr");

        const idCell = document.createElement("td");
        const idWrap = document.createElement("span");
        idWrap.className = "proc-cell-id";
        const swatch = document.createElement("span");
        swatch.className = "proc-swatch";
        swatch.style.background = getProcessColor(process.processId);
        idWrap.append(swatch, document.createTextNode(process.processId));
        idCell.appendChild(idWrap);
        row.appendChild(idCell);

        [process.arrivalTime, process.burstTime].forEach((val) => {
            const cell = document.createElement("td");
            cell.textContent = val;
            row.appendChild(cell);
        });

        const actionCell = document.createElement("td");
        const actions = document.createElement("div");
        actions.className = "table-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "secondary";
        editBtn.textContent = "Edit";
        editBtn.addEventListener("click", () => startEditProcess(index));

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "danger";
        removeBtn.textContent = "Remove";
        removeBtn.addEventListener("click", () => {
            if (editingIndex === index) resetProcessForm();
            const removed = processes[index].processId;
            processes.splice(index, 1);
            renderProcesses();
            resetResults();
            showProcessStatus("Removed " + removed + ".");
            showStatus("Process " + removed + " removed.");
        });

        actions.append(editBtn, removeBtn);
        actionCell.appendChild(actions);
        row.appendChild(actionCell);
        table.appendChild(row);
    });

    updateDashboardMetrics();
}

function loadSampleProcesses() {
    processes = [
        { processId: "P1", arrivalTime: 0, burstTime: 5 },
        { processId: "P2", arrivalTime: 1, burstTime: 3 },
        { processId: "P3", arrivalTime: 2, burstTime: 1 }
    ];
    assignProcessColors(processes);
    resetProcessForm();
    renderProcesses();
    resetResults();
    showProcessStatus("Loaded sample processes: P1, P2, and P3.");
    showStatus("Sample processes loaded (P1, P2, P3). Click Run Simulation to start!");
}

/* ============================================================
   ALGORITHM SELECTION & SIMULATION API
   ============================================================ */

function updateAlgoUI() {
    const algo = $("algorithm").value;
    const isRR = algo === "RR";
    $("quantumContainer").classList.toggle("hidden", !isRR);

    const info = ALGO_INFO[algo] || ALGO_INFO.FCFS;
    if ($("algoTypeBadge")) $("algoTypeBadge").textContent = info.label;
    if ($("algoSummaryTitle")) $("algoSummaryTitle").textContent = info.title;
    if ($("algoSummaryText")) $("algoSummaryText").textContent = info.desc;

    updateDashboardMetrics();
}

$("algorithm").addEventListener("change", updateAlgoUI);

async function simulate(algorithm, quantum) {
    const payload = { algorithm, processes, quantum };
    const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
    });

    let result;
    try {
        result = await response.json();
    } catch {
        throw new Error("Could not reach the C++ simulation server.");
    }

    if (!response.ok || !result.success) {
        throw new Error(result.error || "Simulation failed.");
    }

    return result;
}

async function runCurrentSimulation(silentNavigate = false) {
    if (processes.length === 0) {
        showStatus("Please add at least one process first (or click Load Sample).", true);
        return false;
    }

    const algorithm = $("algorithm").value;
    const quantum = Number($("quantum").value);

    if (algorithm === "RR" && (!Number.isInteger(quantum) || quantum <= 0)) {
        showStatus("Time quantum must be a positive whole number.", true);
        return false;
    }

    $("runBtn").disabled = true;
    showStatus("Running " + algorithm + " simulation on the C++17 engine...");

    try {
        const result = await simulate(algorithm, quantum);
        lastResults = result;
        renderResults(result);
        showStatus("✓ " + result.algorithm + " simulation completed! Check the Gantt chart or open DSA Visualizer.");
        if (!silentNavigate) return true;
        return true;
    } catch (error) {
        showStatus(error.message, true);
        return false;
    } finally {
        $("runBtn").disabled = false;
    }
}

$("runBtn").addEventListener("click", () => runCurrentSimulation());

$("sampleBtn").addEventListener("click", loadSampleProcesses);
if ($("processSampleQuickBtn")) {
    $("processSampleQuickBtn").addEventListener("click", loadSampleProcesses);
}

if ($("overviewQuickStartBtn")) {
    $("overviewQuickStartBtn").addEventListener("click", async () => {
        loadSampleProcesses();
        $("algorithm").value = "FCFS";
        updateAlgoUI();
        showPage("scheduler-control");
        await runCurrentSimulation();
    });
}

if ($("dsaQuickRunBtn")) {
    $("dsaQuickRunBtn").addEventListener("click", async () => {
        if (processes.length === 0) loadSampleProcesses();
        const ok = await runCurrentSimulation(true);
        if (!ok) {
            // Still ensure interactive demos are visible
            initDefaultDsaDemos();
        }
    });
}

$("clearBtn").addEventListener("click", () => {
    processes = [];
    resetProcessForm();
    renderProcesses();
    resetResults();
    $("comparisonTable").innerHTML = "";
    renderEmptyComparisonChart();
    showStatus("All processes cleared.");
});

/* ============================================================
   RENDER RESULTS, GANTT CHART & EXECUTION HISTORY
   ============================================================ */

function renderResults(result) {
    $("avgWaiting").textContent = result.averageWaitingTime.toFixed(2);
    $("avgTurnaround").textContent = result.averageTurnaroundTime.toFixed(2);

    if ($("ganttAlgoLabel")) {
        $("ganttAlgoLabel").textContent = result.algorithm.toUpperCase();
    }

    const table = $("resultTable");
    table.innerHTML = "";

    result.processes.forEach((proc) => {
        const row = document.createElement("tr");

        const idCell = document.createElement("td");
        const idWrap = document.createElement("span");
        idWrap.className = "proc-cell-id";
        const swatch = document.createElement("span");
        swatch.className = "proc-swatch";
        swatch.style.background = getProcessColor(proc.processId);
        idWrap.append(swatch, document.createTextNode(proc.processId));
        idCell.appendChild(idWrap);
        row.appendChild(idCell);

        [
            proc.arrivalTime,
            proc.burstTime,
            proc.startTime,
            proc.completionTime,
            proc.turnaroundTime,
            proc.waitingTime,
            proc.responseTime
        ].forEach((val) => {
            const cell = document.createElement("td");
            cell.textContent = val;
            row.appendChild(cell);
        });

        table.appendChild(row);
    });

    renderGanttChart(result.ganttChart);
    renderSimQuickMetrics(result);
    renderExecutionHistory(result.executionHistory);
    renderDsaVisualizations(result);
}

function renderSimQuickMetrics(result) {
    const strip = $("simQuickMetrics");
    if (!strip) return;
    const blocks = result.ganttChart || [];
    if (blocks.length === 0) {
        strip.classList.add("hidden");
        return;
    }

    const totalTime = blocks[blocks.length - 1].endTime - blocks[0].startTime;
    const busyTime = blocks
        .filter((b) => b.processId !== "IDLE")
        .reduce((sum, b) => sum + (b.endTime - b.startTime), 0);
    const utilization = totalTime > 0 ? (busyTime / totalTime) * 100 : 0;
    const idleTime = Math.max(0, totalTime - busyTime);

    strip.classList.remove("hidden");
    strip.innerHTML = "";

    [
        { label: "Total Timeline", value: totalTime + " u" },
        { label: "CPU Utilization", value: utilization.toFixed(1) + "%" },
        { label: "Idle Time", value: idleTime + " u" },
        { label: "Avg Waiting Time", value: result.averageWaitingTime.toFixed(2) + " u" }
    ].forEach((item) => {
        const card = document.createElement("div");
        card.className = "sim-stat";
        const span = document.createElement("span");
        span.textContent = item.label;
        const strong = document.createElement("strong");
        strong.textContent = item.value;
        card.append(span, strong);
        strip.appendChild(card);
    });
}

function renderGanttChart(blocks) {
    const charts = [$("ganttChart"), $("ganttChartTrace")].filter(Boolean);

    charts.forEach((chart) => {
        chart.innerHTML = "";

        if (!blocks || blocks.length === 0) {
            chart.textContent = "Run a simulation to see the Gantt chart.";
            return;
        }

        const inner = document.createElement("div");
        inner.className = "gantt-inner";

        const barsRow = document.createElement("div");
        barsRow.className = "gantt-bars-row";

        const scaleRow = document.createElement("div");
        scaleRow.className = "gantt-scale-row";

        const seenIds = [];

        blocks.forEach((block, idx) => {
            const duration = Math.max(1, block.endTime - block.startTime);
            const isIdle = block.processId === "IDLE";

            if (!isIdle && !seenIds.includes(block.processId)) {
                seenIds.push(block.processId);
            }

            const el = document.createElement("div");
            el.className = "gantt-block" + (isIdle ? " idle" : "");
            el.style.flex = duration + " 1 0%";
            if (!isIdle) {
                el.style.background = getProcessColor(block.processId);
            }
            el.title = isIdle
                ? "CPU Idle from " + block.startTime + " to " + block.endTime + " (" + duration + " u)"
                : block.processId + ": runs from " + block.startTime + " to " + block.endTime + " (" + duration + " u)";

            const name = document.createElement("strong");
            name.textContent = isIdle ? "IDLE" : block.processId;
            const dur = document.createElement("small");
            dur.textContent = duration + "u";
            el.append(name, dur);
            barsRow.appendChild(el);

            // Aligned time tick cell
            const cell = document.createElement("div");
            cell.className = "gantt-scale-cell";
            cell.style.flex = duration + " 1 0%";

            const tStart = document.createElement("span");
            tStart.className = "gantt-tick-start";
            tStart.textContent = String(block.startTime);
            cell.appendChild(tStart);

            if (idx === blocks.length - 1) {
                const tEnd = document.createElement("span");
                tEnd.className = "gantt-tick-end";
                tEnd.textContent = String(block.endTime);
                cell.appendChild(tEnd);
            }

            scaleRow.appendChild(cell);
        });

        inner.append(barsRow, scaleRow);

        // Color legend
        const legend = document.createElement("div");
        legend.className = "gantt-legend";
        seenIds.forEach((id) => {
            const item = document.createElement("span");
            item.className = "gantt-legend-item";
            const sw = document.createElement("span");
            sw.className = "gantt-legend-swatch";
            sw.style.background = getProcessColor(id);
            item.append(sw, document.createTextNode(id));
            legend.appendChild(item);
        });

        if (blocks.some((b) => b.processId === "IDLE")) {
            const idleItem = document.createElement("span");
            idleItem.className = "gantt-legend-item";
            const sw = document.createElement("span");
            sw.className = "gantt-legend-swatch idle-swatch";
            idleItem.append(sw, document.createTextNode("CPU Idle (waiting for next arrival)"));
            legend.appendChild(idleItem);
        }

        inner.appendChild(legend);
        chart.appendChild(inner);
    });
}

function renderExecutionHistory(history) {
    const container = $("executionHistory");
    container.innerHTML = "";

    const entries = history && Array.isArray(history.processes)
        ? history.processes
        : [];

    if (entries.length === 0) {
        container.textContent = "Run a simulation to see the execution history.";
        return;
    }

    entries.forEach((entry, index) => {
        const item = document.createElement("div");
        item.className = "stack-item" + (index === 0 ? " top" : "");

        const left = document.createElement("div");
        left.className = "stack-item-main";

        const popOrder = document.createElement("span");
        popOrder.className = "stack-pop-order";
        popOrder.textContent = "Pop #" + (index + 1);

        const sw = document.createElement("span");
        sw.className = "proc-swatch";
        sw.style.background = getProcessColor(entry.processId);

        const id = document.createElement("strong");
        id.className = "stack-id";
        id.textContent = entry.processId;

        left.append(popOrder, sw, id);

        const right = document.createElement("div");
        right.className = "stack-item-meta";

        const ct = document.createElement("span");
        ct.className = "stack-ct";
        ct.textContent = "Finished at t = " + entry.completionTime;
        right.appendChild(ct);

        if (index === 0) {
            const badge = document.createElement("span");
            badge.className = "stack-badge top-badge";
            badge.textContent = "TOP · Last Completed";
            right.appendChild(badge);
        } else if (index === entries.length - 1) {
            const badge = document.createElement("span");
            badge.className = "stack-badge bottom-badge";
            badge.textContent = "BOTTOM · First Completed";
            right.appendChild(badge);
        }

        item.append(left, right);
        container.appendChild(item);
    });
}

/* ============================================================
   ALGORITHM COMPARISON
   ============================================================ */

function renderEmptyComparisonChart() {
    const chart = $("comparisonChart");
    if (!chart) return;
    chart.innerHTML = "";
    const p = document.createElement("p");
    p.className = "empty-hint";
    p.textContent = "Click Run Comparison to benchmark FCFS, SJF, and Round Robin on your current processes.";
    chart.appendChild(p);
}

async function runComparison() {
    if (processes.length === 0) {
        showStatus("Please add processes before comparing algorithms.", true);
        if ($("comparisonChart")) {
            $("comparisonChart").textContent = "Add at least one process (or load sample processes) before running a comparison.";
        }
        return;
    }

    const quantum = Number($("quantum").value);
    if (!Number.isInteger(quantum) || quantum <= 0) {
        showStatus("Time quantum must be a positive whole number.", true);
        return;
    }

    if ($("compareBtn")) $("compareBtn").disabled = true;
    if ($("comparePageBtn")) $("comparePageBtn").disabled = true;
    showStatus("Benchmarking FCFS, SJF, and Round Robin...");

    try {
        const results = await Promise.all(
            ["FCFS", "SJF", "RR"].map((algo) => simulate(algo, quantum))
        );

        const minWT = Math.min(...results.map((r) => r.averageWaitingTime));
        const maxVal = Math.max(
            1,
            ...results.map((r) => Math.max(r.averageWaitingTime, r.averageTurnaroundTime))
        );

        // Render Table
        const table = $("comparisonTable");
        table.innerHTML = "";
        results.forEach((r) => {
            const isBest = Math.abs(r.averageWaitingTime - minWT) < 0.001;
            const row = document.createElement("tr");

            const nameTd = document.createElement("td");
            const strong = document.createElement("strong");
            strong.textContent = r.algorithm;
            nameTd.appendChild(strong);

            const wtTd = document.createElement("td");
            wtTd.textContent = r.averageWaitingTime.toFixed(2);

            const tatTd = document.createElement("td");
            tatTd.textContent = r.averageTurnaroundTime.toFixed(2);

            const verdictTd = document.createElement("td");
            if (isBest) {
                const badge = document.createElement("span");
                badge.className = "cmp-winner";
                badge.textContent = "Lowest Waiting Time";
                verdictTd.appendChild(badge);
            } else {
                verdictTd.textContent = "—";
            }

            row.append(nameTd, wtTd, tatTd, verdictTd);
            table.appendChild(row);
        });

        // Render Bar Chart
        const chart = $("comparisonChart");
        if (chart) {
            chart.innerHTML = "";
            results.forEach((r) => {
                const isBest = Math.abs(r.averageWaitingTime - minWT) < 0.001;
                const group = document.createElement("div");
                group.className = "cmp-group";

                const hdr = document.createElement("div");
                hdr.className = "cmp-header";
                const title = document.createElement("strong");
                title.textContent = r.algorithm;
                hdr.appendChild(title);
                if (isBest) {
                    const win = document.createElement("span");
                    win.className = "cmp-winner";
                    win.textContent = "BEST AVG WAIT";
                    hdr.appendChild(win);
                }

                const wtRow = document.createElement("div");
                wtRow.className = "cmp-bar-row";
                wtRow.appendChild(makeTextSpan("Avg Waiting"));
                const wtTrack = document.createElement("div");
                wtTrack.className = "cmp-track";
                const wtFill = document.createElement("div");
                wtFill.className = "cmp-fill wt";
                wtFill.style.width = Math.max(4, (r.averageWaitingTime / maxVal) * 100) + "%";
                wtTrack.appendChild(wtFill);
                const wtVal = makeTextSpan(r.averageWaitingTime.toFixed(2), "cmp-val");
                wtRow.append(wtTrack, wtVal);

                const tatRow = document.createElement("div");
                tatRow.className = "cmp-bar-row";
                tatRow.appendChild(makeTextSpan("Avg Turnaround"));
                const tatTrack = document.createElement("div");
                tatTrack.className = "cmp-track";
                const tatFill = document.createElement("div");
                tatFill.className = "cmp-fill tat";
                tatFill.style.width = Math.max(4, (r.averageTurnaroundTime / maxVal) * 100) + "%";
                tatTrack.appendChild(tatFill);
                const tatVal = makeTextSpan(r.averageTurnaroundTime.toFixed(2), "cmp-val");
                tatRow.append(tatTrack, tatVal);

                group.append(hdr, wtRow, tatRow);
                chart.appendChild(group);
            });
        }

        showStatus("✓ Algorithm comparison completed! Open Comparison tab to inspect the chart.");
    } catch (error) {
        showStatus(error.message, true);
    } finally {
        if ($("compareBtn")) $("compareBtn").disabled = false;
        if ($("comparePageBtn")) $("comparePageBtn").disabled = false;
    }
}

function makeTextSpan(text, cls = "") {
    const s = document.createElement("span");
    if (cls) s.className = cls;
    s.textContent = text;
    return s;
}

$("compareBtn").addEventListener("click", runComparison);
if ($("comparePageBtn")) $("comparePageBtn").addEventListener("click", runComparison);

/* ============================================================
   DSA VISUALIZER — TABS & MASTER LOADER
   ============================================================ */

document.querySelectorAll(".dsa-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
        const filter = tab.dataset.dsaFilter;
        document.querySelectorAll(".dsa-tab").forEach((t) => {
            const active = t === tab;
            t.classList.toggle("active", active);
            t.setAttribute("aria-selected", String(active));
        });

        document.querySelectorAll("[data-dsa-card]").forEach((card) => {
            const key = card.dataset.dsaCard;
            const show = filter === "all" || key === filter;
            card.classList.toggle("hidden", !show);
            card.classList.toggle("focused", filter !== "all" && key === filter);
        });
    });
});

function stopTraceTimers() {
    if (queuePlayTimer) { clearInterval(queuePlayTimer); queuePlayTimer = null; }
    if (cqPlayTimer) { clearInterval(cqPlayTimer); cqPlayTimer = null; }
    if (dllState.walkTimer) { clearInterval(dllState.walkTimer); dllState.walkTimer = null; }
}

function renderDsaVisualizations(result) {
    stopTraceTimers();
    const viz = result.dsaVisualization || {};
    queueStepIndex = 0;
    cqStepIndex = 0;

    if ($("dsaSourceBadge")) $("dsaSourceBadge").textContent = "LIVE C++ TRACE";

    loadDllFromBackend(viz.doublyLinkedList);
    renderQueueViz(viz.queue, result.algorithm);
    renderCircularQueueViz(viz.circularQueue, result.algorithm);
    loadStackFromBackend(viz.stack, result.executionHistory);
    loadBstFromBackend(viz.binarySearchTree);
}

function initDefaultDsaDemos() {
    stopTraceTimers();
    const seed = processes.length > 0
        ? processes
        : [
            { processId: "P1", arrivalTime: 0, burstTime: 5 },
            { processId: "P2", arrivalTime: 1, burstTime: 3 },
            { processId: "P3", arrivalTime: 2, burstTime: 1 }
        ];

    // 1. DLL Demo
    dllState.nodes = seed.map((p) => ({
        processId: p.processId,
        arrivalTime: p.arrivalTime,
        burstTime: p.burstTime
    }));
    dllState.selectedId = dllState.nodes[0]?.processId || null;
    dllState.walkingId = null;
    dllState.isLive = false;
    drawDll();
    setModeTag("dllModeTag", false, "Interactive Demo");
    setBadge("dllBadge", dllState.nodes.length + " coaches", "idle");
    setExplain("dllExplain", "Demo Ready", "", "Click any train coach to inspect its Previous and Next hooks, or add/remove coaches using the controls.");

    // 2. Queue Demo
    queueState.items = seed.map((p) => p.processId);
    queueState.isLive = false;
    queueState.traceActive = false;
    $("queueControls").classList.add("hidden");
    $("queueControls").innerHTML = "";
    drawQueueLine(queueState.items, "Demo Ready");
    setModeTag("queueModeTag", false, "Interactive Demo");
    setBadge("queueBadge", queueState.items.length + " waiting", "idle");
    setExplain("queueExplain", "Demo Ready", "", "This waiting line follows FIFO (First In, First Out). Click Serve Front (Dequeue) to serve " + (queueState.items[0] || "the first person") + ".");

    // 3. Circular Queue Demo (shows reuse right away)
    cqState.capacity = Math.max(5, seed.length + 1);
    cqState.slots = new Array(cqState.capacity).fill(null);
    seed.forEach((p, idx) => { cqState.slots[idx] = p.processId; });
    cqState.front = 0;
    cqState.rear = seed.length % cqState.capacity;
    cqState.size = seed.length;
    cqState.isLive = false;
    cqState.traceActive = false;
    cqState.lastWrapMsg = "";
    $("cqControls").classList.add("hidden");
    $("cqControls").innerHTML = "";
    drawCircularQueueSvg(cqState.slots, cqState.front, cqState.rear, cqState.size, cqState.capacity, false);
    setModeTag("cqModeTag", false, "Interactive Demo");
    setBadge("cqBadge", cqState.size + "/" + cqState.capacity + " seats", "idle");
    setExplain("cqExplain", "Demo Ready", "", "Seats form a rotating carousel. Empty seats are highlighted with dashed outlines so they can be reused after wrapping around!");

    // 4. Stack Demo
    stackState.items = seed.map((p, i) => ({
        processId: p.processId,
        completionTime: (i + 1) * 3
    }));
    stackState.isLive = false;
    drawStackPlates();
    setModeTag("stackModeTag", false, "Interactive Demo");
    setBadge("stackVizBadge", stackState.items.length + " plates", "idle");
    setExplain("stackExplain", "Demo Ready", "", "The last task added sits at the TOP of the pile. Try Push Top or Pop Top to see LIFO in action.");

    // 5. BST Demo (balanced starter so learners see both left and right branches!)
    bstState.nodes = new Map();
    bstState.root = null;
    bstState.searchPath = [];
    bstState.searchFoundId = null;
    bstState.lastSearchSteps = [];
    bstState.isLive = false;
    const starterBstOrder = processes.length > 0
        ? processes.map((p) => p.processId)
        : ["P4", "P2", "P6", "P1", "P3", "P5"];
    starterBstOrder.forEach((id) => insertBstLocal(id));
    drawBst();
    setModeTag("bstModeTag", false, "Interactive Demo");
    setBadge("bstBadge", bstState.nodes.size + " nodes", "idle");
    $("bstSearchStatus").textContent = "";
    $("bstSearchStatus").className = "bst-search-status";
    if ($("bstStepsLog")) $("bstStepsLog").classList.add("hidden");
}

/* ============================================================
   1. DOUBLY LINKED LIST — TRAIN COACHES
   ============================================================ */

function loadDllFromBackend(dll) {
    const nodes = dll && Array.isArray(dll.nodes) ? dll.nodes : [];
    dllState.nodes = nodes.map((n) => ({
        processId: n.processId,
        arrivalTime: n.arrivalTime,
        burstTime: n.burstTime
    }));
    dllState.selectedId = dllState.nodes[0]?.processId || null;
    dllState.walkingId = null;
    dllState.isLive = true;

    setModeTag("dllModeTag", true);
    setBadge("dllBadge", "ACTIVE · " + dllState.nodes.length + " coaches", "active");
    drawDll();
    setExplain(
        "dllExplain",
        "Loaded C++",
        "add",
        "Loaded " + dllState.nodes.length + " connected process coach(es) directly from the C++ Doubly Linked List. Click any coach to inspect its Previous and Next hooks."
    );
}

function drawDll() {
    const container = $("dllViz");
    container.innerHTML = "";
    const nodes = dllState.nodes;

    if (nodes.length === 0) {
        container.textContent = "No coaches on the track right now. Add a task ID above to attach the first coach!";
        $("dllState").textContent = "0 coaches · HEAD = NULL · TAIL = NULL";
        return;
    }

    const scene = document.createElement("div");
    scene.className = "train-scene";

    const trackWrap = document.createElement("div");
    trackWrap.className = "train-track-wrap";

    // Left NULL bumper
    const leftBumper = document.createElement("div");
    leftBumper.className = "train-bumper";
    leftBumper.innerHTML = "<span>NULL</span><small>Start</small>";
    trackWrap.appendChild(leftBumper);

    nodes.forEach((node, idx) => {
        const prevId = idx > 0 ? nodes[idx - 1].processId : null;
        const nextId = idx + 1 < nodes.length ? nodes[idx + 1].processId : null;

        // Coupling link
        const coupler = document.createElement("div");
        coupler.className = "coach-coupler";
        const cLine = document.createElement("span");
        cLine.className = "coupler-line";
        cLine.textContent = idx === 0 ? "←" : "⇄";
        const cLbl = document.createElement("span");
        cLbl.className = "coupler-label";
        cLbl.textContent = idx === 0 ? "PREV" : "PREV/NEXT";
        coupler.append(cLine, cLbl);
        trackWrap.appendChild(coupler);

        const unit = document.createElement("div");
        unit.className = "coach-unit";

        // HEAD / TAIL tags
        const tags = document.createElement("div");
        tags.className = "coach-tags";
        if (idx === 0) {
            const t = document.createElement("span");
            t.className = "coach-tag head";
            t.textContent = "HEAD (FIRST)";
            tags.appendChild(t);
        }
        if (idx === nodes.length - 1) {
            const t = document.createElement("span");
            t.className = "coach-tag tail";
            t.textContent = "TAIL (LAST)";
            tags.appendChild(t);
        }

        // Coach card
        const body = document.createElement("div");
        body.className = "coach-body";
        if (dllState.selectedId === node.processId) body.classList.add("selected");
        if (dllState.walkingId === node.processId) body.classList.add("walking");
        body.setAttribute("role", "button");
        body.setAttribute("tabindex", "0");
        body.setAttribute("aria-label", "Coach " + node.processId);

        const roof = document.createElement("div");
        roof.className = "coach-roof";
        roof.style.background = getProcessColor(node.processId);

        const main = document.createElement("div");
        main.className = "coach-main";
        const pid = document.createElement("div");
        pid.className = "coach-pid";
        pid.textContent = node.processId;
        const stats = document.createElement("div");
        stats.className = "coach-stats";
        stats.textContent = "AT: " + node.arrivalTime + " · BT: " + node.burstTime;
        main.append(pid, stats);

        const hooks = document.createElement("div");
        hooks.className = "coach-hooks";

        const prevHook = document.createElement("div");
        prevHook.className = "coach-hook";
        const prevS = document.createElement("span");
        prevS.textContent = "← PREV";
        const prevV = document.createElement("strong");
        prevV.textContent = prevId || "NULL";
        prevHook.append(prevS, prevV);

        const nextHook = document.createElement("div");
        nextHook.className = "coach-hook";
        const nextS = document.createElement("span");
        nextS.textContent = "NEXT →";
        const nextV = document.createElement("strong");
        nextV.textContent = nextId || "NULL";
        nextHook.append(nextS, nextV);

        hooks.append(prevHook, nextHook);
        body.append(roof, main, hooks);

        const selectCoach = () => {
            dllState.selectedId = node.processId;
            drawDll();
            setExplain(
                "dllExplain",
                "Selected " + node.processId,
                "",
                node.processId + " is coach #" + (idx + 1) + ". Its Previous hook points to " +
                (prevId ? prevId : "NULL (start of train)") + " and its Next hook points to " +
                (nextId ? nextId : "NULL (end of train)") + "."
            );
        };
        body.addEventListener("click", selectCoach);
        body.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                selectCoach();
            }
        });

        const wheels = document.createElement("div");
        wheels.className = "coach-wheels";
        wheels.innerHTML = '<span class="coach-wheel"></span><span class="coach-wheel"></span>';

        unit.append(tags, body, wheels);
        trackWrap.appendChild(unit);
    });

    // Right coupler + NULL bumper
    const rightCoupler = document.createElement("div");
    rightCoupler.className = "coach-coupler";
    rightCoupler.innerHTML = '<span class="coupler-line">→</span><span class="coupler-label">NEXT</span>';
    const rightBumper = document.createElement("div");
    rightBumper.className = "train-bumper";
    rightBumper.innerHTML = "<span>NULL</span><small>End</small>";
    trackWrap.append(rightCoupler, rightBumper);

    const rail = document.createElement("div");
    rail.className = "train-rail";

    scene.append(trackWrap, rail);

    // Selected coach inspector pill
    if (dllState.selectedId) {
        const sIdx = nodes.findIndex((n) => n.processId === dllState.selectedId);
        if (sIdx >= 0) {
            const cur = nodes[sIdx];
            const prevName = sIdx > 0 ? nodes[sIdx - 1].processId : "nothing (HEAD)";
            const nextName = sIdx + 1 < nodes.length ? nodes[sIdx + 1].processId : "nothing (TAIL)";
            const inspector = document.createElement("div");
            inspector.className = "coach-inspector";
            inspector.textContent = "Inspecting Coach " + cur.processId + " (Position " + (sIdx + 1) + " of " + nodes.length + ") — Before it: " + prevName + " · After it: " + nextName + ".";
            scene.appendChild(inspector);
        }
    }

    container.appendChild(scene);

    $("dllState").textContent =
        nodes.length + " coach(es) · HEAD = " + nodes[0].processId + " · TAIL = " + nodes[nodes.length - 1].processId;
}

function insertDllCoach(atFront) {
    const input = $("dllInputId");
    let raw = input.value.trim();
    if (!raw) raw = nextAutoId(dllState.nodes.map((n) => n.processId));
    const check = validateTaskId(raw);
    if (!check.ok) {
        setExplain("dllExplain", "Error", "error", check.error);
        return;
    }
    if (dllState.nodes.some((n) => n.processId.toLowerCase() === check.id.toLowerCase())) {
        setExplain("dllExplain", "Duplicate", "error", check.id + " is already on the train! Try a different task ID.");
        return;
    }

    const newCoach = { processId: check.id, arrivalTime: dllState.nodes.length, burstTime: 3 };
    if (atFront) {
        dllState.nodes.unshift(newCoach);
        dllState.addedFront = true;
    } else {
        dllState.nodes.push(newCoach);
    }

    dllState.selectedId = check.id;
    dllState.isLive = false;
    input.value = "";
    setModeTag("dllModeTag", false, "Practice");
    setBadge("dllBadge", dllState.nodes.length + " coaches", "active");
    drawDll();

    setExplain(
        "dllExplain",
        atFront ? "Insert Front" : "Insert End",
        "add",
        atFront
            ? "Attached " + check.id + " as the new HEAD (front coach). Its Next hook connects to " + (dllState.nodes[1]?.processId || "NULL") + "."
            : "Attached " + check.id + " as the new TAIL (last coach). Its Previous hook connects to " + (dllState.nodes[dllState.nodes.length - 2]?.processId || "NULL") + "."
    );

    if (dllState.addedFront && dllState.walkedBackward) markChallenge("dllChallengeStatus");
}

function walkDll(direction) {
    if (dllState.walkTimer) { clearInterval(dllState.walkTimer); dllState.walkTimer = null; }
    if (dllState.nodes.length === 0) {
        setExplain("dllExplain", "Empty", "error", "Add at least one coach before walking along the train.");
        return;
    }
    const order = direction === "forward"
        ? dllState.nodes.map((n) => n.processId)
        : [...dllState.nodes].reverse().map((n) => n.processId);

    if (direction === "backward") dllState.walkedBackward = true;

    let step = 0;
    dllState.walkingId = order[0];
    drawDll();
    setExplain(
        "dllExplain",
        direction === "forward" ? "Walk →" : "← Walk",
        "walk",
        (direction === "forward" ? "Walking forward from HEAD to TAIL: visiting " : "Walking backward from TAIL to HEAD: visiting ") + order[0] + " (1/" + order.length + ")."
    );

    dllState.walkTimer = setInterval(() => {
        step++;
        if (step >= order.length) {
            clearInterval(dllState.walkTimer);
            dllState.walkTimer = null;
            dllState.walkingId = null;
            drawDll();
            setExplain(
                "dllExplain",
                "Done",
                "found",
                "Finished " + direction + " traversal! Visited order: " + order.join(" → ") + "."
            );
            if (dllState.addedFront && dllState.walkedBackward) markChallenge("dllChallengeStatus");
            return;
        }
        dllState.walkingId = order[step];
        drawDll();
        setExplain(
            "dllExplain",
            direction === "forward" ? "Walk →" : "← Walk",
            "walk",
            "Following the " + (direction === "forward" ? "NEXT" : "PREVIOUS") + " hook to coach " + order[step] + " (" + (step + 1) + "/" + order.length + ")."
        );
    }, 650);
}

$("dllInsertFrontBtn").addEventListener("click", () => insertDllCoach(true));
$("dllInsertEndBtn").addEventListener("click", () => insertDllCoach(false));
$("dllDeleteBtn").addEventListener("click", () => {
    if (dllState.nodes.length === 0) {
        setExplain("dllExplain", "Empty", "error", "There are no coaches left to remove.");
        return;
    }
    const targetId = dllState.selectedId || dllState.nodes[dllState.nodes.length - 1].processId;
    const idx = dllState.nodes.findIndex((n) => n.processId === targetId);
    if (idx === -1) return;
    const prev = idx > 0 ? dllState.nodes[idx - 1].processId : null;
    const next = idx + 1 < dllState.nodes.length ? dllState.nodes[idx + 1].processId : null;
    dllState.nodes.splice(idx, 1);
    dllState.selectedId = dllState.nodes[Math.min(idx, dllState.nodes.length - 1)]?.processId || null;
    dllState.isLive = false;
    setModeTag("dllModeTag", false, "Practice");
    setBadge("dllBadge", dllState.nodes.length + " coaches", dllState.nodes.length ? "active" : "idle");
    drawDll();
    setExplain(
        "dllExplain",
        "Removed " + targetId,
        "remove",
        "Unhooked " + targetId + " from the train. " +
        (prev && next ? prev + " and " + next + " are now linked directly together!" : "The remaining coaches stay connected smoothly.")
    );
});
$("dllWalkFwdBtn").addEventListener("click", () => walkDll("forward"));
$("dllWalkBwdBtn").addEventListener("click", () => walkDll("backward"));
$("dllResetBtn").addEventListener("click", () => {
    if (dllState.walkTimer) { clearInterval(dllState.walkTimer); dllState.walkTimer = null; }
    dllState.walkingId = null;
    if (lastResults?.dsaVisualization?.doublyLinkedList) {
        loadDllFromBackend(lastResults.dsaVisualization.doublyLinkedList);
    } else {
        const seed = processes.length > 0 ? processes : [
            { processId: "P1", arrivalTime: 0, burstTime: 5 },
            { processId: "P2", arrivalTime: 1, burstTime: 3 },
            { processId: "P3", arrivalTime: 2, burstTime: 1 }
        ];
        dllState.nodes = seed.map((p) => ({ ...p }));
        dllState.selectedId = dllState.nodes[0]?.processId || null;
        setModeTag("dllModeTag", false, "Interactive Demo");
        drawDll();
        setExplain("dllExplain", "Reset", "", "Train restored to its starting coaches.");
    }
});

/* ============================================================
   2. QUEUE — PEOPLE WAITING IN A LINE (FIFO)
   ============================================================ */

function drawQueueLine(items, opLabel) {
    const container = $("queueViz");
    container.innerHTML = "";

    const scene = document.createElement("div");
    scene.className = "queue-scene";

    const banner = document.createElement("div");
    banner.className = "fifo-banner";
    banner.innerHTML = "<span><strong>FIFO</strong> = First In, First Out</span><span>← Leaves from FRONT · Joins at REAR →</span>";
    scene.appendChild(banner);

    const laneWrap = document.createElement("div");
    laneWrap.className = "queue-lane-wrap";

    const counter = document.createElement("div");
    counter.className = "queue-counter-box";
    counter.innerHTML = "<span>SERVICE DESK</span><strong>CPU Counter</strong>";

    const exitArrow = document.createElement("span");
    exitArrow.className = "queue-arrow-left";
    exitArrow.textContent = "←";

    const line = document.createElement("div");
    line.className = "queue-line";

    if (!items || items.length === 0) {
        const empty = document.createElement("div");
        empty.className = "queue-empty-msg";
        empty.textContent = "The waiting line is empty! (FRONT = NULL, REAR = NULL)";
        line.appendChild(empty);
    } else {
        items.forEach((procId, idx) => {
            const isFront = idx === 0;
            const isRear = idx === items.length - 1;
            const color = getProcessColor(procId);

            const card = document.createElement("div");
            card.className = "person-card";
            if (isFront) card.classList.add("front");
            if (isRear) card.classList.add("rear");

            const badges = document.createElement("div");
            badges.className = "person-badges";
            if (isFront) {
                const b = document.createElement("span");
                b.className = "person-badge front";
                b.textContent = "FRONT";
                badges.appendChild(b);
            }
            if (isRear) {
                const b = document.createElement("span");
                b.className = "person-badge rear";
                b.textContent = "REAR";
                badges.appendChild(b);
            }

            const avatar = document.createElement("div");
            avatar.className = "person-avatar";
            avatar.style.background = color;
            avatar.textContent = procId.slice(0, 2).toUpperCase();

            const shoulders = document.createElement("div");
            shoulders.className = "person-shoulders";
            shoulders.style.background = color;

            const pid = document.createElement("div");
            pid.className = "person-id";
            pid.textContent = procId;

            const pos = document.createElement("div");
            pos.className = "person-pos";
            pos.textContent = isFront ? "Next up" : "Wait #" + (idx + 1);

            card.append(badges, avatar, shoulders, pid, pos);
            line.appendChild(card);
        });
    }

    const enterArrow = document.createElement("span");
    enterArrow.className = "queue-arrow-left";
    enterArrow.textContent = "←";

    const entrance = document.createElement("div");
    entrance.className = "queue-entrance-box";
    entrance.innerHTML = "<strong>JOIN HERE</strong><span>Back of line</span>";

    laneWrap.append(counter, exitArrow, line, enterArrow, entrance);
    scene.appendChild(laneWrap);
    container.appendChild(scene);

    $("queueState").textContent = items.length === 0
        ? "Empty line · FRONT = NULL · REAR = NULL"
        : items.length + " waiting · FRONT = " + items[0] + " · REAR = " + items[items.length - 1];
}

function renderQueueViz(queueData, algorithmName) {
    const controls = $("queueControls");
    controls.innerHTML = "";
    const events = queueData && Array.isArray(queueData.events) ? queueData.events : [];
    const active = Boolean(queueData && queueData.usedInCurrentAlgorithm && events.length > 0);

    if (!active) {
        queueState.traceActive = false;
        controls.classList.add("hidden");
        setModeTag("queueModeTag", false, "Practice Mode");
        setBadge("queueBadge", "Used in FCFS", "inactive");
        if (queueState.items.length === 0) queueState.items = processes.map((p) => p.processId);
        drawQueueLine(queueState.items);
        setExplain(
            "queueExplain",
            "Note",
            "",
            algorithmName + " does not use the basic FIFO Queue. Run FCFS to replay real C++ operations, or practice with the buttons above!"
        );
        return;
    }

    queueState.traceActive = true;
    queueState.isLive = true;
    setModeTag("queueModeTag", true);
    setBadge("queueBadge", "ACTIVE · FCFS", "active");
    controls.classList.remove("hidden");

    const drawStep = () => {
        const ev = events[queueStepIndex];
        queueState.items = [...ev.items];
        controls.innerHTML = "";

        const lbl = document.createElement("span");
        lbl.className = "dsa-controls-label";
        lbl.textContent = "C++ TRACE:";

        const prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "secondary";
        prevBtn.textContent = "◀ Prev";
        prevBtn.disabled = queueStepIndex === 0;
        prevBtn.addEventListener("click", () => {
            if (queuePlayTimer) { clearInterval(queuePlayTimer); queuePlayTimer = null; }
            if (queueStepIndex > 0) { queueStepIndex--; drawStep(); }
        });

        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "secondary";
        nextBtn.textContent = "Next ▶";
        nextBtn.disabled = queueStepIndex === events.length - 1;
        nextBtn.addEventListener("click", () => {
            if (queuePlayTimer) { clearInterval(queuePlayTimer); queuePlayTimer = null; }
            if (queueStepIndex < events.length - 1) { queueStepIndex++; drawStep(); }
        });

        const playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.className = "btn-primary";
        playBtn.textContent = queuePlayTimer ? "❚❚ Pause" : "▷ Auto Play";
        playBtn.addEventListener("click", () => {
            if (queuePlayTimer) {
                clearInterval(queuePlayTimer);
                queuePlayTimer = null;
                drawStep();
                return;
            }
            if (queueStepIndex >= events.length - 1) queueStepIndex = 0;
            queuePlayTimer = setInterval(() => {
                if (queueStepIndex < events.length - 1) {
                    queueStepIndex++;
                    drawStep();
                } else {
                    clearInterval(queuePlayTimer);
                    queuePlayTimer = null;
                    drawStep();
                }
            }, 900);
            drawStep();
        });

        const info = document.createElement("span");
        info.className = "dsa-step-info";
        info.textContent = "Step " + (queueStepIndex + 1) + " / " + events.length;

        controls.append(lbl, prevBtn, nextBtn, playBtn, info);
        drawQueueLine(ev.items);

        if (ev.operation === "enqueue") {
            setExplain(
                "queueExplain",
                "Enqueue " + ev.processId,
                "enqueue",
                ev.processId + " arrived and joined the REAR (back) of the line. There are now " + ev.size + " process(es) waiting."
            );
        } else {
            queueState.dequeuedOnce = true;
            markChallenge("queueChallengeStatus");
            const nextFront = ev.items.length > 0 ? ev.items[0] + " is now at the FRONT waiting next." : "The line is now empty.";
            setExplain(
                "queueExplain",
                "Dequeue " + ev.processId,
                "dequeue",
                ev.processId + " was at the FRONT of the queue, so it was served first and removed! " + nextFront
            );
        }
    };

    drawStep();
}

$("queueEnqueueBtn").addEventListener("click", () => {
    if (queuePlayTimer) { clearInterval(queuePlayTimer); queuePlayTimer = null; }
    const input = $("queueInputId");
    let raw = input.value.trim();
    if (!raw) raw = nextAutoId(queueState.items);
    const check = validateTaskId(raw);
    if (!check.ok) {
        setExplain("queueExplain", "Error", "error", check.error);
        return;
    }
    queueState.items.push(check.id);
    queueState.isLive = false;
    input.value = "";
    setModeTag("queueModeTag", false, "Practice");
    setBadge("queueBadge", queueState.items.length + " waiting", "active");
    drawQueueLine(queueState.items);
    setExplain(
        "queueExplain",
        "Enqueue " + check.id,
        "enqueue",
        check.id + " joined the back of the line (REAR). It will wait until everyone ahead of it is served."
    );
});

$("queueDequeueBtn").addEventListener("click", () => {
    if (queuePlayTimer) { clearInterval(queuePlayTimer); queuePlayTimer = null; }
    if (queueState.items.length === 0) {
        setExplain("queueExplain", "Empty", "error", "The line is already empty — nobody is waiting to be served!");
        return;
    }
    const served = queueState.items.shift();
    queueState.isLive = false;
    queueState.dequeuedOnce = true;
    markChallenge("queueChallengeStatus");
    setModeTag("queueModeTag", false, "Practice");
    setBadge("queueBadge", queueState.items.length + " waiting", queueState.items.length ? "active" : "idle");
    drawQueueLine(queueState.items);
    const nextMsg = queueState.items.length > 0
        ? queueState.items[0] + " moved up to become the new FRONT."
        : "Everyone has been served — the queue is now empty!";
    setExplain(
        "queueExplain",
        "Dequeue " + served,
        "dequeue",
        served + " was at the FRONT of the queue, so it was removed first. " + nextMsg
    );
});

$("queueResetBtn").addEventListener("click", () => {
    if (queuePlayTimer) { clearInterval(queuePlayTimer); queuePlayTimer = null; }
    queueStepIndex = 0;
    if (lastResults?.dsaVisualization?.queue?.usedInCurrentAlgorithm) {
        renderQueueViz(lastResults.dsaVisualization.queue, lastResults.algorithm);
    } else {
        queueState.items = processes.length > 0
            ? processes.map((p) => p.processId)
            : ["P1", "P2", "P3"];
        setModeTag("queueModeTag", false, "Interactive Demo");
        drawQueueLine(queueState.items);
        setExplain("queueExplain", "Reset", "", "Line restored to starting waiting order.");
    }
});

/* ============================================================
   3. CIRCULAR QUEUE — ROTATING CAROUSEL (ROUND ROBIN)
   ============================================================ */

function drawCircularQueueSvg(slots, frontIndex, rearIndex, size, capacity, isWrapEvent) {
    const container = $("cqViz");
    container.innerHTML = "";

    const layout = document.createElement("div");
    layout.className = "cq-layout";

    const svgSize = 400;
    const cx = svgSize / 2;
    const cy = svgSize / 2;
    const ringRadius = capacity <= 1 ? 0 : 128;
    const nodeRadius = capacity > 8 ? 22 : capacity > 6 ? 26 : 31;

    const svg = createSvgElement("svg", {
        viewBox: "0 0 " + svgSize + " " + svgSize,
        class: "cq-svg",
        role: "img",
        "aria-label": "Circular Queue carousel showing occupied and empty seats"
    });

    const defs = createSvgElement("defs");
    const marker = createSvgElement("marker", {
        id: "cqArrowHead",
        viewBox: "0 0 10 10",
        refX: 8,
        refY: 5,
        markerWidth: 7,
        markerHeight: 7,
        orient: "auto"
    });
    marker.appendChild(createSvgElement("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: "#38BDF8" }));
    defs.appendChild(marker);

    const wrapMarker = createSvgElement("marker", {
        id: "cqWrapArrow",
        viewBox: "0 0 10 10",
        refX: 8,
        refY: 5,
        markerWidth: 8,
        markerHeight: 8,
        orient: "auto"
    });
    wrapMarker.appendChild(createSvgElement("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: "#FBBF24" }));
    defs.appendChild(wrapMarker);
    svg.appendChild(defs);

    // Carousel outer track ring
    if (capacity > 1) {
        svg.appendChild(createSvgElement("circle", {
            cx, cy, r: ringRadius,
            fill: "none",
            stroke: "rgba(148, 163, 184, 0.2)",
            "stroke-width": 14
        }));
        svg.appendChild(createSvgElement("circle", {
            cx, cy, r: ringRadius,
            fill: "none",
            stroke: isWrapEvent ? "#FBBF24" : "#334155",
            "stroke-width": 2,
            "stroke-dasharray": "6 6"
        }));
    }

    const pos = [];
    for (let i = 0; i < capacity; i++) {
        const angle = -Math.PI / 2 + (2 * Math.PI * i) / capacity;
        pos.push({
            x: cx + ringRadius * Math.cos(angle),
            y: cy + ringRadius * Math.sin(angle),
            angle
        });
    }

    // Curved clockwise directional arrows
    if (capacity > 1) {
        for (let i = 0; i < capacity; i++) {
            const startA = pos[i].angle + (nodeRadius + 6) / ringRadius;
            let endBase = pos[(i + 1) % capacity].angle;
            if (endBase <= pos[i].angle) endBase += 2 * Math.PI;
            const endA = endBase - (nodeRadius + 10) / ringRadius;
            if (endA <= startA) continue;

            const isLastToFirst = i === capacity - 1;
            const x1 = cx + ringRadius * Math.cos(startA);
            const y1 = cy + ringRadius * Math.sin(startA);
            const x2 = cx + ringRadius * Math.cos(endA);
            const y2 = cy + ringRadius * Math.sin(endA);

            svg.appendChild(createSvgElement("path", {
                d: "M " + x1.toFixed(1) + " " + y1.toFixed(1) +
                   " A " + ringRadius + " " + ringRadius + " 0 0 1 " +
                   x2.toFixed(1) + " " + y2.toFixed(1),
                fill: "none",
                stroke: isLastToFirst ? "#FBBF24" : "#38BDF8",
                "stroke-width": isLastToFirst ? (isWrapEvent ? 3.5 : 2.5) : 1.8,
                "marker-end": isLastToFirst ? "url(#cqWrapArrow)" : "url(#cqArrowHead)"
            }));
        }
    }

    // Center hub
    svg.appendChild(createSvgElement("circle", {
        cx, cy, r: capacity > 1 ? 54 : 0,
        fill: "#0F172A",
        stroke: isWrapEvent ? "#FBBF24" : "rgba(56,189,248,0.28)",
        "stroke-width": isWrapEvent ? 2.5 : 1.5
    }));

    if (capacity > 1) {
        const h1 = createSvgElement("text", { x: cx, y: cy - 10, "text-anchor": "middle", fill: "#F1F5F9", "font-size": 15, "font-weight": 800 });
        h1.textContent = size + " / " + capacity;
        const h2 = createSvgElement("text", { x: cx, y: cy + 8, "text-anchor": "middle", fill: "#8FA3BF", "font-size": 10.5 });
        h2.textContent = "seats filled";
        const h3 = createSvgElement("text", { x: cx, y: cy + 24, "text-anchor": "middle", fill: isWrapEvent ? "#FBBF24" : "#22D3EE", "font-size": 9.5, "font-weight": 700 });
        h3.textContent = isWrapEvent ? "WRAPPED!" : "(idx + 1) mod " + capacity;
        svg.append(h1, h2, h3);
    }

    // Draw carousel seats
    for (let i = 0; i < capacity; i++) {
        const val = slots[i];
        const p = pos[i];
        const isFront = i === frontIndex;
        const isRear = i === rearIndex;

        let stroke = val ? getProcessColor(val) : "#475569";
        if (isFront && isRear) stroke = "#34D399";
        else if (isFront) stroke = "#22D3EE";
        else if (isRear) stroke = "#FBBF24";

        svg.appendChild(createSvgElement("circle", {
            cx: p.x, cy: p.y, r: nodeRadius,
            fill: val ? "#16243D" : "#0B1120",
            stroke,
            "stroke-width": (isFront || isRear) ? 3.5 : 2,
            "stroke-dasharray": val ? "none" : "5 4"
        }));

        const t = createSvgElement("text", {
            x: p.x, y: p.y + (val ? 5 : 4),
            "text-anchor": "middle",
            fill: val ? "#FFFFFF" : "#64748B",
            "font-size": val ? (capacity > 8 ? 11 : 13.5) : 10,
            "font-weight": val ? 800 : 600
        });
        t.textContent = val || "FREE";
        svg.appendChild(t);

        // Outer seat index + pointer tags
        const labelR = ringRadius + nodeRadius + 22;
        const lx = capacity === 1 ? cx : cx + labelR * Math.cos(p.angle);
        const ly = capacity === 1 ? cy + nodeRadius + 22 : cy + labelR * Math.sin(p.angle);

        const tags = ["[" + i + "]"];
        if (isFront) tags.push("FRONT");
        if (isRear) tags.push("REAR");

        const idxTxt = createSvgElement("text", {
            x: lx, y: ly + 4,
            "text-anchor": "middle",
            fill: (isFront && isRear) ? "#34D399" : isFront ? "#22D3EE" : isRear ? "#FBBF24" : "#8FA3BF",
            "font-size": 10.5,
            "font-weight": (isFront || isRear) ? 800 : 600
        });
        idxTxt.textContent = tags.join(" · ");
        svg.appendChild(idxTxt);
    }

    // Side Legend & Linear Seat Strip
    const side = document.createElement("div");
    side.className = "cq-side-info";

    const legend = document.createElement("div");
    legend.className = "cq-legend";
    [
        { cls: "front", text: "FRONT [" + frontIndex + "] — next task to run" },
        { cls: "rear", text: "REAR [" + rearIndex + "] — next open seat for joining" },
        { cls: "occupied", text: "Occupied seat — task waiting for its turn" },
        { cls: "empty", text: "FREE seat — empty & reusable after wrap-around!" }
    ].forEach((row) => {
        const div = document.createElement("div");
        div.className = "cq-legend-row";
        const dot = document.createElement("i");
        dot.className = "cq-dot " + row.cls;
        div.append(dot, document.createTextNode(row.text));
        legend.appendChild(div);
    });
    side.appendChild(legend);

    if (isWrapEvent || cqState.lastWrapMsg) {
        const alert = document.createElement("div");
        alert.className = "cq-wrap-alert";
        alert.textContent = isWrapEvent
            ? "↻ Wrap-around! After seat [" + (capacity - 1) + "], the carousel arrow looped straight back to seat [0] to reuse freed space — zero memory wasted!"
            : cqState.lastWrapMsg;
        side.appendChild(alert);
    }

    const whyStrip = document.createElement("div");
    whyStrip.className = "cq-slot-strip";
    for (let i = 0; i < capacity; i++) {
        const chip = document.createElement("div");
        chip.className = "cq-slot-chip" + (!slots[i] ? " empty" : "") + (i === frontIndex ? " front" : "") + (i === rearIndex ? " rear" : "");
        const top = document.createElement("small");
        top.textContent = "[" + i + "]";
        const val = document.createElement("strong");
        val.textContent = slots[i] || "Free";
        chip.append(top, val);
        whyStrip.appendChild(chip);
    }
    side.appendChild(whyStrip);

    layout.append(svg, side);
    container.appendChild(layout);

    $("cqState").textContent =
        size + " / " + capacity + " seats filled · FRONT = [" + frontIndex + "] · REAR = [" + rearIndex + "]";
}

function renderCircularQueueViz(cqData, algorithmName) {
    const controls = $("cqControls");
    controls.innerHTML = "";
    const events = cqData && Array.isArray(cqData.events) ? cqData.events : [];
    const active = Boolean(cqData && cqData.usedInCurrentAlgorithm && events.length > 0);

    if (!active) {
        cqState.traceActive = false;
        controls.classList.add("hidden");
        setModeTag("cqModeTag", false, "Practice Mode");
        setBadge("cqBadge", "Used in Round Robin", "inactive");
        drawCircularQueueSvg(cqState.slots, cqState.front, cqState.rear, cqState.size, cqState.capacity, false);
        setExplain(
            "cqExplain",
            "Note",
            "",
            algorithmName + " does not use the Circular Queue. Select Round Robin and run to see real wrap-around traces, or practice right here!"
        );
        return;
    }

    cqState.traceActive = true;
    cqState.isLive = true;
    setModeTag("cqModeTag", true);
    setBadge("cqBadge", "ACTIVE · RR (Q=" + cqData.timeQuantum + ")", "active");
    controls.classList.remove("hidden");

    const drawStep = () => {
        const ev = events[cqStepIndex];
        const cap = ev.capacity || cqData.capacity || ev.items.length;
        const wrapped = (ev.operation === "requeue" || ev.operation === "enqueue") && ev.rearIndex === 0 && cap > 1;
        if (wrapped) {
            cqState.wrappedOnce = true;
            markChallenge("cqChallengeStatus");
        }

        // Sync sandbox copy
        cqState.slots = [...ev.items];
        cqState.front = ev.frontIndex;
        cqState.rear = ev.rearIndex;
        cqState.size = ev.size;
        cqState.capacity = cap;

        controls.innerHTML = "";
        const lbl = document.createElement("span");
        lbl.className = "dsa-controls-label";
        lbl.textContent = "C++ TRACE:";

        const prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "secondary";
        prevBtn.textContent = "◀ Prev";
        prevBtn.disabled = cqStepIndex === 0;
        prevBtn.addEventListener("click", () => {
            if (cqPlayTimer) { clearInterval(cqPlayTimer); cqPlayTimer = null; }
            if (cqStepIndex > 0) { cqStepIndex--; drawStep(); }
        });

        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "secondary";
        nextBtn.textContent = "Next ▶";
        nextBtn.disabled = cqStepIndex === events.length - 1;
        nextBtn.addEventListener("click", () => {
            if (cqPlayTimer) { clearInterval(cqPlayTimer); cqPlayTimer = null; }
            if (cqStepIndex < events.length - 1) { cqStepIndex++; drawStep(); }
        });

        const playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.className = "btn-primary";
        playBtn.textContent = cqPlayTimer ? "❚❚ Pause" : "▷ Auto Play";
        playBtn.addEventListener("click", () => {
            if (cqPlayTimer) {
                clearInterval(cqPlayTimer);
                cqPlayTimer = null;
                drawStep();
                return;
            }
            if (cqStepIndex >= events.length - 1) cqStepIndex = 0;
            cqPlayTimer = setInterval(() => {
                if (cqStepIndex < events.length - 1) {
                    cqStepIndex++;
                    drawStep();
                } else {
                    clearInterval(cqPlayTimer);
                    cqPlayTimer = null;
                    drawStep();
                }
            }, 950);
            drawStep();
        });

        const info = document.createElement("span");
        info.className = "dsa-step-info";
        info.textContent = "Step " + (cqStepIndex + 1) + " / " + events.length;

        controls.append(lbl, prevBtn, nextBtn, playBtn, info);
        drawCircularQueueSvg(ev.items, ev.frontIndex, ev.rearIndex, ev.size, cap, wrapped);

        if (ev.operation === "requeue") {
            const placedAt = (ev.rearIndex + cap - 1) % cap;
            setExplain(
                "cqExplain",
                "Requeue " + ev.processId,
                wrapped ? "wrap" : "requeue",
                ev.processId + " used its time turn and still had work left, so it rode back onto seat [" + placedAt + "]! Next open seat is [" + ev.rearIndex + "]."
            );
        } else if (ev.operation === "enqueue") {
            setExplain(
                "cqExplain",
                "Enqueue " + ev.processId,
                wrapped ? "wrap" : "enqueue",
                "Seated " + ev.processId + " on the carousel. " +
                (wrapped ? "REAR wrapped all the way back to seat [0]!" : "Next open seat is REAR [" + ev.rearIndex + "].")
            );
        } else {
            setExplain(
                "cqExplain",
                "Dequeue " + ev.processId,
                "dequeue",
                ev.processId + " left the carousel from the front for its CPU turn, freeing its seat to be reused later!"
            );
        }
    };

    drawStep();
}

$("cqEnqueueBtn").addEventListener("click", () => {
    if (cqPlayTimer) { clearInterval(cqPlayTimer); cqPlayTimer = null; }
    if (cqState.size >= cqState.capacity) {
        setExplain("cqExplain", "Full!", "error", "All " + cqState.capacity + " seats on the carousel are occupied. Dequeue the front seat first to free a spot!");
        return;
    }
    const input = $("cqInputId");
    let raw = input.value.trim();
    if (!raw) raw = nextAutoId(cqState.slots.filter(Boolean));
    const check = validateTaskId(raw);
    if (!check.ok) {
        setExplain("cqExplain", "Error", "error", check.error);
        return;
    }
    const placedAt = cqState.rear;
    cqState.slots[placedAt] = check.id;
    cqState.rear = (cqState.rear + 1) % cqState.capacity;
    cqState.size++;
    const wrapped = placedAt === cqState.capacity - 1 && cqState.rear === 0;
    if (wrapped) {
        cqState.wrappedOnce = true;
        cqState.lastWrapMsg = "Nice! You triggered a wrap-around — REAR moved from [" + placedAt + "] straight back to [0]!";
        markChallenge("cqChallengeStatus");
    }
    input.value = "";
    setModeTag("cqModeTag", false, "Practice");
    setBadge("cqBadge", cqState.size + "/" + cqState.capacity + " seats", "active");
    drawCircularQueueSvg(cqState.slots, cqState.front, cqState.rear, cqState.size, cqState.capacity, wrapped);
    setExplain(
        "cqExplain",
        wrapped ? "Wrap + Enqueue" : "Enqueue " + check.id,
        wrapped ? "wrap" : "enqueue",
        "Placed " + check.id + " into seat [" + placedAt + "]. " +
        (wrapped ? "REAR wrapped around from the last seat back to [0] to reuse freed space!" : "REAR moved clockwise to [" + cqState.rear + "].")
    );
});

$("cqDequeueBtn").addEventListener("click", () => {
    if (cqPlayTimer) { clearInterval(cqPlayTimer); cqPlayTimer = null; }
    if (cqState.size === 0) {
        setExplain("cqExplain", "Empty!", "error", "The carousel has no riders left! Enqueue a task first.");
        return;
    }
    const freed = cqState.front;
    const removed = cqState.slots[freed];
    cqState.slots[freed] = null;
    cqState.front = (cqState.front + 1) % cqState.capacity;
    cqState.size--;
    if (cqState.size === 0) { cqState.front = 0; cqState.rear = 0; }
    setModeTag("cqModeTag", false, "Practice");
    setBadge("cqBadge", cqState.size + "/" + cqState.capacity + " seats", cqState.size ? "active" : "idle");
    drawCircularQueueSvg(cqState.slots, cqState.front, cqState.rear, cqState.size, cqState.capacity, false);
    setExplain(
        "cqExplain",
        "Dequeue " + removed,
        "dequeue",
        removed + " stepped off seat [" + freed + "], marking it FREE so a future task can reuse it without shifting anyone else!"
    );
});

$("cqRequeueBtn").addEventListener("click", () => {
    if (cqPlayTimer) { clearInterval(cqPlayTimer); cqPlayTimer = null; }
    if (cqState.size === 0) {
        setExplain("cqExplain", "Empty!", "error", "Add at least one task before rotating it around the carousel.");
        return;
    }
    const fromSeat = cqState.front;
    const task = cqState.slots[fromSeat];
    cqState.slots[fromSeat] = null;
    cqState.front = (cqState.front + 1) % cqState.capacity;
    const toSeat = cqState.rear;
    cqState.slots[toSeat] = task;
    cqState.rear = (cqState.rear + 1) % cqState.capacity;
    const wrapped = toSeat === cqState.capacity - 1 && cqState.rear === 0;
    if (wrapped) {
        cqState.wrappedOnce = true;
        cqState.lastWrapMsg = "↻ Wrap-around triggered during Requeue! Seat [0] is now next in line for reuse.";
        markChallenge("cqChallengeStatus");
    }
    setModeTag("cqModeTag", false, "Practice");
    drawCircularQueueSvg(cqState.slots, cqState.front, cqState.rear, cqState.size, cqState.capacity, wrapped);
    setExplain(
        "cqExplain",
        "Requeue " + task,
        wrapped ? "wrap" : "requeue",
        task + " took a Round Robin turn from seat [" + fromSeat + "] and wrapped around to seat [" + toSeat + "] so everyone else gets a fair turn!"
    );
});

$("cqResetBtn").addEventListener("click", () => {
    if (cqPlayTimer) { clearInterval(cqPlayTimer); cqPlayTimer = null; }
    cqStepIndex = 0;
    cqState.lastWrapMsg = "";
    if (lastResults?.dsaVisualization?.circularQueue?.usedInCurrentAlgorithm) {
        renderCircularQueueViz(lastResults.dsaVisualization.circularQueue, lastResults.algorithm);
    } else {
        const seed = processes.length > 0 ? processes : [
            { processId: "P1" }, { processId: "P2" }, { processId: "P3" }
        ];
        cqState.capacity = Math.max(5, seed.length + 1);
        cqState.slots = new Array(cqState.capacity).fill(null);
        seed.forEach((p, idx) => { cqState.slots[idx] = p.processId; });
        cqState.front = 0;
        cqState.rear = seed.length % cqState.capacity;
        cqState.size = seed.length;
        setModeTag("cqModeTag", false, "Interactive Demo");
        drawCircularQueueSvg(cqState.slots, cqState.front, cqState.rear, cqState.size, cqState.capacity, false);
        setExplain("cqExplain", "Reset", "", "Carousel reset to starting seats.");
    }
});

/* ============================================================
   4. STACK — PILE OF PLATES (LIFO)
   ============================================================ */

function loadStackFromBackend(stackData, executionHistory) {
    const popped = executionHistory && Array.isArray(executionHistory.processes)
        ? executionHistory.processes
        : [];
    // popped is top -> bottom; reverse to store bottom -> top
    stackState.items = [...popped].reverse().map((p) => ({
        processId: p.processId,
        completionTime: p.completionTime
    }));
    stackState.isLive = true;
    setModeTag("stackModeTag", true);
    setBadge("stackVizBadge", "ACTIVE · LIFO (" + stackState.items.length + ")", "active");
    drawStackPlates();
    if (stackState.items.length > 0) {
        const top = stackState.items[stackState.items.length - 1];
        setExplain(
            "stackExplain",
            "Loaded C++",
            "push",
            "NEON pushed each finished process onto this Stack. " + top.processId + " finished last (t=" + top.completionTime + "), so it sits on TOP!"
        );
    }
}

function drawStackPlates() {
    const container = $("stackViz");
    container.innerHTML = "";

    const wrap = document.createElement("div");
    wrap.className = "stack-diagram";

    const pill = document.createElement("span");
    pill.className = "stack-lifo-pill";
    pill.textContent = "LIFO = Last In, First Out (Top Only!)";
    wrap.appendChild(pill);

    const well = document.createElement("div");
    well.className = "stack-well";

    const openLbl = document.createElement("span");
    openLbl.className = "stack-open-label";
    openLbl.textContent = "↓ Push & Pop only here ↓";
    well.appendChild(openLbl);

    if (stackState.items.length === 0) {
        const empty = document.createElement("div");
        empty.className = "queue-empty-msg";
        empty.textContent = "No plates in the pile! (TOP = NULL)";
        well.appendChild(empty);
    } else {
        // Render top plate first visually
        const topDown = [...stackState.items].reverse();
        topDown.forEach((entry, idx) => {
            const isTop = idx === 0;
            const isBottom = idx === topDown.length - 1;
            const row = document.createElement("div");
            row.className = "stack-plate-row";

            const plate = document.createElement("div");
            plate.className = "stack-plate" + (isTop ? " top-plate" : "");
            if (!isTop) plate.style.borderColor = getProcessColor(entry.processId);

            const id = document.createElement("strong");
            id.textContent = entry.processId;

            const info = document.createElement("small");
            if (isTop && isBottom) info.textContent = "ONLY PLATE · t=" + entry.completionTime;
            else if (isTop) info.textContent = "TOP · Last added";
            else if (isBottom) info.textContent = "BOTTOM · First added";
            else info.textContent = "t=" + entry.completionTime;

            plate.append(id, info);
            row.appendChild(plate);

            if (isTop) {
                const arrow = document.createElement("span");
                arrow.className = "stack-top-arrow";
                arrow.textContent = "← TOP";
                row.appendChild(arrow);
            }

            well.appendChild(row);
        });
    }

    wrap.appendChild(well);

    const meta = document.createElement("div");
    meta.className = "stack-diagram-meta";
    const pushStr = stackState.items.map((x) => x.processId).join(" → ") || "None";
    const popStr = [...stackState.items].reverse().map((x) => x.processId).join(" → ") || "None";
    const p1 = document.createElement("span");
    p1.innerHTML = "<strong>PUSH order (bottom→top):</strong> ";
    p1.appendChild(document.createTextNode(pushStr));
    const p2 = document.createElement("span");
    p2.innerHTML = "<strong>POP order (top→bottom):</strong> ";
    p2.appendChild(document.createTextNode(popStr));
    meta.append(p1, p2);
    wrap.appendChild(meta);

    container.appendChild(wrap);

    const topItem = stackState.items[stackState.items.length - 1];
    $("stackState").textContent = stackState.items.length === 0
        ? "0 plates · Stack is empty"
        : stackState.items.length + " plate(s) · TOP = " + topItem.processId;
}

$("stackPushBtn").addEventListener("click", () => {
    const input = $("stackInputId");
    let raw = input.value.trim();
    if (!raw) raw = nextAutoId(stackState.items.map((x) => x.processId));
    const check = validateTaskId(raw);
    if (!check.ok) {
        setExplain("stackExplain", "Error", "error", check.error);
        return;
    }
    const prevTop = stackState.items[stackState.items.length - 1]?.processId;
    stackState.items.push({ processId: check.id, completionTime: (stackState.items.length + 1) * 2 });
    stackState.isLive = false;
    stackState.pushedOnce = true;
    input.value = "";
    setModeTag("stackModeTag", false, "Practice");
    setBadge("stackVizBadge", stackState.items.length + " plates", "active");
    drawStackPlates();
    setExplain(
        "stackExplain",
        "Push " + check.id,
        "push",
        "Placed " + check.id + " right on TOP of " + (prevTop ? prevTop : "the empty tray") + ". It is now the first plate that will be popped!"
    );
});

$("stackPopBtn").addEventListener("click", () => {
    if (stackState.items.length === 0) {
        setExplain("stackExplain", "Empty!", "error", "The pile of plates is empty — nothing left to pop!");
        return;
    }
    const popped = stackState.items.pop();
    stackState.isLive = false;
    if (stackState.pushedOnce) {
        stackState.poppedAfterPush = true;
        markChallenge("stackChallengeStatus");
    }
    setModeTag("stackModeTag", false, "Practice");
    setBadge("stackVizBadge", stackState.items.length + " plates", stackState.items.length ? "active" : "idle");
    drawStackPlates();
    const newTop = stackState.items[stackState.items.length - 1]?.processId;
    setExplain(
        "stackExplain",
        "Pop " + popped.processId,
        "pop",
        "Lifted " + popped.processId + " off the TOP of the pile because it was added last. " +
        (newTop ? newTop + " is now exposed on top." : "The stack is now empty!")
    );
});

$("stackResetBtn").addEventListener("click", () => {
    if (lastResults?.dsaVisualization?.stack) {
        loadStackFromBackend(lastResults.dsaVisualization.stack, lastResults.executionHistory);
    } else {
        const seed = processes.length > 0 ? processes : [
            { processId: "P1" }, { processId: "P2" }, { processId: "P3" }
        ];
        stackState.items = seed.map((p, i) => ({ processId: p.processId, completionTime: (i + 1) * 3 }));
        setModeTag("stackModeTag", false, "Interactive Demo");
        drawStackPlates();
        setExplain("stackExplain", "Reset", "", "Plate pile restored.");
    }
});

/* ============================================================
   5. BINARY SEARCH TREE — BRANCHING DIRECTORY
   ============================================================ */

function insertBstLocal(processId) {
    if (bstState.nodes.has(processId)) return { inserted: false, steps: [] };
    const steps = [];
    if (!bstState.root) {
        bstState.root = processId;
        bstState.nodes.set(processId, { processId, left: null, right: null });
        steps.push("Tree was empty, so " + processId + " becomes the ROOT (top signpost).");
        return { inserted: true, steps };
    }

    let cur = bstState.root;
    while (cur) {
        const node = bstState.nodes.get(cur);
        if (processId < cur) {
            steps.push('Compare "' + processId + '" < "' + cur + '" → go LEFT.');
            if (!node.left) {
                node.left = processId;
                bstState.nodes.set(processId, { processId, left: null, right: null });
                steps.push("Empty spot found! Placed " + processId + " as LEFT child of " + cur + ".");
                break;
            }
            cur = node.left;
        } else {
            steps.push('Compare "' + processId + '" > "' + cur + '" → go RIGHT.');
            if (!node.right) {
                node.right = processId;
                bstState.nodes.set(processId, { processId, left: null, right: null });
                steps.push("Empty spot found! Placed " + processId + " as RIGHT child of " + cur + ".");
                break;
            }
            cur = node.right;
        }
    }
    return { inserted: true, steps };
}

function getBstInorder() {
    const out = [];
    function walk(id) {
        if (!id || !bstState.nodes.has(id)) return;
        const n = bstState.nodes.get(id);
        walk(n.left);
        out.push(id);
        walk(n.right);
    }
    walk(bstState.root);
    return out;
}

function loadBstFromBackend(bstData) {
    bstState.nodes = new Map();
    bstState.root = bstData?.root || null;
    bstState.searchPath = [];
    bstState.searchFoundId = null;
    bstState.lastSearchSteps = [];
    bstState.isLive = true;

    const list = bstData && Array.isArray(bstData.nodes) ? bstData.nodes : [];
    list.forEach((n) => {
        bstState.nodes.set(n.processId, { processId: n.processId, left: n.left, right: n.right });
    });

    setModeTag("bstModeTag", true);
    setBadge("bstBadge", bstState.nodes.size > 0 ? "ACTIVE · " + bstState.nodes.size + " nodes" : "Empty", bstState.nodes.size > 0 ? "active" : "idle");
    $("bstSearchStatus").textContent = "";
    $("bstSearchStatus").className = "bst-search-status";
    if ($("bstStepsLog")) $("bstStepsLog").classList.add("hidden");
    drawBst();
}

function drawBst() {
    const container = $("bstViz");
    container.innerHTML = "";

    if (!bstState.root || bstState.nodes.size === 0) {
        container.textContent = "The directory tree is empty. Enter a task ID and click + Insert to plant the first root node!";
        $("bstState").textContent = "Empty tree · ROOT = NULL";
        return;
    }

    const legend = document.createElement("div");
    legend.className = "bst-rule-legend";
    legend.innerHTML = '<span><strong class="left">L (Left branch):</strong> Smaller ID</span><span><strong class="right">R (Right branch):</strong> Larger ID</span>';
    container.appendChild(legend);

    // Inorder layout spacing
    let xCounter = 0;
    let maxDepth = 0;
    const coords = new Map();
    function layout(id, depth) {
        if (!id || !bstState.nodes.has(id)) return;
        const n = bstState.nodes.get(id);
        if (depth > maxDepth) maxDepth = depth;
        layout(n.left, depth + 1);
        coords.set(id, { col: xCounter++, depth });
        layout(n.right, depth + 1);
    }
    layout(bstState.root, 0);

    const xSpacing = 96;
    const ySpacing = 88;
    const padX = 56;
    const padY = 52;
    const width = Math.max(420, xCounter * xSpacing + padX * 2 - 20);
    const height = (maxDepth + 1) * ySpacing + padY * 2 - 24;
    const pt = (id) => {
        const c = coords.get(id);
        return { x: padX + c.col * xSpacing, y: padY + c.depth * ySpacing };
    };

    const wrap = document.createElement("div");
    wrap.className = "bst-svg-wrap";
    const svg = createSvgElement("svg", {
        viewBox: "0 0 " + width + " " + height,
        width,
        height,
        class: "bst-svg",
        role: "img",
        "aria-label": "Binary Search Tree branching directory"
    });

    const pathSet = new Set(bstState.searchPath);

    // Edges first
    bstState.nodes.forEach((n) => {
        const p = pt(n.processId);
        [{ cid: n.left, side: "L" }, { cid: n.right, side: "R" }].forEach(({ cid, side }) => {
            if (!cid || !coords.has(cid)) return;
            const c = pt(cid);
            const onPath = pathSet.has(n.processId) && pathSet.has(cid);
            const midY = (p.y + c.y) / 2;
            const d = "M " + p.x + " " + p.y + " Q " + p.x + " " + midY + " " + c.x + " " + c.y;

            svg.appendChild(createSvgElement("path", {
                d,
                fill: "none",
                stroke: onPath ? "#34D399" : (side === "L" ? "rgba(34,211,238,0.45)" : "rgba(251,191,36,0.45)"),
                "stroke-width": onPath ? 3.5 : 2
            }));

            const lx = (p.x + c.x) / 2 + (side === "L" ? -14 : 14);
            const ly = (p.y + c.y) / 2 - 2;
            const badge = createSvgElement("text", {
                x: lx, y: ly,
                "text-anchor": "middle",
                fill: onPath ? "#34D399" : (side === "L" ? "#22D3EE" : "#FBBF24"),
                "font-size": 11,
                "font-weight": 800
            });
            badge.textContent = side;
            svg.appendChild(badge);
        });
    });

    // Nodes
    bstState.nodes.forEach((n) => {
        const p = pt(n.processId);
        const isRoot = n.processId === bstState.root;
        const isFound = bstState.searchFoundId === n.processId;
        const isVisited = pathSet.has(n.processId);

        let fill = isRoot ? "#172E4F" : "#152138";
        let stroke = isRoot ? "#38BDF8" : "#64748B";
        if (isFound) { fill = "#065F46"; stroke = "#34D399"; }
        else if (isVisited) { fill = "#1E3A5F"; stroke = "#34D399"; }

        svg.appendChild(createSvgElement("circle", {
            cx: p.x, cy: p.y, r: 26,
            fill, stroke,
            "stroke-width": (isFound || isRoot || isVisited) ? 3 : 2
        }));

        const text = createSvgElement("text", {
            x: p.x, y: p.y + 4,
            "text-anchor": "middle",
            fill: "#FFFFFF",
            "font-size": n.processId.length > 5 ? 10 : 12.5,
            "font-weight": 800
        });
        text.textContent = n.processId.length > 7 ? n.processId.slice(0, 6) + "…" : n.processId;
        svg.appendChild(text);

        if (isRoot) {
            const rootLbl = createSvgElement("text", {
                x: p.x, y: p.y - 34,
                "text-anchor": "middle",
                fill: "#38BDF8",
                "font-size": 10.5,
                "font-weight": 800
            });
            rootLbl.textContent = "ROOT";
            svg.appendChild(rootLbl);
        }
    });

    wrap.appendChild(svg);
    container.appendChild(wrap);

    // Sorted Inorder strip
    const inorder = getBstInorder();
    if (inorder.length > 0) {
        const row = document.createElement("div");
        row.className = "bst-inorder-row";
        const lbl = document.createElement("span");
        lbl.className = "bst-inorder-label";
        lbl.textContent = "Sorted Inorder (Left → Root → Right):";
        row.appendChild(lbl);

        inorder.forEach((id, i) => {
            if (i > 0) {
                const sep = document.createElement("span");
                sep.textContent = "→";
                sep.style.color = "#64748B";
                row.appendChild(sep);
            }
            const pill = document.createElement("span");
            pill.className = "bst-pill" + (id === bstState.root ? " root-pill" : "");
            pill.textContent = id;
            row.appendChild(pill);
        });
        container.appendChild(row);
    }

    $("bstState").textContent =
        bstState.nodes.size + " node(s) · ROOT = " + bstState.root + " · Height = " + (maxDepth + 1);
}

function renderBstSteps(steps) {
    const box = $("bstStepsLog");
    if (!box) return;
    if (!steps || steps.length === 0) {
        box.classList.add("hidden");
        box.innerHTML = "";
        return;
    }
    box.classList.remove("hidden");
    box.innerHTML = "";
    steps.forEach((s, i) => {
        const item = document.createElement("div");
        item.className = "bst-step-item";
        const num = document.createElement("span");
        num.className = "bst-step-num";
        num.textContent = String(i + 1);
        const txt = document.createElement("span");
        txt.textContent = s;
        item.append(num, txt);
        box.appendChild(item);
    });
}

function traceBstSearch() {
    const status = $("bstSearchStatus");
    const target = $("bstSearchInput").value.trim();

    if (!bstState.root || bstState.nodes.size === 0) {
        status.className = "bst-search-status error";
        status.textContent = "NOT FOUND — The tree is empty. Add a process first!";
        renderBstSteps([]);
        return;
    }
    if (!target) {
        status.className = "bst-search-status error";
        status.textContent = "Enter a Process ID to search (for example: P2 or P9).";
        return;
    }

    const path = [];
    const steps = [];
    let current = bstState.root;
    let found = false;

    while (current && bstState.nodes.has(current)) {
        path.push(current);
        if (target === current) {
            steps.push('Compare "' + target + '" with "' + current + '": Exact match! FOUND!');
            found = true;
            break;
        } else if (target < current) {
            steps.push('Compare "' + target + '" with "' + current + '": "' + target + '" comes BEFORE "' + current + '" → follow LEFT branch.');
            current = bstState.nodes.get(current).left;
        } else {
            steps.push('Compare "' + target + '" with "' + current + '": "' + target + '" comes AFTER "' + current + '" → follow RIGHT branch.');
            current = bstState.nodes.get(current).right;
        }
    }

    if (!found) {
        steps.push('Reached an empty branch (NULL) — "' + target + '" is NOT in the tree.');
        bstState.foundNotFound = true;
        markChallenge("bstChallengeStatus");
    }

    bstState.searchPath = path;
    bstState.searchFoundId = found ? target : null;
    drawBst();
    renderBstSteps(steps);

    if (found) {
        status.className = "bst-search-status found";
        status.textContent = "FOUND ✓ — Located \"" + target + "\" in just " + path.length + " comparison(s)!";
    } else {
        status.className = "bst-search-status error";
        status.textContent = "NOT FOUND — Checked " + path.length + " node(s) (" + path.join(" → ") + ") and reached an empty spot.";
    }
}

$("bstSearchBtn").addEventListener("click", traceBstSearch);
$("bstSearchInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        e.preventDefault();
        traceBstSearch();
    }
});

$("bstInsertBtn").addEventListener("click", () => {
    const input = $("bstSearchInput");
    let raw = input.value.trim();
    if (!raw) raw = nextAutoId(Array.from(bstState.nodes.keys()));
    const check = validateTaskId(raw);
    if (!check.ok) {
        $("bstSearchStatus").className = "bst-search-status error";
        $("bstSearchStatus").textContent = check.error;
        return;
    }
    const res = insertBstLocal(check.id);
    if (!res.inserted) {
        $("bstSearchStatus").className = "bst-search-status error";
        $("bstSearchStatus").textContent = '"' + check.id + '" is already inside the tree!';
        return;
    }
    bstState.isLive = false;
    bstState.searchPath = [check.id];
    bstState.searchFoundId = check.id;
    input.value = "";
    setModeTag("bstModeTag", false, "Practice");
    setBadge("bstBadge", bstState.nodes.size + " nodes", "active");
    drawBst();
    renderBstSteps(res.steps);
    $("bstSearchStatus").className = "bst-search-status found";
    $("bstSearchStatus").textContent = 'Inserted "' + check.id + '" into the tree!';
});

$("bstClearSearchBtn").addEventListener("click", () => {
    $("bstSearchInput").value = "";
    $("bstSearchStatus").textContent = "";
    $("bstSearchStatus").className = "bst-search-status";
    bstState.searchPath = [];
    bstState.searchFoundId = null;
    renderBstSteps([]);
    if (lastResults?.dsaVisualization?.binarySearchTree) {
        loadBstFromBackend(lastResults.dsaVisualization.binarySearchTree);
    } else {
        bstState.nodes = new Map();
        bstState.root = null;
        const starter = processes.length > 0
            ? processes.map((p) => p.processId)
            : ["P4", "P2", "P6", "P1", "P3", "P5"];
        starter.forEach((id) => insertBstLocal(id));
        setModeTag("bstModeTag", false, "Interactive Demo");
        drawBst();
    }
});

/* ============================================================
   RESET RESULTS & DASHBOARD METRICS
   ============================================================ */

function resetResults() {
    lastResults = null;
    stopTraceTimers();

    $("avgWaiting").textContent = "--";
    $("avgTurnaround").textContent = "--";
    $("resultTable").innerHTML = "";
    $("ganttChart").textContent = "Run a simulation to see the Gantt chart.";
    if ($("ganttChartTrace")) $("ganttChartTrace").textContent = "Run a simulation to view the Gantt chart.";
    if ($("ganttAlgoLabel")) $("ganttAlgoLabel").textContent = "WAITING FOR RUN";
    if ($("simQuickMetrics")) $("simQuickMetrics").classList.add("hidden");
    $("executionHistory").textContent = "Run a simulation to see the execution history.";
    $("comparisonTable").innerHTML = "";
    renderEmptyComparisonChart();

    if ($("dsaSourceBadge")) $("dsaSourceBadge").textContent = "INTERACTIVE LAB";
    initDefaultDsaDemos();
    updateDashboardMetrics();
}

function showStatus(message, isError = false) {
    const el = $("status");
    if (!el) return;
    el.textContent = message;
    el.style.color = isError ? "#FB7185" : "#7DD3FC";
}

function updateDashboardMetrics() {
    if ($("metricProcesses")) $("metricProcesses").textContent = processes.length;
    if ($("sidebarCount")) $("sidebarCount").textContent = processes.length;
    const algo = $("algorithm") ? $("algorithm").value : "FCFS";
    if ($("metricAlgorithm")) $("metricAlgorithm").textContent = algo;
    if ($("sidebarAlgo")) $("sidebarAlgo").textContent = algo;
}

/* ============================================================
   NAVIGATION & MOBILE DRAWER
   ============================================================ */

function showPage(pageId) {
    const targetPage = $(pageId);
    if (!targetPage) return;

    document.querySelectorAll(".page-view").forEach((p) => p.classList.remove("active"));
    targetPage.classList.add("active");

    document.querySelectorAll(".nav-item").forEach((item) => {
        const active = item.dataset.section === pageId;
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
    });

    const meta = PAGE_META[pageId];
    if (meta) {
        if ($("topbarBreadcrumb")) $("topbarBreadcrumb").textContent = meta.crumb;
        if ($("topbarTitle")) $("topbarTitle").textContent = meta.title;
    }

    const sidebar = $("sidebar");
    const backdrop = $("sidebarBackdrop");
    const toggle = $("sidebarToggle");
    if (sidebar) sidebar.classList.remove("open");
    if (backdrop) backdrop.classList.add("hidden");
    if (toggle) toggle.setAttribute("aria-expanded", "false");

    window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-item").forEach((item) => {
    item.addEventListener("click", (e) => {
        e.preventDefault();
        showPage(item.dataset.section);
    });
});

document.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => showPage(btn.dataset.go));
});

const sidebarToggle = $("sidebarToggle");
const sidebarBackdrop = $("sidebarBackdrop");
if (sidebarToggle) {
    sidebarToggle.addEventListener("click", () => {
        const isOpen = $("sidebar").classList.toggle("open");
        sidebarBackdrop.classList.toggle("hidden", !isOpen);
        sidebarToggle.setAttribute("aria-expanded", String(isOpen));
    });
}
if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener("click", () => {
        $("sidebar").classList.remove("open");
        sidebarBackdrop.classList.add("hidden");
        if (sidebarToggle) sidebarToggle.setAttribute("aria-expanded", "false");
    });
}

/* ============================================================
   INITIALIZE APP
   ============================================================ */

initLearningMode();
updateAlgoUI();
renderProcesses();
initDefaultDsaDemos();
checkBackendHealth();
