# CPU Scheduling Simulator

A modular CPU scheduling simulator with a **C++ backend** and a decoupled **HTML/CSS/JavaScript frontend**, communicating over **HTTP and JSON**.

## Planned Features

- **Scheduling Algorithms (C++ only):**
  1. First-Come, First-Served (FCFS)
  2. Non-Preemptive Shortest Job First (SJF)
  3. Round Robin (RR)
- **Mandatory Custom C++ Data Structures (no STL substitutes):**
  1. Stack
  2. Queue
  3. Circular Queue
  4. Linked List
  5. Tree

## Project Structure

- `backend/` — C++ core models, custom data structures, schedulers, shared utilities, and HTTP/JSON server
- `frontend/` — Static web interface (UI, API client, and visualization only; no scheduling logic)
- `tests/` — Automated tests mirroring `backend/` (`dsa/`, `schedulers/`, `server/`)
- `docs/` — Architecture, API contract, and design documentation

## Build Backend (macOS / Clang)

```bash
cd backend
cmake -S . -B build -DCMAKE_CXX_COMPILER=clang++
cmake --build build
./build/cpu_scheduling_simulator
```

*No algorithms or data structures are implemented yet.*
