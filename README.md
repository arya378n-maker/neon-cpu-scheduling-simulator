# NEON — CPU Scheduling Simulator

A CPU Scheduling Simulator developed using **C++ and Data Structures & Algorithms (DSA)**. NEON demonstrates how different CPU scheduling algorithms work through process execution, Gantt charts, performance metrics, and visual representations of custom data structures.

## Live Demo

**Live Application:** https://neon-cpu-scheduling-simulator.onrender.com

**GitHub Repository:** https://github.com/arya378n-maker/neon-cpu-scheduling-simulator

---

## Project Overview

NEON is an interactive CPU Scheduling Simulator designed to demonstrate the working of operating system scheduling algorithms using manually implemented data structures.

Users can add processes, select scheduling algorithms, execute simulations, and analyze scheduling performance through visual representations.

The project combines core concepts of Operating Systems, C++, and Data Structures & Algorithms into a single interactive application.

## Features

- Interactive dashboard with a modern interface.
- Add and remove processes dynamically.
- Support for three CPU scheduling algorithms.
- Gantt chart visualization of process execution.
- Calculation of waiting time and turnaround time.
- Calculation of response time and completion time.
- Execution history and scheduling trace.
- Visualization of five custom data structures.
- Binary Search Tree process searching.
- Algorithm comparison using performance metrics.
- Input validation and error handling.
- Web-based interface connected to a C++ backend.

## Data Structures Implemented

Five data structures are implemented manually using C++.

| Data Structure | Implementation | Purpose |
|---|---|---|
| Doubly Linked List | Custom linked list | Stores and manages process records |
| Queue | Linked-list-based queue | Manages FCFS process execution |
| Circular Queue | Dynamic circular array | Manages Round Robin execution |
| Stack | Linked-list-based stack | Maintains execution history |
| Binary Search Tree | Custom BST | Stores and searches processes by ID |

### 1. Doubly Linked List

A doubly linked list stores process information using nodes connected in both forward and backward directions.

**Operations:**
- Insert at beginning.
- Insert at end.
- Delete process by ID.
- Search for a process.
- Forward traversal.
- Backward traversal.

### 2. Queue

A linked-list-based queue follows the FIFO (First In, First Out) principle.

**Operations:**
- Enqueue.
- Dequeue.
- Peek.
- Check whether the queue is empty.

It is used in the FCFS scheduling algorithm.

### 3. Circular Queue

A circular queue uses a dynamic array and wraps around using the modulo operation.

**Operations:**
- Enqueue.
- Dequeue.
- Peek.
- Check whether the queue is empty.
- Dynamic capacity management.

It is used to manage processes in Round Robin scheduling.

### 4. Stack

A stack follows the LIFO (Last In, First Out) principle.

**Operations:**
- Push.
- Pop.
- Peek.
- Check whether the stack is empty.

It stores the execution history of completed processes.

### 5. Binary Search Tree

A Binary Search Tree stores processes using their process IDs as keys.

**Operations:**
- Insert.
- Search.
- Remove.
- Inorder traversal.

It supports efficient process lookup and displays process IDs in sorted order.

---

## Scheduling Algorithms

NEON implements three CPU scheduling algorithms.

### 1. FCFS (First Come First Serve)

FCFS is a non-preemptive scheduling algorithm.

- Processes are executed according to their arrival time.
- The process that arrives first gets the CPU first.
- Once a process starts execution, it continues until completion.
- A custom Queue is used to manage the execution order.

### 2. SJF (Shortest Job First — Non-preemptive)

SJF is a non-preemptive scheduling algorithm.

- The scheduler selects the available process with the shortest burst time.
- If multiple processes are available, the process with the shortest burst time is selected.
- Once execution begins, the process continues until completion.
- The scheduler uses an array-based selection approach.

### 3. Round Robin (Preemptive)

Round Robin is a preemptive scheduling algorithm.

- Each process receives CPU time for a fixed time quantum.
- If a process does not finish within the given quantum, it is placed at the end of the circular queue.
- Processes continue executing in a cyclic order until all are completed.
- A custom Circular Queue is used to manage process execution.

---

## Time and Space Complexity

The following table describes the expected complexity of the principal operations.

| Algorithm / Data Structure | Operation | Time Complexity |
|---|---|---|
| FCFS | Scheduling | O(n log n)* |
| SJF | Non-preemptive scheduling | O(n²) |
| Round Robin | Scheduling | O(n + B/q)* |
| Doubly Linked List | Insert at beginning/end | O(1) |
| Doubly Linked List | Search | O(n) |
| Queue | Enqueue / Dequeue | O(1) |
| Circular Queue | Enqueue / Dequeue | O(1) |
| Stack | Push / Pop | O(1) |
| Binary Search Tree | Search / Insert | O(h) |

**Space Complexity:**

- Process storage: O(n).
- Doubly Linked List: O(n).
- Queue: O(n).
- Circular Queue: O(n).
- Stack: O(n).
- Binary Search Tree: O(n).
- Round Robin execution trace: proportional to the number of execution slices.

**Note:**  
- n represents the number of processes.
- B represents the total burst time.
- q represents the Round Robin time quantum.
- h represents the height of the Binary Search Tree.
- An unbalanced Binary Search Tree can have O(n) worst-case search and insertion time.

*Complexities marked with an asterisk depend on the exact implementation details, including sorting and queue operations.*

---

## Technology Stack

| Component | Technology |
|---|---|
| Programming Language | C++17 |
| Backend | Python |
| Frontend | HTML, CSS, JavaScript |
| Compiler | GCC / Clang |
| Development Environment | Google Antigravity IDE |
| Version Control | Git and GitHub |
| Deployment | Render |

## Project Architecture

```text
NEON-CPU-SCHEDULING-SIMULATOR/
│
├── backend/
│   ├── include/
│   │   ├── core/
│   │   ├── dsa/
│   │   └── schedulers/
│   │
│   ├── src/
│   │   ├── core/
│   │   ├── dsa/
│   │   ├── schedulers/
│   │   └── main.cpp
│   │
│   ├── build/
│   └── server.py
│
├── frontend/
│   ├── index.html
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── app.js
│
├── tests/
│
├── render.yaml
├── .gitignore
└── README.md
```

## Running the Project Locally

### Prerequisites

- C++ compiler supporting C++17.
- Python 3.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/arya378n-maker/neon-cpu-scheduling-simulator.git
```

### 2. Navigate to the Project

```bash
cd neon-cpu-scheduling-simulator
```

### 3. Compile the C++ Backend

```bash
mkdir -p backend/build

clang++ -std=c++17 -Wall -Wextra -Wpedantic -Ibackend/include \
backend/src/main.cpp \
backend/src/core/Process.cpp \
backend/src/dsa/DoublyLinkedList.cpp \
backend/src/dsa/Queue.cpp \
backend/src/dsa/CircularQueue.cpp \
backend/src/dsa/Stack.cpp \
backend/src/dsa/BinarySearchTree.cpp \
backend/src/schedulers/Scheduler.cpp \
-o backend/build/cpu_simulator
```

### 4. Start the Python Server

```bash
python3 backend/server.py
```

### 5. Open the Application

Open the following URL in your browser:

```text
http://127.0.0.1:8000
```

---

## API Endpoints

The Python backend connects the frontend with the C++ scheduling engine.

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/health` | GET | Checks backend availability |
| `/api/simulate` | POST | Executes CPU scheduling simulation |

The simulation endpoint accepts process information and scheduling parameters, executes the C++ program, and returns the results to the frontend.

## Performance Metrics

NEON calculates and displays the following process scheduling metrics:

| Metric | Description |
|---|---|
| Arrival Time (AT) | Time at which a process enters the ready queue |
| Burst Time (BT) | Total CPU execution time required |
| Completion Time (CT) | Time at which a process finishes execution |
| Turnaround Time (TAT) | Total time spent by a process in the system |
| Waiting Time (WT) | Total time a process spends waiting |
| Response Time (RT) | Time between arrival and first CPU execution |
| Average Waiting Time | Average waiting time of all processes |
| Average Turnaround Time | Average turnaround time of all processes |

**Formulas:**

```text
Turnaround Time = Completion Time - Arrival Time

Waiting Time = Turnaround Time - Burst Time

Response Time = First Start Time - Arrival Time

Average Waiting Time = Total Waiting Time / Number of Processes

Average Turnaround Time = Total Turnaround Time / Number of Processes
```

## Deployment

The project is deployed using Render.

- **Hosting Platform:** Render
- **Source Code:** GitHub
- **Backend Runtime:** Python
- **Scheduling Engine:** C++17

**Live URL:** https://neon-cpu-scheduling-simulator.onrender.com

The deployed application uses the GitHub repository as its source and builds the C++ scheduling engine during deployment.

**Note:** The Render Free service may sleep after a period of inactivity. The first request after sleeping can take additional time while the service starts.

## Project Objectives

The main objectives of NEON are:

1. To understand and implement CPU scheduling algorithms.
2. To apply Data Structures & Algorithms concepts to a practical problem.
3. To implement custom data structures without relying on STL containers as their underlying implementations.
4. To visualize process scheduling and execution order.
5. To compare scheduling algorithms using performance metrics.
6. To develop an interactive application connecting C++ backend logic with a web-based frontend.

## Future Enhancements

- Implementation of Priority Scheduling.
- Implementation of Shortest Remaining Time First (SRTF).
- Additional scheduling performance metrics.
- More detailed process-state visualization.
- Exportable simulation reports.

## License

No open-source license has currently been selected for this project.

---

**NEON — CPU Scheduling Simulator**

*Visualizing CPU Scheduling Through Data Structures & Algorithms.*