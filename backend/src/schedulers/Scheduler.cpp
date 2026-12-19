
#include "../../include/schedulers/Scheduler.hpp"

#include "../../include/dsa/Queue.hpp"
#include "../../include/dsa/CircularQueue.hpp"

#include <algorithm>
#include <stdexcept>
#include <vector>

namespace schedulers {

static constexpr std::size_t MAX_TRACE_EVENTS = 200;

// Collect processes from the custom Doubly Linked List.
static std::vector<core::Process> collectProcesses(
    const dsa::DoublyLinkedList& processList) {

    std::vector<core::Process> processes;

    processList.traverseForward(
        [&processes](const core::Process& process) {
            core::Process copy = process;
            copy.resetRuntimeState();
            processes.push_back(copy);
        });

    // Sort by arrival time.
    std::stable_sort(
        processes.begin(), processes.end(),
        [](const core::Process& a, const core::Process& b) {
            return a.getArrivalTime() < b.getArrivalTime();
        });

    return processes;
}

// Calculate waiting time, turnaround time and response time.
void Scheduler::calculateMetrics(SchedulingResult& result) {
    double totalWaiting = 0;
    double totalTurnaround = 0;

    for (core::Process& process : result.processes) {
        int turnaround =
            process.getCompletionTime() - process.getArrivalTime();

        int waiting = turnaround - process.getBurstTime();

        int response =
            process.getStartTime() - process.getArrivalTime();

        process.setTurnaroundTime(turnaround);
        process.setWaitingTime(waiting);
        process.setResponseTime(response);

        totalWaiting += waiting;
        totalTurnaround += turnaround;
    }

    if (!result.processes.empty()) {
        result.averageWaitingTime =
            totalWaiting / result.processes.size();

        result.averageTurnaroundTime =
            totalTurnaround / result.processes.size();
    }
}

// =====================================================
// FIRST COME FIRST SERVED (FCFS)
// =====================================================

SchedulingResult Scheduler::runFCFS(
    const dsa::DoublyLinkedList& processList) {

    SchedulingResult result;
    result.algorithmName = "FCFS";

    result.processes = collectProcesses(processList);

    dsa::Queue readyQueue;
    std::vector<std::string> queueMirror;

    auto recordQueueEvent = [&](const std::string& operation, const std::string& processId) {
        if (result.queueEvents.size() >= MAX_TRACE_EVENTS) {
            return;
        }
        QueueEvent event;
        event.operation = operation;
        event.processId = processId;
        event.frontIndex = 0;
        event.rearIndex = queueMirror.empty() ? 0 : queueMirror.size() - 1;
        event.size = queueMirror.size();
        event.capacity = queueMirror.size();
        event.items = queueMirror;
        result.queueEvents.push_back(std::move(event));
    };

    // Insert all processes in arrival-time order.
    for (const core::Process& process : result.processes) {
        readyQueue.enqueue(process);
        queueMirror.push_back(process.getProcessId());
        recordQueueEvent("enqueue", process.getProcessId());
    }

    int currentTime = 0;

    while (!readyQueue.isEmpty()) {
        core::Process process = readyQueue.dequeue();
        queueMirror.erase(queueMirror.begin());
        recordQueueEvent("dequeue", process.getProcessId());

        // CPU remains idle until the next process arrives.
        if (currentTime < process.getArrivalTime()) {
            result.ganttChart.push_back({
                "IDLE",
                currentTime,
                process.getArrivalTime()
            });

            currentTime = process.getArrivalTime();
        }

        process.setStartTime(currentTime);

        currentTime += process.getBurstTime();

        process.setRemainingTime(0);
        process.setCompletionTime(currentTime);
        result.completionHistory.push(process);
        result.completionOrder.push_back(process.getProcessId());

        result.ganttChart.push_back({
            process.getProcessId(),
            process.getStartTime(),
            currentTime
        });

        // Update the matching process in the result.
        for (core::Process& original : result.processes) {
            if (original.getProcessId() == process.getProcessId()) {
                original = process;
                break;
            }
        }
    }

    calculateMetrics(result);
    return result;
}

// =====================================================
// SHORTEST JOB FIRST (NON-PREEMPTIVE)
// =====================================================

SchedulingResult Scheduler::runSJF(
    const dsa::DoublyLinkedList& processList) {

    SchedulingResult result;
    result.algorithmName = "SJF (Non-Preemptive)";

    result.processes = collectProcesses(processList);

    const std::size_t n = result.processes.size();

    std::vector<bool> completed(n, false);

    int currentTime = 0;
    std::size_t completedCount = 0;

    while (completedCount < n) {
        int selected = -1;

        // Find the shortest available process.
        for (std::size_t i = 0; i < n; ++i) {
            if (completed[i]) {
                continue;
            }

            const core::Process& process = result.processes[i];

            if (process.getArrivalTime() <= currentTime) {
                if (selected == -1 ||
                    process.getBurstTime() <
                        result.processes[selected].getBurstTime()) {

                    selected = static_cast<int>(i);
                }
            }
        }

        // No process has arrived yet.
        if (selected == -1) {
            int nextArrival = -1;

            for (std::size_t i = 0; i < n; ++i) {
                if (!completed[i]) {
                    if (nextArrival == -1 ||
                        result.processes[i].getArrivalTime() < nextArrival) {
                        nextArrival = result.processes[i].getArrivalTime();
                    }
                }
            }

            result.ganttChart.push_back({
                "IDLE",
                currentTime,
                nextArrival
            });

            currentTime = nextArrival;
            continue;
        }

        core::Process& process = result.processes[selected];

        process.setStartTime(currentTime);

        currentTime += process.getBurstTime();

        process.setRemainingTime(0);
        process.setCompletionTime(currentTime);
        result.completionHistory.push(process);
        result.completionOrder.push_back(process.getProcessId());

        result.ganttChart.push_back({
            process.getProcessId(),
            process.getStartTime(),
            currentTime
        });

        completed[selected] = true;
        ++completedCount;
    }

    calculateMetrics(result);
    return result;
}

// =====================================================
// ROUND ROBIN
// =====================================================

SchedulingResult Scheduler::runRoundRobin(
    const dsa::DoublyLinkedList& processList,
    int timeQuantum) {

    if (timeQuantum <= 0) {
        throw std::invalid_argument(
            "Time quantum must be greater than zero.");
    }

    SchedulingResult result;
    result.algorithmName = "Round Robin";

    result.processes = collectProcesses(processList);

    const std::size_t n = result.processes.size();

    if (n == 0) {
        return result;
    }

    dsa::CircularQueue readyQueue(n);
    result.timeQuantum = timeQuantum;
    result.queueCapacity = n;

    // Mirror CircularQueue indices and slots solely to expose real trace snapshots in JSON.
    std::vector<std::string> slots(n, "");
    std::size_t mirrorFront = 0;
    std::size_t mirrorRear = 0;
    std::size_t mirrorSize = 0;

    auto recordCircularEvent = [&](const std::string& operation, const std::string& processId) {
        if (result.circularQueueEvents.size() >= MAX_TRACE_EVENTS) {
            return;
        }
        QueueEvent event;
        event.operation = operation;
        event.processId = processId;
        event.frontIndex = mirrorFront;
        event.rearIndex = mirrorRear;
        event.size = mirrorSize;
        event.capacity = n;
        event.items = slots;
        result.circularQueueEvents.push_back(std::move(event));
    };

    auto mirrorEnqueue = [&](const std::string& operation, const core::Process& proc) {
        readyQueue.enqueue(proc);
        slots[mirrorRear] = proc.getProcessId();
        mirrorRear = (mirrorRear + 1) % n;
        ++mirrorSize;
        recordCircularEvent(operation, proc.getProcessId());
    };

    auto mirrorDequeue = [&]() -> core::Process {
        core::Process proc = readyQueue.dequeue();
        slots[mirrorFront].clear();
        mirrorFront = (mirrorFront + 1) % n;
        --mirrorSize;
        if (mirrorSize == 0) {
            mirrorFront = 0;
            mirrorRear = 0;
        }
        recordCircularEvent("dequeue", proc.getProcessId());
        return proc;
    };

    int currentTime = 0;
    std::size_t nextProcess = 0;
    std::size_t completedCount = 0;

    // Add all processes that have already arrived.
    while (nextProcess < n &&
           result.processes[nextProcess].getArrivalTime() <= currentTime) {

        mirrorEnqueue("enqueue", result.processes[nextProcess]);
        ++nextProcess;
    }

    while (completedCount < n) {

        // CPU idle: move to the next arrival.
        if (readyQueue.isEmpty()) {
            int nextArrival =
                result.processes[nextProcess].getArrivalTime();

            result.ganttChart.push_back({
                "IDLE",
                currentTime,
                nextArrival
            });

            currentTime = nextArrival;

            while (nextProcess < n &&
                   result.processes[nextProcess].getArrivalTime()
                       <= currentTime) {

                mirrorEnqueue("enqueue", result.processes[nextProcess]);
                ++nextProcess;
            }
        }

        core::Process process = mirrorDequeue();

        // Record first CPU allocation.
        if (!process.hasStarted()) {
            process.setStartTime(currentTime);
        }

        int start = currentTime;

        int executionTime =
            std::min(timeQuantum, process.getRemainingTime());

        currentTime += executionTime;

        int remaining =
            process.getRemainingTime() - executionTime;

        process.setRemainingTime(remaining);

        result.ganttChart.push_back({
            process.getProcessId(),
            start,
            currentTime
        });

        // Add newly arrived processes to the ready queue.
        while (nextProcess < n &&
               result.processes[nextProcess].getArrivalTime()
                   <= currentTime) {

            mirrorEnqueue("enqueue", result.processes[nextProcess]);
            ++nextProcess;
        }

        if (remaining == 0) {
            process.setCompletionTime(currentTime);
            result.completionHistory.push(process);
            result.completionOrder.push_back(process.getProcessId());
            ++completedCount;
        } else {
            mirrorEnqueue("requeue", process);
        }

        // Update the process in the result.
        for (core::Process& original : result.processes) {
            if (original.getProcessId() == process.getProcessId()) {
                original = process;
                break;
            }
        }
    }

    calculateMetrics(result);
    return result;
}

} // namespace schedulers
