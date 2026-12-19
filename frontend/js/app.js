const API_URL = "/api/simulate";

let processes = [];
let lastResults = null;
let queueStepIndex = 0;
let cqStepIndex = 0;
let bstSearchPath = [];
let bstSearchFoundId = null;

const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgElement(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => {
        el.setAttribute(key, String(value));
    });
    return el;
}

function setBadge(id, text, state) {
    const el = $(id);
    if (!el) return;
    el.textContent = text;
    el.className = "dsa-status-badge " + state;
}

const $ = (id) => document.getElementById(id);

// Add a process

// Show messages directly on the Process Monitor page
function showProcessStatus(message, isError = false) {
    let status = document.getElementById("processStatus");

    if (!status) {
        status = document.createElement("p");
        status.id = "processStatus";

        const button = $("addProcessBtn");
        button.insertAdjacentElement("afterend", status);
    }

    status.textContent = message;
    status.style.color = isError ? "#ff6b6b" : "#34d399";
    status.style.fontWeight = "600";
    status.style.marginTop = "12px";
    status.style.fontSize = "14px";
}

// Add a process
$("addProcessBtn").addEventListener("click", () => {
    const processId = $("processId").value.trim();
    const arrivalValue = $("arrivalTime").value.trim();
    const burstValue = $("burstTime").value.trim();

    // Check empty fields
    if (!processId || !arrivalValue || !burstValue) {
        showProcessStatus("Please fill in all three fields.", true);
        return;
    }

    // Validate Process ID
    if (!/^[a-zA-Z0-9_-]{1,30}$/.test(processId)) {
        showProcessStatus(
            "Invalid Process ID. Use letters, numbers, _ or - only.",
            true
        );
        return;
    }

    // Check duplicate ID
    if (processes.some(p =>
        p.processId.toLowerCase() === processId.toLowerCase()
    )) {
        showProcessStatus("This Process ID already exists.", true);
        return;
    }

    const arrivalTime = Number(arrivalValue);
    const burstTime = Number(burstValue);

    // Validate arrival and burst times
    if (!Number.isInteger(arrivalTime) || arrivalTime < 0) {
        showProcessStatus(
            "Arrival Time must be a non-negative integer.",
            true
        );
        return;
    }

    if (!Number.isInteger(burstTime) || burstTime <= 0) {
        showProcessStatus(
            "Burst Time must be a positive integer.",
            true
        );
        return;
    }

    // Add valid process
    processes.push({
        processId,
        arrivalTime,
        burstTime
    });

    // Clear input fields
    $("processId").value = "";
    $("arrivalTime").value = "";
    $("burstTime").value = "";

    renderProcesses();
    resetResults();
    updateDashboardMetrics();

    showProcessStatus(
        "✓ Process " + processId + " added successfully!"
    );
});


// Display process table
function renderProcesses() {
    const table = $("processTable");
    table.innerHTML = "";

    processes.forEach((process, index) => {
        const row = document.createElement("tr");

        [process.processId, process.arrivalTime, process.burstTime].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const actionCell = document.createElement("td");
        const removeButton = document.createElement("button");

        removeButton.textContent = "Remove";
        removeButton.className = "danger";
        removeButton.addEventListener("click", () => {
            processes.splice(index, 1);
            renderProcesses();
            resetResults();
            showStatus("Process removed.");
        });

        actionCell.appendChild(removeButton);
        row.appendChild(actionCell);
        table.appendChild(row);
    });
}

// Algorithm selection
$("algorithm").addEventListener("change", () => {
    const isRR = $("algorithm").value === "RR";
    $("quantumContainer").classList.toggle("hidden", !isRR);
});

// Run one algorithm
$("runBtn").addEventListener("click", async () => {
    if (processes.length === 0) {
        return showStatus("Please add at least one process.", true);
    }

    const algorithm = $("algorithm").value;
    const quantum = Number($("quantum").value);

    if (algorithm === "RR" &&
        (!Number.isInteger(quantum) || quantum <= 0)) {
        return showStatus("Time quantum must be a positive integer.", true);
    }

    $("runBtn").disabled = true;
    showStatus("Running simulation...");

    try {
        const result = await simulate(algorithm, quantum);
        lastResults = result;
        renderResults(result);
        showStatus(algorithm + " simulation completed successfully.");
    } catch (error) {
        showStatus(error.message, true);
    } finally {
        $("runBtn").disabled = false;
    }
});

// Communicate with Python API
async function simulate(algorithm, quantum) {
    const payload = {
        algorithm,
        processes,
        quantum
    };

    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
        throw new Error(result.error || "Simulation failed.");
    }

    return result;
}

// Display results
function renderResults(result) {
    $("avgWaiting").textContent = result.averageWaitingTime.toFixed(2);
    $("avgTurnaround").textContent = result.averageTurnaroundTime.toFixed(2);

    const table = $("resultTable");
    table.innerHTML = "";

    result.processes.forEach(process => {
        const row = document.createElement("tr");

        const values = [
            process.processId,
            process.arrivalTime,
            process.burstTime,
            process.startTime,
            process.completionTime,
            process.turnaroundTime,
            process.waitingTime,
            process.responseTime
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        table.appendChild(row);
    });

    renderGanttChart(result.ganttChart);
    renderExecutionHistory(result.executionHistory);
    renderDsaVisualizations(result);
}

// Render all five custom C++ DSA visualization cards
function renderDsaVisualizations(result) {
    const viz = result.dsaVisualization || {};
    queueStepIndex = 0;
    cqStepIndex = 0;
    bstSearchPath = [];
    bstSearchFoundId = null;
    $("bstSearchStatus").textContent = "";
    $("bstSearchStatus").className = "bst-search-status";

    renderDoublyLinkedListViz(viz.doublyLinkedList);
    renderQueueViz(viz.queue, result.algorithm);
    renderCircularQueueViz(viz.circularQueue, result.algorithm);
    renderStackViz(viz.stack, result.executionHistory);
    renderBstViz(viz.binarySearchTree);
}

// 1. Doubly Linked List visualization
function renderDoublyLinkedListViz(dll) {
    const container = $("dllViz");
    container.innerHTML = "";

    const nodes = dll && Array.isArray(dll.nodes) ? dll.nodes : [];
    if (nodes.length === 0) {
        setBadge("dllBadge", "Empty", "idle");
        container.textContent = "No processes in the Doubly Linked List.";
        return;
    }

    setBadge("dllBadge", "ACTIVE · " + nodes.length + " nodes", "active");

    const track = document.createElement("div");
    track.className = "dll-track";

    const leftNull = document.createElement("span");
    leftNull.className = "dll-null";
    leftNull.textContent = "NULL";
    track.appendChild(leftNull);

    nodes.forEach((node, index) => {
        const arrow = document.createElement("span");
        arrow.className = "dll-arrow";
        arrow.textContent = index === 0 ? "←" : "⇄";
        track.appendChild(arrow);

        const wrap = document.createElement("div");
        wrap.className = "dll-node-wrap";

        const tags = document.createElement("div");
        tags.className = "dll-tag-row";

        if (index === 0) {
            const headTag = document.createElement("span");
            headTag.className = "dll-tag";
            headTag.textContent = "HEAD";
            tags.appendChild(headTag);
        }

        if (index === nodes.length - 1) {
            const tailTag = document.createElement("span");
            tailTag.className = "dll-tag tail";
            tailTag.textContent = "TAIL";
            tags.appendChild(tailTag);
        }

        const box = document.createElement("div");
        box.className = "dll-node";

        const prevCell = document.createElement("div");
        prevCell.className = "dll-cell ptr";
        prevCell.textContent = node.prev ? node.prev : "NULL";

        const dataCell = document.createElement("div");
        dataCell.className = "dll-cell data";

        const idEl = document.createElement("strong");
        idEl.textContent = node.processId;

        const metaEl = document.createElement("span");
        metaEl.textContent = "AT:" + node.arrivalTime + " · BT:" + node.burstTime;
        dataCell.append(idEl, metaEl);

        const nextCell = document.createElement("div");
        nextCell.className = "dll-cell ptr";
        nextCell.textContent = node.next ? node.next : "NULL";

        box.append(prevCell, dataCell, nextCell);
        wrap.append(tags, box);
        track.appendChild(wrap);
    });

    const rightArrow = document.createElement("span");
    rightArrow.className = "dll-arrow";
    rightArrow.textContent = "→";

    const rightNull = document.createElement("span");
    rightNull.className = "dll-null";
    rightNull.textContent = "NULL";

    track.append(rightArrow, rightNull);
    container.appendChild(track);
}

// 2. Queue (FCFS) visualization with step-through controls
function renderQueueViz(queueData, algorithmName) {
    const container = $("queueViz");
    const controls = $("queueControls");

    container.innerHTML = "";
    controls.innerHTML = "";

    const events = queueData && Array.isArray(queueData.events)
        ? queueData.events
        : [];

    const active = Boolean(
        queueData &&
        queueData.usedInCurrentAlgorithm &&
        events.length > 0
    );

    if (!active) {
        controls.classList.add("hidden");
        setBadge("queueBadge", "Used in FCFS", "inactive");

        container.textContent =
            "Queue is not used by " + algorithmName +
            ". Select FCFS and run the simulation to step through real enqueue/dequeue operations.";

        return;
    }

    setBadge("queueBadge", "ACTIVE · FCFS", "active");
    controls.classList.remove("hidden");

    const drawStep = () => {
        const ev = events[queueStepIndex];
        controls.innerHTML = "";

        const prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "secondary";
        prevBtn.textContent = "◀ Prev";
        prevBtn.disabled = queueStepIndex === 0;

        prevBtn.addEventListener("click", () => {
            if (queueStepIndex > 0) {
                queueStepIndex--;
                drawStep();
            }
        });

        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "secondary";
        nextBtn.textContent = "Next ▶";
        nextBtn.disabled = queueStepIndex === events.length - 1;

        nextBtn.addEventListener("click", () => {
            if (queueStepIndex < events.length - 1) {
                queueStepIndex++;
                drawStep();
            }
        });

        const stepInfo = document.createElement("span");
        stepInfo.className = "dsa-step-info";
        stepInfo.textContent =
            "Step " + (queueStepIndex + 1) + " / " + events.length;

        controls.append(prevBtn, nextBtn, stepInfo);

        container.innerHTML = "";

        const banner = document.createElement("div");
        banner.className = "dsa-op-banner";

        const pill = document.createElement("span");
        pill.className = "dsa-op-pill " + ev.operation;
        pill.textContent = ev.operation;

        const msg = document.createElement("span");
        msg.textContent =
            ev.operation === "enqueue"
                ? "Added " + ev.processId + " at REAR (size = " + ev.size + ")"
                : "Removed " + ev.processId + " from FRONT (size = " + ev.size + ")";

        banner.append(pill, msg);
        container.appendChild(banner);

        if (ev.items.length === 0) {
            const empty = document.createElement("div");
            empty.className = "queue-empty-msg";
            empty.textContent =
                "Queue is now empty (FRONT = NULL, REAR = NULL).";

            container.appendChild(empty);
            return;
        }

        const track = document.createElement("div");
        track.className = "queue-track";

        ev.items.forEach((procId, idx) => {
            if (idx > 0) {
                const arrow = document.createElement("span");
                arrow.className = "dll-arrow";
                arrow.textContent = "→";
                track.appendChild(arrow);
            }

            const node = document.createElement("div");
            node.className = "queue-node";

            if (idx === 0) node.classList.add("front");
            if (idx === ev.items.length - 1) node.classList.add("rear");

            const label = document.createElement("strong");
            label.textContent = procId;
            node.appendChild(label);

            if (idx === 0) {
                const f = document.createElement("span");
                f.className = "queue-ptr";
                f.textContent = "FRONT";
                node.appendChild(f);
            }

            if (idx === ev.items.length - 1) {
                const r = document.createElement("span");
                r.className = "queue-ptr rear-ptr";
                r.textContent = "REAR";
                node.appendChild(r);
            }

            track.appendChild(node);
        });

        container.appendChild(track);
    };

    drawStep();
}
// 3. Circular Queue (Round Robin) SVG ring visualization with step controls
function renderCircularQueueViz(cqData, algorithmName) {
    const container = $("cqViz");
    const controls = $("cqControls");

    container.innerHTML = "";
    controls.innerHTML = "";

    const events = cqData && Array.isArray(cqData.events)
        ? cqData.events
        : [];

    const active = Boolean(
        cqData &&
        cqData.usedInCurrentAlgorithm &&
        events.length > 0
    );

    if (!active) {
        controls.classList.add("hidden");
        setBadge("cqBadge", "Used in Round Robin", "inactive");

        container.textContent =
            "Circular Queue is not used by " + algorithmName +
            ". Select Round Robin and run the simulation to inspect circular wrap-around and requeue steps.";

        return;
    }

    setBadge("cqBadge", "ACTIVE · RR (Q=" + cqData.timeQuantum + ")", "active");
    controls.classList.remove("hidden");

    const drawStep = () => {
        const ev = events[cqStepIndex];
        const capacity = ev.capacity || cqData.capacity || ev.items.length;

        controls.innerHTML = "";

        const prevBtn = document.createElement("button");
        prevBtn.type = "button";
        prevBtn.className = "secondary";
        prevBtn.textContent = "◀ Prev";
        prevBtn.disabled = cqStepIndex === 0;

        prevBtn.addEventListener("click", () => {
            if (cqStepIndex > 0) {
                cqStepIndex--;
                drawStep();
            }
        });

        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "secondary";
        nextBtn.textContent = "Next ▶";
        nextBtn.disabled = cqStepIndex === events.length - 1;

        nextBtn.addEventListener("click", () => {
            if (cqStepIndex < events.length - 1) {
                cqStepIndex++;
                drawStep();
            }
        });

        const stepInfo = document.createElement("span");
        stepInfo.className = "dsa-step-info";
        stepInfo.textContent =
            "Step " + (cqStepIndex + 1) + " / " + events.length;

        controls.append(prevBtn, nextBtn, stepInfo);

        container.innerHTML = "";

        const banner = document.createElement("div");
        banner.className = "dsa-op-banner";

        const pill = document.createElement("span");
        pill.className = "dsa-op-pill " + ev.operation;
        pill.textContent = ev.operation;

        const desc = document.createElement("span");

        if (ev.operation === "requeue") {
            desc.textContent =
                ev.processId +
                " finished its quantum with remaining burst time and wrapped back to REAR [" +
                ((ev.rearIndex + capacity - 1) % capacity) + "].";
        } else if (ev.operation === "enqueue") {
            desc.textContent =
                "Enqueued " + ev.processId +
                " · next REAR = [" + ev.rearIndex +
                "], size = " + ev.size + "/" + capacity;
        } else {
            desc.textContent =
                "Dequeued " + ev.processId +
                " · new FRONT = [" + ev.frontIndex +
                "], size = " + ev.size + "/" + capacity;
        }

        banner.append(pill, desc);
        container.appendChild(banner);

        const layout = document.createElement("div");
        layout.className = "cq-layout";

        const svgSize = 320;
        const cx = svgSize / 2;
        const cy = svgSize / 2;
        const ringRadius = capacity === 1 ? 0 : 98;
        const nodeRadius =
            capacity > 8 ? 20 : capacity > 5 ? 24 : 28;

        const svg = createSvgElement("svg", {
            viewBox: "0 0 " + svgSize + " " + svgSize,
            class: "cq-svg",
            role: "img",
            "aria-label": "Circular Queue ring buffer"
        });

        const defs = createSvgElement("defs");

        const marker = createSvgElement("marker", {
            id: "cqArrow",
            viewBox: "0 0 10 10",
            refX: 8,
            refY: 5,
            markerWidth: 6,
            markerHeight: 6,
            orient: "auto-start-reverse"
        });

        marker.appendChild(createSvgElement("path", {
            d: "M 0 1 L 10 5 L 0 9 z",
            fill: "#475569"
        }));

        defs.appendChild(marker);
        svg.appendChild(defs);

        // Ring guide circle showing modulo wrap-around
        if (capacity > 1) {
            svg.appendChild(createSvgElement("circle", {
                cx,
                cy,
                r: ringRadius,
                fill: "none",
                stroke: "#334155",
                "stroke-width": 2,
                "stroke-dasharray": "6 5"
            }));
        }

        const slotPositions = [];

        for (let i = 0; i < capacity; i++) {
            const angle =
                -Math.PI / 2 + (2 * Math.PI * i) / capacity;

            slotPositions.push({
                x: cx + ringRadius * Math.cos(angle),
                y: cy + ringRadius * Math.sin(angle),
                angle
            });
        }

        // Directed wrap-around arcs between consecutive slots
        if (capacity > 1) {
            for (let i = 0; i < capacity; i++) {
                const baseStart = slotPositions[i].angle;
                let baseEnd =
                    slotPositions[(i + 1) % capacity].angle;

                if (baseEnd <= baseStart) {
                    baseEnd += 2 * Math.PI;
                }

                const startAngle =
                    baseStart + (nodeRadius + 4) / ringRadius;

                const endAngle =
                    baseEnd - (nodeRadius + 8) / ringRadius;

                if (endAngle <= startAngle) continue;

                const x1 = cx + ringRadius * Math.cos(startAngle);
                const y1 = cy + ringRadius * Math.sin(startAngle);
                const x2 = cx + ringRadius * Math.cos(endAngle);
                const y2 = cy + ringRadius * Math.sin(endAngle);

                svg.appendChild(createSvgElement("path", {
                    d:
                        "M " + x1.toFixed(1) + " " + y1.toFixed(1) +
                        " A " + ringRadius + " " + ringRadius +
                        " 0 0 1 " +
                        x2.toFixed(1) + " " + y2.toFixed(1),
                    fill: "none",
                    stroke: "#60a5fa",
                    "stroke-width": 1.6,
                    "marker-end": "url(#cqArrow)"
                }));
            }
        }

        // Center summary text
        if (capacity > 1) {
            const centerTop = createSvgElement("text", {
                x: cx,
                y: cy - 6,
                "text-anchor": "middle",
                fill: "#93c5fd",
                "font-size": 12,
                "font-weight": 700
            });

            centerTop.textContent =
                "size " + ev.size + "/" + capacity;

            const centerSub = createSvgElement("text", {
                x: cx,
                y: cy + 12,
                "text-anchor": "middle",
                fill: "#64748b",
                "font-size": 10
            });

            centerSub.textContent = "mod " + capacity;
            svg.append(centerTop, centerSub);
        }

        // Draw queue slots
        for (let i = 0; i < capacity; i++) {
            const pos = slotPositions[i];
            const val = ev.items[i];

            const isFront = i === ev.frontIndex;
            const isRear = i === ev.rearIndex;

            let stroke = val ? "#60a5fa" : "#475569";

            if (isFront && isRear) {
                stroke = "#fbbf24";
            } else if (isFront) {
                stroke = "#38bdf8";
            } else if (isRear) {
                stroke = "#a78bfa";
            }

            svg.appendChild(createSvgElement("circle", {
                cx: pos.x,
                cy: pos.y,
                r: nodeRadius,
                fill: val ? "#17243c" : "#0f172a",
                stroke,
                "stroke-width": isFront || isRear ? 3 : 1.5,
                "stroke-dasharray": val ? "none" : "4 3"
            }));

            const txt = createSvgElement("text", {
                x: pos.x,
                y: pos.y + 4,
                "text-anchor": "middle",
                fill: val ? "#e5e7eb" : "#64748b",
                "font-size": capacity > 8 ? 10 : 12,
                "font-weight": val ? 700 : 400
            });

            txt.textContent = val || "—";
            svg.appendChild(txt);

            const labelRadius = ringRadius + nodeRadius + 16;

            const lx = capacity === 1
                ? cx
                : cx + labelRadius * Math.cos(pos.angle);

            const ly = capacity === 1
                ? cy + nodeRadius + 18
                : cy + labelRadius * Math.sin(pos.angle);

            const tags = ["[" + i + "]"];

            if (isFront) tags.push("F");
            if (isRear) tags.push("R");

            const idxLabel = createSvgElement("text", {
                x: lx,
                y: ly + 3,
                "text-anchor": "middle",
                fill:
                    isFront && isRear
                        ? "#fbbf24"
                        : isFront
                            ? "#38bdf8"
                            : isRear
                                ? "#a78bfa"
                                : "#94a3b8",
                "font-size": 10,
                "font-weight": isFront || isRear ? 700 : 500
            });

            idxLabel.textContent = tags.join(" ");
            svg.appendChild(idxLabel);
        }

        // FRONT and REAR legend
        const legend = document.createElement("div");
        legend.className = "cq-legend";

        const fItem = document.createElement("span");
        const fDot = document.createElement("i");
        fDot.className = "cq-dot front";

        fItem.append(
            fDot,
            document.createTextNode(
                "F = FRONT (next dequeue: [" + ev.frontIndex + "])"
            )
        );

        const rItem = document.createElement("span");
        const rDot = document.createElement("i");
        rDot.className = "cq-dot rear";

        rItem.append(
            rDot,
            document.createTextNode(
                "R = REAR (next insert: [" + ev.rearIndex + "])"
            )
        );

        legend.append(fItem, rItem);

        layout.append(svg, legend);
        container.appendChild(layout);
    };

    drawStep();
}
// 4. Stack (LIFO Execution History) vertical visualization
function renderStackViz(stackData, executionHistory) {
    const container = $("stackViz");
    container.innerHTML = "";

    const popped = executionHistory && Array.isArray(executionHistory.processes)
        ? executionHistory.processes
        : [];

    const pushOrder = stackData && Array.isArray(stackData.pushOrder)
        ? stackData.pushOrder
        : [];

    if (popped.length === 0) {
        setBadge("stackVizBadge", "Empty", "idle");
        container.textContent = "No completed processes on the Stack yet.";
        return;
    }

    setBadge("stackVizBadge", "ACTIVE · LIFO (" + popped.length + ")", "active");

    const wrap = document.createElement("div");
    wrap.className = "stack-diagram";

    const meta = document.createElement("div");
    meta.className = "stack-diagram-meta";

    const pushEl = document.createElement("span");
    const pushLabel = document.createElement("strong");
    pushLabel.textContent = "PUSH order: ";
    pushEl.append(pushLabel, document.createTextNode(pushOrder.join(" → ")));

    const popEl = document.createElement("span");
    const popLabel = document.createElement("strong");
    popLabel.textContent = "POP order: ";
    popEl.append(
        popLabel,
        document.createTextNode(popped.map(p => p.processId).join(" → "))
    );

    meta.append(pushEl, popEl);

    const col = document.createElement("div");
    col.className = "stack-column";

    popped.forEach((entry, index) => {
        const plate = document.createElement("div");
        plate.className = "stack-plate";

        if (index === 0) {
            plate.classList.add("top-plate");
        }

        const id = document.createElement("strong");
        id.textContent = entry.processId;

        const info = document.createElement("small");

        if (index === 0) {
            info.textContent = "TOP · CT:" + entry.completionTime;
        } else if (index === popped.length - 1) {
            info.textContent = "BOTTOM · CT:" + entry.completionTime;
        } else {
            info.textContent = "CT:" + entry.completionTime;
        }

        plate.append(id, info);
        col.appendChild(plate);
    });

    wrap.append(meta, col);
    container.appendChild(wrap);
}

// 5. Binary Search Tree SVG visualization
// Includes interactive search path tracer
function renderBstViz(bstData) {
    const container = $("bstViz");
    container.innerHTML = "";

    const nodes = bstData && Array.isArray(bstData.nodes)
        ? bstData.nodes
        : [];

    if (nodes.length === 0 || !bstData.root) {
        setBadge("bstBadge", "Empty", "idle");
        container.textContent =
            "No processes indexed in the Binary Search Tree.";
        return;
    }

    setBadge("bstBadge", "ACTIVE · " + bstData.size + " nodes", "active");

    const nodeMap = new Map();
    nodes.forEach(n => nodeMap.set(n.processId, n));

    // Calculate inorder horizontal positions and tree depth
    let xCounter = 0;
    let maxDepth = 0;
    const coords = new Map();

    function layout(id, depth) {
        if (!id || !nodeMap.has(id)) return;

        const n = nodeMap.get(id);

        if (depth > maxDepth) {
            maxDepth = depth;
        }

        layout(n.left, depth + 1);

        coords.set(id, {
            col: xCounter++,
            depth
        });

        layout(n.right, depth + 1);
    }

    layout(bstData.root, 0);

    const xSpacing = 78;
    const ySpacing = 74;
    const padX = 48;
    const padY = 44;

    const width = Math.max(
        360,
        xCounter * xSpacing + padX * 2 - (xSpacing - 20)
    );

    const height =
        (maxDepth + 1) * ySpacing + padY * 2 - 20;

    const getPoint = (id) => {
        const c = coords.get(id);

        return {
            x: padX + c.col * xSpacing,
            y: padY + c.depth * ySpacing
        };
    };

    const svgWrap = document.createElement("div");
    svgWrap.className = "bst-svg-wrap";

    const svg = createSvgElement("svg", {
        viewBox: "0 0 " + width + " " + height,
        width,
        height,
        class: "bst-svg",
        role: "img",
        "aria-label": "Binary Search Tree of Process IDs"
    });

    const pathSet = new Set(bstSearchPath);

    // Draw parent-to-child connections
    nodes.forEach(n => {
        const p = getPoint(n.processId);

        [
            { childId: n.left, side: "L" },
            { childId: n.right, side: "R" }
        ].forEach(({ childId, side }) => {
            if (!childId || !coords.has(childId)) return;

            const c = getPoint(childId);

            const onPath =
                pathSet.has(n.processId) && pathSet.has(childId);

            svg.appendChild(createSvgElement("line", {
                x1: p.x,
                y1: p.y,
                x2: c.x,
                y2: c.y,
                stroke: onPath ? "#34d399" : "#475569",
                "stroke-width": onPath ? 3 : 1.8
            }));

            const midX =
                (p.x + c.x) / 2 + (side === "L" ? -10 : 10);

            const midY = (p.y + c.y) / 2 - 4;

            const sideText = createSvgElement("text", {
                x: midX,
                y: midY,
                "text-anchor": "middle",
                fill: onPath ? "#6ee7b7" : "#64748b",
                "font-size": 10,
                "font-weight": 700
            });

            sideText.textContent = side;
            svg.appendChild(sideText);
        });
    });

    // Draw BST nodes
    nodes.forEach(n => {
        const pt = getPoint(n.processId);

        const isRoot = n.processId === bstData.root;
        const isFound = bstSearchFoundId === n.processId;
        const isVisited = pathSet.has(n.processId);

        let fill = isRoot ? "#1d4ed8" : "#17243c";
        let stroke = isRoot ? "#93c5fd" : "#60a5fa";

        if (isFound) {
            fill = "#065f46";
            stroke = "#34d399";
        } else if (isVisited) {
            fill = "#1e3a5f";
            stroke = "#34d399";
        }

        svg.appendChild(createSvgElement("circle", {
            cx: pt.x,
            cy: pt.y,
            r: 22,
            fill,
            stroke,
            "stroke-width": isFound || isRoot ? 3 : 1.8
        }));

        const text = createSvgElement("text", {
            x: pt.x,
            y: pt.y + 4,
            "text-anchor": "middle",
            fill: "#f8fafc",
            "font-size": n.processId.length > 5 ? 9 : 11,
            "font-weight": 700
        });

        text.textContent =
            n.processId.length > 7
                ? n.processId.slice(0, 6) + "…"
                : n.processId;

        svg.appendChild(text);

        if (isRoot) {
            const rootLabel = createSvgElement("text", {
                x: pt.x,
                y: pt.y - 29,
                "text-anchor": "middle",
                fill: "#93c5fd",
                "font-size": 10,
                "font-weight": 700
            });

            rootLabel.textContent = "ROOT";
            svg.appendChild(rootLabel);
        }
    });

    svgWrap.appendChild(svg);
    container.appendChild(svgWrap);

    // Display sorted inorder traversal
    const inorder = Array.isArray(bstData.inorder)
        ? bstData.inorder
        : [];

    if (inorder.length > 0) {
        const row = document.createElement("div");
        row.className = "bst-inorder-row";

        const label = document.createElement("span");
        label.className = "bst-inorder-label";
        label.textContent =
            "Sorted Inorder Traversal (Left → Root → Right):";

        row.appendChild(label);

        inorder.forEach((id, i) => {
            if (i > 0) {
                const sep = document.createElement("span");
                sep.textContent = "→";
                sep.style.color = "#64748b";
                row.appendChild(sep);
            }

            const pill = document.createElement("span");
            pill.className = "bst-pill";

            if (id === bstData.root) {
                pill.classList.add("root-pill");
            }

            pill.textContent = id;
            row.appendChild(pill);
        });

        container.appendChild(row);
    }
}

// Trace a real BST search path
function traceBstSearch() {
    const status = $("bstSearchStatus");
    const target = $("bstSearchInput").value.trim();

    const bstData = lastResults && lastResults.dsaVisualization
        ? lastResults.dsaVisualization.binarySearchTree
        : null;

    if (!bstData || !bstData.root) {
        status.className = "bst-search-status error";
        status.textContent =
            "Run a simulation first to build the Binary Search Tree.";
        return;
    }

    if (!target) {
        status.className = "bst-search-status error";
        status.textContent = "Enter a Process ID to search.";
        return;
    }

    const nodeMap = new Map();
    bstData.nodes.forEach(n => nodeMap.set(n.processId, n));

    const path = [];
    const steps = [];

    let current = bstData.root;
    let found = false;

    while (current && nodeMap.has(current)) {
        path.push(current);

        if (target === current) {
            steps.push(current + " (FOUND)");
            found = true;
            break;
        } else if (target < current) {
            steps.push(current + " → go Left");
            current = nodeMap.get(current).left;
        } else {
            steps.push(current + " → go Right");
            current = nodeMap.get(current).right;
        }
    }

    bstSearchPath = path;
    bstSearchFoundId = found ? target : null;

    renderBstViz(bstData);

    if (found) {
        status.className = "bst-search-status found";
        status.textContent =
            "Found \"" + target + "\" in " +
            path.length + " step(s): " + steps.join(" → ");
    } else {
        status.className = "bst-search-status error";
        status.textContent =
            "\"" + target + "\" not found. Checked: " +
            steps.join(" → ") + " → NULL";
    }
}

// BST search button
$("bstSearchBtn").addEventListener("click", traceBstSearch);

$("bstSearchInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        traceBstSearch();
    }
});

// Clear BST search
$("bstClearSearchBtn").addEventListener("click", () => {
    $("bstSearchInput").value = "";
    $("bstSearchStatus").textContent = "";
    $("bstSearchStatus").className = "bst-search-status";

    bstSearchPath = [];
    bstSearchFoundId = null;

    if (lastResults && lastResults.dsaVisualization) {
        renderBstViz(
            lastResults.dsaVisualization.binarySearchTree
        );
    }
});
// Display reverse completion history from the LIFO Stack
function renderExecutionHistory(history) {
    const container = $("executionHistory");
    container.innerHTML = "";

    const entries = history && Array.isArray(history.processes)
        ? history.processes
        : [];

    if (entries.length === 0) {
        container.textContent = "No execution history available.";
        return;
    }

    entries.forEach((entry, index) => {
        const item = document.createElement("div");
        item.className = "stack-item";

        if (index === 0) {
            item.classList.add("top");
        }

        const left = document.createElement("div");
        left.className = "stack-item-main";

        const popOrder = document.createElement("span");
        popOrder.className = "stack-pop-order";
        popOrder.textContent = "Pop #" + (index + 1);

        const processId = document.createElement("strong");
        processId.className = "stack-id";
        processId.textContent = entry.processId;

        left.append(popOrder, processId);

        const right = document.createElement("div");
        right.className = "stack-item-meta";

        const completion = document.createElement("span");
        completion.className = "stack-ct";
        completion.textContent = "CT: " + entry.completionTime;

        right.appendChild(completion);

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

// Draw Gantt chart in both Simulation and Execution Trace pages
function renderGanttChart(blocks) {
    const charts = [
        $("ganttChart"),
        $("ganttChartTrace")
    ].filter(Boolean);

    charts.forEach(chart => {
        chart.innerHTML = "";

        if (!blocks || blocks.length === 0) {
            chart.textContent = "No execution data available.";
            return;
        }

        blocks.forEach(block => {
            const element = document.createElement("div");
            element.className = "gantt-block";

            const processName = document.createElement("strong");
            processName.textContent = block.processId;

            const duration = document.createElement("small");
            duration.textContent =
                block.startTime + " - " + block.endTime;

            const start = document.createElement("span");
            start.className = "time start";
            start.textContent = block.startTime;

            const end = document.createElement("span");
            end.className = "time end";
            end.textContent = block.endTime;

            element.append(processName, duration, start, end);
            chart.appendChild(element);
        });
    });
}

// Compare all algorithms
$("compareBtn").addEventListener("click", async () => {
    if (processes.length === 0) {
        return showStatus("Please add processes before comparing.", true);
    }

    $("compareBtn").disabled = true;
    showStatus("Comparing algorithms...");

    try {
        const quantum = Number($("quantum").value);

        if (!Number.isInteger(quantum) || quantum <= 0) {
            throw new Error("Time quantum must be a positive integer.");
        }

        const algorithms = ["FCFS", "SJF", "RR"];

        const results = await Promise.all(
            algorithms.map(algorithm => simulate(algorithm, quantum))
        );

        const table = $("comparisonTable");
        table.innerHTML = "";

        results.forEach(result => {
            const row = document.createElement("tr");

            [
                result.algorithm,
                result.averageWaitingTime.toFixed(2),
                result.averageTurnaroundTime.toFixed(2)
            ].forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            table.appendChild(row);
        });

        showStatus("Algorithm comparison completed.");
    } catch (error) {
        showStatus(error.message, true);
    } finally {
        $("compareBtn").disabled = false;
    }
});

// Load sample data
$("sampleBtn").addEventListener("click", () => {
    processes = [
        { processId: "P1", arrivalTime: 0, burstTime: 5 },
        { processId: "P2", arrivalTime: 1, burstTime: 3 },
        { processId: "P3", arrivalTime: 2, burstTime: 1 }
    ];

    renderProcesses();
    resetResults();
    showStatus("Sample processes loaded.");
});

// Clear everything
$("clearBtn").addEventListener("click", () => {
    processes = [];

    renderProcesses();
    resetResults();

    $("comparisonTable").innerHTML = "";
    showStatus("All processes cleared.");
});
// Reset old output after process changes
function resetResults() {
    lastResults = null;

    $("avgWaiting").textContent = "--";
    $("avgTurnaround").textContent = "--";
    $("resultTable").innerHTML = "";

    $("ganttChart").textContent =
        "Run a simulation to see the Gantt chart.";

    if ($("ganttChartTrace")) {
        $("ganttChartTrace").textContent =
            "Run a simulation to see the Gantt chart.";
    }

    $("executionHistory").textContent =
        "Run a simulation to see the execution history.";

    $("comparisonTable").innerHTML = "";

    queueStepIndex = 0;
    cqStepIndex = 0;
    bstSearchPath = [];
    bstSearchFoundId = null;

    setBadge("dllBadge", "Waiting", "idle");
    setBadge("queueBadge", "Waiting", "idle");
    setBadge("cqBadge", "Waiting", "idle");
    setBadge("stackVizBadge", "Waiting", "idle");
    setBadge("bstBadge", "Waiting", "idle");

    $("queueControls").classList.add("hidden");
    $("queueControls").innerHTML = "";

    $("cqControls").classList.add("hidden");
    $("cqControls").innerHTML = "";

    $("dllViz").textContent =
        "Run a simulation to inspect the Doubly Linked List nodes and links.";

    $("queueViz").textContent =
        "Run FCFS to step through real Queue enqueue and dequeue operations.";

    $("cqViz").textContent =
        "Run Round Robin to step through the circular buffer, FRONT/REAR wrap-around, and requeue operations.";

    $("stackViz").textContent =
        "Run a simulation to inspect the vertical LIFO Stack.";

    $("bstViz").textContent =
        "Run a simulation to inspect the Binary Search Tree structure and inorder traversal.";

    $("bstSearchStatus").textContent = "";
    $("bstSearchStatus").className = "bst-search-status";

    updateDashboardMetrics();
}

// Status messages
function showStatus(message, isError = false) {
    $("status").textContent = message;
    $("status").style.color = isError ? "#f87171" : "#93c5fd";
}

// Update dashboard metrics and sidebar information
function updateDashboardMetrics() {
    const metricProcesses = $("metricProcesses");
    const sidebarCount = $("sidebarCount");
    const metricAlgorithm = $("metricAlgorithm");
    const sidebarAlgo = $("sidebarAlgo");

    if (metricProcesses) {
        metricProcesses.textContent = processes.length;
    }

    if (sidebarCount) {
        sidebarCount.textContent = processes.length;
    }

    const selectedAlgorithm = $("algorithm")
        ? $("algorithm").value
        : "FCFS";

    if (metricAlgorithm) {
        metricAlgorithm.textContent = selectedAlgorithm;
    }

    if (sidebarAlgo) {
        sidebarAlgo.textContent = selectedAlgorithm;
    }
}

// DASHBOARD NAVIGATION
function showPage(pageId) {
    const pages = document.querySelectorAll(".page-view");
    const navItems = document.querySelectorAll(".nav-item");

    const targetPage = document.getElementById(pageId);

    if (!targetPage) return;

    pages.forEach(page => {
        page.classList.remove("active");
    });

    targetPage.classList.add("active");

    navItems.forEach(item => {
        item.classList.toggle(
            "active",
            item.dataset.section === pageId
        );
    });

    const sidebar = $("sidebar");
    const backdrop = $("sidebarBackdrop");

    if (sidebar) {
        sidebar.classList.remove("open");
    }

    if (backdrop) {
        backdrop.classList.add("hidden");
    }

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// Sidebar navigation links
document.querySelectorAll(".nav-item").forEach(item => {
    item.addEventListener("click", event => {
        event.preventDefault();
        showPage(item.dataset.section);
    });
});

// Dashboard quick-action buttons
document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.go);
    });
});

// Mobile sidebar toggle
const sidebarToggle = $("sidebarToggle");

if (sidebarToggle) {
    sidebarToggle.addEventListener("click", () => {
        $("sidebar").classList.toggle("open");
        $("sidebarBackdrop").classList.toggle("hidden");
    });
}

// Close sidebar when backdrop is clicked
const sidebarBackdrop = $("sidebarBackdrop");

if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener("click", () => {
        $("sidebar").classList.remove("open");
        sidebarBackdrop.classList.add("hidden");
    });
}

// Update dashboard when algorithm changes
$("algorithm").addEventListener("change", () => {
    const isRR = $("algorithm").value === "RR";

    $("quantumContainer").classList.toggle("hidden", !isRR);

    updateDashboardMetrics();
});

// Initial display
renderProcesses();
updateDashboardMetrics();