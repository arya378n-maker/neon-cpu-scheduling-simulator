
#include <iostream>
#include <iomanip>
#include <string>
#include <stdexcept>

#include "../include/core/Process.hpp"
#include "../include/dsa/DoublyLinkedList.hpp"
#include "../include/dsa/BinarySearchTree.hpp"
#include "../include/schedulers/Scheduler.hpp"

// Escape special characters for valid JSON.
std::string escapeJson(const std::string& value) {
    std::string result;

    for (char ch : value) {
        switch (ch) {
            case '"':  result += "\\\""; break;
            case '\\': result += "\\\\"; break;
            case '\n': result += "\\n"; break;
            case '\r': result += "\\r"; break;
            case '\t': result += "\\t"; break;
            default:   result += ch; break;
        }
    }

    return result;
}

void printStringOrNull(const std::string& value) {
    if (value.empty()) {
        std::cout << "null";
    } else {
        std::cout << "\"" << escapeJson(value) << "\"";
    }
}

void printQueueEventsJson(const std::vector<schedulers::QueueEvent>& events, bool allowNullSlots) {
    std::cout << "[\n";
    for (std::size_t i = 0; i < events.size(); ++i) {
        const auto& ev = events[i];
        std::cout << "      {\n";
        std::cout << "        \"operation\": \"" << escapeJson(ev.operation) << "\",\n";
        std::cout << "        \"processId\": \"" << escapeJson(ev.processId) << "\",\n";
        std::cout << "        \"frontIndex\": " << ev.frontIndex << ",\n";
        std::cout << "        \"rearIndex\": " << ev.rearIndex << ",\n";
        std::cout << "        \"size\": " << ev.size << ",\n";
        std::cout << "        \"capacity\": " << ev.capacity << ",\n";
        std::cout << "        \"items\": [";
        for (std::size_t j = 0; j < ev.items.size(); ++j) {
            if (j > 0) {
                std::cout << ", ";
            }
            if (allowNullSlots) {
                printStringOrNull(ev.items[j]);
            } else {
                std::cout << "\"" << escapeJson(ev.items[j]) << "\"";
            }
        }
        std::cout << "]\n";
        std::cout << "      }";
        if (i + 1 < events.size()) {
            std::cout << ",";
        }
        std::cout << "\n";
    }
    std::cout << "    ]";
}

// Print simulation results, BST process index, Stack history, and DSA visualization data.
void printJson(
    const schedulers::SchedulingResult& result,
    const dsa::DoublyLinkedList& processList,
    const dsa::BinarySearchTree& processIndex
) {
    std::cout << std::fixed << std::setprecision(2);

    std::cout << "{\n";
    std::cout << "  \"success\": true,\n";
    std::cout << "  \"algorithm\": \""
              << escapeJson(result.algorithmName) << "\",\n";

    // Process results
    std::cout << "  \"processes\": [\n";

    for (std::size_t i = 0; i < result.processes.size(); ++i) {
        const core::Process& p = result.processes[i];

        std::cout << "    {\n";
        std::cout << "      \"processId\": \""
                  << escapeJson(p.getProcessId()) << "\",\n";
        std::cout << "      \"arrivalTime\": " << p.getArrivalTime() << ",\n";
        std::cout << "      \"burstTime\": " << p.getBurstTime() << ",\n";
        std::cout << "      \"startTime\": " << p.getStartTime() << ",\n";
        std::cout << "      \"completionTime\": " << p.getCompletionTime() << ",\n";
        std::cout << "      \"turnaroundTime\": " << p.getTurnaroundTime() << ",\n";
        std::cout << "      \"waitingTime\": " << p.getWaitingTime() << ",\n";
        std::cout << "      \"responseTime\": " << p.getResponseTime() << "\n";
        std::cout << "    }";

        if (i + 1 < result.processes.size()) {
            std::cout << ",";
        }

        std::cout << "\n";
    }

    std::cout << "  ],\n";

    // Gantt chart
    std::cout << "  \"ganttChart\": [\n";

    for (std::size_t i = 0; i < result.ganttChart.size(); ++i) {
        const auto& block = result.ganttChart[i];

        std::cout << "    {\n";
        std::cout << "      \"processId\": \""
                  << escapeJson(block.processId) << "\",\n";
        std::cout << "      \"startTime\": " << block.startTime << ",\n";
        std::cout << "      \"endTime\": " << block.endTime << "\n";
        std::cout << "    }";

        if (i + 1 < result.ganttChart.size()) {
            std::cout << ",";
        }

        std::cout << "\n";
    }

    std::cout << "  ],\n";

    // Average metrics
    std::cout << "  \"averageWaitingTime\": "
              << result.averageWaitingTime << ",\n";

    std::cout << "  \"averageTurnaroundTime\": "
              << result.averageTurnaroundTime << ",\n";

    // BST process index
    std::cout << "  \"processIndex\": {\n";
    std::cout << "    \"size\": " << processIndex.getSize() << ",\n";
    std::cout << "    \"sortedProcessIds\": [";

    bool first = true;

    processIndex.inorderTraversal(
        [&](const core::Process& process) {
            if (!first) {
                std::cout << ", ";
            }

            std::cout << "\""
                      << escapeJson(process.getProcessId())
                      << "\"";

            first = false;
        }
    );

    std::cout << "]\n";
    std::cout << "  },\n";

    // Execution history popped from the custom Stack (LIFO: last completed first)
    dsa::Stack historyStack = result.completionHistory;
    const std::size_t historySize = historyStack.getSize();

    std::cout << "  \"executionHistory\": {\n";
    std::cout << "    \"order\": \"LIFO\",\n";
    std::cout << "    \"description\": \"Reverse completion order popped from the custom Stack (last completed process first).\",\n";
    std::cout << "    \"size\": " << historySize << ",\n";
    std::cout << "    \"processes\": [";

    bool firstHistory = true;
    while (!historyStack.isEmpty()) {
        core::Process completed = historyStack.pop();

        if (!firstHistory) {
            std::cout << ", ";
        }

        std::cout << "{\"processId\": \""
                  << escapeJson(completed.getProcessId())
                  << "\", \"completionTime\": "
                  << completed.getCompletionTime()
                  << "}";

        firstHistory = false;
    }

    std::cout << "]\n";
    std::cout << "  },\n";

    // Real snapshots from all five custom C++ data structures
    std::vector<core::Process> dllNodes;
    processList.traverseForward([&](const core::Process& proc) {
        dllNodes.push_back(proc);
    });

    std::cout << "  \"dsaVisualization\": {\n";

    // 1. Doubly Linked List
    std::cout << "    \"doublyLinkedList\": {\n";
    std::cout << "      \"size\": " << processList.getProcessCount() << ",\n";
    std::cout << "      \"nodes\": [\n";
    for (std::size_t i = 0; i < dllNodes.size(); ++i) {
        const std::string prevId = i > 0 ? dllNodes[i - 1].getProcessId() : "";
        const std::string nextId = i + 1 < dllNodes.size() ? dllNodes[i + 1].getProcessId() : "";
        std::cout << "        {\"processId\": \"" << escapeJson(dllNodes[i].getProcessId())
                  << "\", \"arrivalTime\": " << dllNodes[i].getArrivalTime()
                  << ", \"burstTime\": " << dllNodes[i].getBurstTime()
                  << ", \"prev\": ";
        printStringOrNull(prevId);
        std::cout << ", \"next\": ";
        printStringOrNull(nextId);
        std::cout << "}";
        if (i + 1 < dllNodes.size()) {
            std::cout << ",";
        }
        std::cout << "\n";
    }
    std::cout << "      ]\n";
    std::cout << "    },\n";

    // 2. Queue (FCFS)
    std::cout << "    \"queue\": {\n";
    std::cout << "      \"usedInCurrentAlgorithm\": "
              << (result.algorithmName == "FCFS" ? "true" : "false") << ",\n";
    std::cout << "      \"events\": ";
    printQueueEventsJson(result.queueEvents, false);
    std::cout << "\n    },\n";

    // 3. Circular Queue (Round Robin)
    std::cout << "    \"circularQueue\": {\n";
    std::cout << "      \"usedInCurrentAlgorithm\": "
              << (result.algorithmName == "Round Robin" ? "true" : "false") << ",\n";
    std::cout << "      \"capacity\": " << result.queueCapacity << ",\n";
    std::cout << "      \"timeQuantum\": " << result.timeQuantum << ",\n";
    std::cout << "      \"events\": ";
    printQueueEventsJson(result.circularQueueEvents, true);
    std::cout << "\n    },\n";

    // 4. Stack (Completion History - LIFO)
    std::cout << "    \"stack\": {\n";
    std::cout << "      \"usedInCurrentAlgorithm\": true,\n";
    std::cout << "      \"pushOrder\": [";
    for (std::size_t i = 0; i < result.completionOrder.size(); ++i) {
        if (i > 0) {
            std::cout << ", ";
        }
        std::cout << "\"" << escapeJson(result.completionOrder[i]) << "\"";
    }
    std::cout << "]\n";
    std::cout << "    },\n";

    // 5. Binary Search Tree (Process ID index)
    std::string rootId;
    bool capturedRoot = false;
    std::cout << "    \"binarySearchTree\": {\n";
    std::cout << "      \"size\": " << processIndex.getSize() << ",\n";
    std::cout << "      \"nodes\": [\n";
    bool firstTreeNode = true;
    processIndex.preorderLinks(
        [&](const std::string& id, const std::string& leftId, const std::string& rightId) {
            if (!capturedRoot) {
                rootId = id;
                capturedRoot = true;
            }
            if (!firstTreeNode) {
                std::cout << ",\n";
            }
            std::cout << "        {\"processId\": \"" << escapeJson(id)
                      << "\", \"left\": ";
            printStringOrNull(leftId);
            std::cout << ", \"right\": ";
            printStringOrNull(rightId);
            std::cout << "}";
            firstTreeNode = false;
        }
    );
    std::cout << "\n      ],\n";
    std::cout << "      \"root\": ";
    printStringOrNull(rootId);
    std::cout << ",\n";
    std::cout << "      \"inorder\": [";
    bool firstInorder = true;
    processIndex.inorderTraversal([&](const core::Process& proc) {
        if (!firstInorder) {
            std::cout << ", ";
        }
        std::cout << "\"" << escapeJson(proc.getProcessId()) << "\"";
        firstInorder = false;
    });
    std::cout << "]\n";
    std::cout << "    }\n";

    std::cout << "  }\n";

    std::cout << "}\n";
}

int main(int argc, char* argv[]) {
    try {
        if (argc < 2 || argc > 3) {
            throw std::invalid_argument(
                "Usage: ./cpu_simulator FCFS | SJF | RR [time_quantum]");
        }

        std::string algorithm = argv[1];
        int quantum = 0;

        if (algorithm == "RR") {
            if (argc != 3) {
                throw std::invalid_argument(
                    "Round Robin requires a time quantum.");
            }

            std::string quantumArg = argv[2];
            std::size_t parsedChars = 0;
            quantum = std::stoi(quantumArg, &parsedChars);

            if (parsedChars != quantumArg.size() || quantum <= 0) {
                throw std::invalid_argument(
                    "Time quantum must be a positive integer.");
            }
        } else if (algorithm != "FCFS" && algorithm != "SJF") {
            throw std::invalid_argument(
                "Invalid algorithm. Use FCFS, SJF or RR.");
        }

        // Store processes in both the Doubly Linked List and BST.
        dsa::DoublyLinkedList processes;
        dsa::BinarySearchTree processIndex;

        std::string processId;
        int arrivalTime;
        int burstTime;

        while (std::cin >> processId) {
            if (!(std::cin >> arrivalTime >> burstTime)) {
                throw std::invalid_argument(
                    "Invalid input. Each process must contain ID, arrival time and burst time.");
            }

            core::Process process(
                processId, arrivalTime, burstTime
            );

            // Insert into BST.
            if (!processIndex.insert(process)) {
                throw std::invalid_argument(
                    "Duplicate process ID: " + processId
                );
            }

            // Insert into Doubly Linked List.
            processes.insertAtEnd(process);
        }

        if (!std::cin.eof()) {
            throw std::invalid_argument(
                "Invalid input. Each process must contain ID, arrival time and burst time.");
        }

        if (processes.isEmpty()) {
            throw std::invalid_argument(
                "At least one process is required.");
        }

        schedulers::SchedulingResult result;

        if (algorithm == "FCFS") {
            result = schedulers::Scheduler::runFCFS(processes);
        } else if (algorithm == "SJF") {
            result = schedulers::Scheduler::runSJF(processes);
        } else {
            result = schedulers::Scheduler::runRoundRobin(
                processes, quantum
            );
        }

        // Verify that every scheduled process exists in the BST.
        for (const core::Process& process : result.processes) {
            if (processIndex.search(process.getProcessId()) == nullptr) {
                throw std::runtime_error(
                    "BST lookup failed for process: " +
                    process.getProcessId()
                );
            }
        }

        printJson(result, processes, processIndex);

        return 0;

    } catch (const std::exception& error) {
        std::cout << "{\n";
        std::cout << "  \"success\": false,\n";
        std::cout << "  \"error\": \""
                  << escapeJson(error.what()) << "\"\n";
        std::cout << "}\n";

        return 1;
    }
}
