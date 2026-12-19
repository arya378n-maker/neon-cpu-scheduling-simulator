
#ifndef SCHEDULERS_SCHEDULER_HPP
#define SCHEDULERS_SCHEDULER_HPP

#include "../core/Process.hpp"
#include "../dsa/DoublyLinkedList.hpp"
#include "../dsa/Stack.hpp"

#include <cstddef>
#include <string>
#include <vector>

namespace schedulers {

struct GanttBlock {
    std::string processId;
    int startTime;
    int endTime;
};

struct QueueEvent {
    std::string operation; // "enqueue", "dequeue", or "requeue"
    std::string processId;
    std::size_t frontIndex = 0;
    std::size_t rearIndex = 0;
    std::size_t size = 0;
    std::size_t capacity = 0;
    std::vector<std::string> items; // Queue: front->rear. CircularQueue: buffer slots ("" = empty).
};

struct SchedulingResult {
    std::string algorithmName;

    std::vector<core::Process> processes;
    std::vector<GanttBlock> ganttChart;
    dsa::Stack completionHistory;

    int timeQuantum = 0;
    std::size_t queueCapacity = 0;
    std::vector<QueueEvent> queueEvents;
    std::vector<QueueEvent> circularQueueEvents;
    std::vector<std::string> completionOrder;

    double averageWaitingTime = 0.0;
    double averageTurnaroundTime = 0.0;
};

class Scheduler {
public:
    static SchedulingResult runFCFS(
        const dsa::DoublyLinkedList& processList);

    static SchedulingResult runSJF(
        const dsa::DoublyLinkedList& processList);

    static SchedulingResult runRoundRobin(
        const dsa::DoublyLinkedList& processList,
        int timeQuantum);

private:
    static void calculateMetrics(SchedulingResult& result);
};

} // namespace schedulers

#endif
