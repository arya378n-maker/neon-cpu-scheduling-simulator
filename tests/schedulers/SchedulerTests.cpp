
#include "../../backend/include/schedulers/Scheduler.hpp"

#include <cmath>
#include <iostream>
#include <stdexcept>
#include <string>

using core::Process;
using dsa::DoublyLinkedList;
using schedulers::Scheduler;
using schedulers::SchedulingResult;

void check(bool condition, const std::string& message) {
    if (!condition) {
        throw std::runtime_error("FAILED: " + message);
    }
}

bool approximatelyEqual(double a, double b) {
    return std::fabs(a - b) < 0.01;
}

DoublyLinkedList createSampleProcesses() {
    DoublyLinkedList processes;

    processes.insertAtEnd(Process("P1", 0, 5));
    processes.insertAtEnd(Process("P2", 1, 3));
    processes.insertAtEnd(Process("P3", 2, 1));

    return processes;
}

void printResult(const SchedulingResult& result) {
    std::cout << "\n" << result.algorithmName << "\n";
    std::cout << "Gantt Chart: ";

    for (const auto& block : result.ganttChart) {
        std::cout << "[" << block.processId << ": "
                  << block.startTime << "-"
                  << block.endTime << "] ";
    }

    std::cout << "\nAverage Waiting Time: "
              << result.averageWaitingTime;

    std::cout << "\nAverage Turnaround Time: "
              << result.averageTurnaroundTime << "\n";
}

void testFCFS() {
    DoublyLinkedList processes = createSampleProcesses();
    SchedulingResult result = Scheduler::runFCFS(processes);

    check(result.processes.size() == 3, "FCFS process count");
    check(result.ganttChart.size() == 3, "FCFS Gantt blocks");

    check(result.ganttChart[0].processId == "P1", "FCFS first process");
    check(result.ganttChart[1].processId == "P2", "FCFS second process");
    check(result.ganttChart[2].processId == "P3", "FCFS third process");

    check(result.processes[0].getCompletionTime() == 5,
          "FCFS P1 completion");
    check(result.processes[1].getCompletionTime() == 8,
          "FCFS P2 completion");
    check(result.processes[2].getCompletionTime() == 9,
          "FCFS P3 completion");

    check(approximatelyEqual(result.averageWaitingTime, 10.0 / 3.0),
          "FCFS average waiting time");
    check(approximatelyEqual(result.averageTurnaroundTime, 19.0 / 3.0),
          "FCFS average turnaround time");

    printResult(result);
    std::cout << "FCFS test passed.\n";
}

void testSJF() {
    DoublyLinkedList processes = createSampleProcesses();
    SchedulingResult result = Scheduler::runSJF(processes);

    check(result.ganttChart.size() == 3, "SJF Gantt blocks");

    check(result.ganttChart[0].processId == "P1", "SJF first process");
    check(result.ganttChart[1].processId == "P3", "SJF second process");
    check(result.ganttChart[2].processId == "P2", "SJF third process");

    check(result.processes[0].getCompletionTime() == 5,
          "SJF P1 completion");
    check(result.processes[1].getCompletionTime() == 9,
          "SJF P2 completion");
    check(result.processes[2].getCompletionTime() == 6,
          "SJF P3 completion");

    check(approximatelyEqual(result.averageWaitingTime, 8.0 / 3.0),
          "SJF average waiting time");
    check(approximatelyEqual(result.averageTurnaroundTime, 17.0 / 3.0),
          "SJF average turnaround time");

    printResult(result);
    std::cout << "SJF test passed.\n";
}

void testRoundRobin() {
    DoublyLinkedList processes = createSampleProcesses();
    SchedulingResult result = Scheduler::runRoundRobin(processes, 2);

    check(result.ganttChart.size() == 6, "RR Gantt blocks");

    check(result.ganttChart[0].processId == "P1", "RR first block");
    check(result.ganttChart[1].processId == "P2", "RR second block");
    check(result.ganttChart[2].processId == "P3", "RR third block");
    check(result.ganttChart[3].processId == "P1", "RR fourth block");
    check(result.ganttChart[4].processId == "P2", "RR fifth block");
    check(result.ganttChart[5].processId == "P1", "RR sixth block");

    check(result.processes[0].getCompletionTime() == 9,
          "RR P1 completion");
    check(result.processes[1].getCompletionTime() == 8,
          "RR P2 completion");
    check(result.processes[2].getCompletionTime() == 5,
          "RR P3 completion");

    check(approximatelyEqual(result.averageWaitingTime, 10.0 / 3.0),
          "RR average waiting time");
    check(approximatelyEqual(result.averageTurnaroundTime, 19.0 / 3.0),
          "RR average turnaround time");

    printResult(result);
    std::cout << "Round Robin test passed.\n";
}

void testInvalidQuantum() {
    DoublyLinkedList processes = createSampleProcesses();
    bool exceptionThrown = false;

    try {
        Scheduler::runRoundRobin(processes, 0);
    } catch (const std::invalid_argument&) {
        exceptionThrown = true;
    }

    check(exceptionThrown, "Invalid quantum should throw an exception");
    std::cout << "Invalid quantum test passed.\n";
}

void testEmptyProcessList() {
    DoublyLinkedList processes;

    SchedulingResult fcfs = Scheduler::runFCFS(processes);
    SchedulingResult sjf = Scheduler::runSJF(processes);
    SchedulingResult rr = Scheduler::runRoundRobin(processes, 2);

    check(fcfs.processes.empty(), "Empty FCFS result");
    check(sjf.processes.empty(), "Empty SJF result");
    check(rr.processes.empty(), "Empty RR result");

    check(fcfs.averageWaitingTime == 0, "Empty FCFS average");
    check(sjf.averageWaitingTime == 0, "Empty SJF average");
    check(rr.averageWaitingTime == 0, "Empty RR average");

    std::cout << "Empty process list test passed.\n";
}

int main() {
    try {
        std::cout << "\n===== SCHEDULING UNIT TESTS =====\n";

        testFCFS();
        testSJF();
        testRoundRobin();
        testInvalidQuantum();
        testEmptyProcessList();

        std::cout << "\nAll Scheduling tests passed successfully!\n";
    } catch (const std::exception& error) {
        std::cerr << "\n" << error.what() << '\n';
        return 1;
    }

    return 0;
}
