
#include "core/Process.hpp"

#include <cassert>
#include <iostream>
#include <stdexcept>

using core::Process;

// Helper function to test exceptions
template <typename ExceptionType, typename Function>
void expectException(Function function) {
    bool exceptionThrown = false;

    try {
        function();
    }
    catch (const ExceptionType&) {
        exceptionThrown = true;
    }

    assert(exceptionThrown);
}

// Test 1: Default constructor
void testDefaultConstructor() {
    Process p;

    assert(p.getProcessId().empty());
    assert(p.getArrivalTime() == 0);
    assert(p.getBurstTime() == 0);
    assert(p.getRemainingTime() == 0);

    assert(p.getStartTime() == Process::UNSET);
    assert(p.getCompletionTime() == Process::UNSET);
    assert(p.getTurnaroundTime() == Process::UNSET);
    assert(p.getWaitingTime() == Process::UNSET);
    assert(p.getResponseTime() == Process::UNSET);
}

// Test 2: Parameterized constructor
void testParameterizedConstructor() {
    Process p("P1", 2, 8);

    assert(p.getProcessId() == "P1");
    assert(p.getArrivalTime() == 2);
    assert(p.getBurstTime() == 8);
    assert(p.getRemainingTime() == 8);

    assert(!p.hasStarted());
    assert(!p.isCompleted());
}

// Test 3: All getters and setters
void testGettersAndSetters() {
    Process p("P1", 0, 5);

    p.setProcessId("P2");
    p.setArrivalTime(2);
    p.setBurstTime(10);
    p.setRemainingTime(7);
    p.setStartTime(3);
    p.setCompletionTime(13);
    p.setTurnaroundTime(11);
    p.setWaitingTime(1);
    p.setResponseTime(1);

    assert(p.getProcessId() == "P2");
    assert(p.getArrivalTime() == 2);
    assert(p.getBurstTime() == 10);
    assert(p.getRemainingTime() == 7);
    assert(p.getStartTime() == 3);
    assert(p.getCompletionTime() == 13);
    assert(p.getTurnaroundTime() == 11);
    assert(p.getWaitingTime() == 1);
    assert(p.getResponseTime() == 1);

    assert(p.hasStarted());
    assert(p.isCompleted());
}

// Test 4: Invalid process IDs
void testInvalidProcessIds() {
    expectException<std::invalid_argument>(
        [] { Process p("", 0, 5); }
    );

    expectException<std::invalid_argument>(
        [] { Process p("   ", 0, 5); }
    );

    Process p("P1", 0, 5);

    expectException<std::invalid_argument>(
        [&] { p.setProcessId(""); }
    );
}

// Test 5: Invalid arrival time
void testInvalidArrivalTime() {
    expectException<std::invalid_argument>(
        [] { Process p("P1", -1, 5); }
    );

    Process p("P1", 0, 5);

    expectException<std::invalid_argument>(
        [&] { p.setArrivalTime(-1); }
    );
}

// Test 6: Invalid burst time
void testInvalidBurstTime() {
    expectException<std::invalid_argument>(
        [] { Process p("P1", 0, 0); }
    );

    expectException<std::invalid_argument>(
        [] { Process p("P1", 0, -5); }
    );

    Process p("P1", 0, 5);

    expectException<std::invalid_argument>(
        [&] { p.setBurstTime(0); }
    );

    expectException<std::invalid_argument>(
        [&] { p.setBurstTime(-5); }
    );
}

// Test 7: Remaining time validation
void testRemainingTime() {
    Process p("P1", 0, 10);

    p.setRemainingTime(5);
    assert(p.getRemainingTime() == 5);

    expectException<std::invalid_argument>(
        [&] { p.setRemainingTime(-1); }
    );

    expectException<std::invalid_argument>(
        [&] { p.setRemainingTime(11); }
    );
}

// Test 8: Start and completion time validation
void testTimeValidation() {
    Process p("P1", 3, 10);

    expectException<std::invalid_argument>(
        [&] { p.setStartTime(2); }
    );

    expectException<std::invalid_argument>(
        [&] { p.setStartTime(-1); }
    );

    p.setStartTime(5);

    expectException<std::invalid_argument>(
        [&] { p.setCompletionTime(4); }
    );

    expectException<std::invalid_argument>(
        [&] { p.setCompletionTime(-1); }
    );

    p.setCompletionTime(15);

    expectException<std::invalid_argument>(
        [&] { p.setStartTime(16); }
    );

    assert(p.getStartTime() == 5);
    assert(p.getCompletionTime() == 15);
}

// Test 9: Metric validation
void testMetricValidation() {
    Process p("P1", 0, 5);

    expectException<std::invalid_argument>(
        [&] { p.setTurnaroundTime(-1); }
    );

    expectException<std::invalid_argument>(
        [&] { p.setWaitingTime(-1); }
    );

    expectException<std::invalid_argument>(
        [&] { p.setResponseTime(-1); }
    );
}

// Test 10: Reset runtime state
void testRuntimeReset() {
    Process p("P1", 0, 10);

    p.setRemainingTime(3);
    p.setStartTime(2);
    p.setCompletionTime(12);
    p.setTurnaroundTime(12);
    p.setWaitingTime(2);
    p.setResponseTime(2);

    p.resetRuntimeState();

    assert(p.getRemainingTime() == 10);
    assert(p.getStartTime() == Process::UNSET);
    assert(p.getCompletionTime() == Process::UNSET);
    assert(p.getTurnaroundTime() == Process::UNSET);
    assert(p.getWaitingTime() == Process::UNSET);
    assert(p.getResponseTime() == Process::UNSET);

    assert(!p.hasStarted());
    assert(!p.isCompleted());
}

// Test 11: Burst time modification after starting
void testBurstTimeAfterStart() {
    Process p("P1", 0, 10);

    p.setStartTime(2);

    expectException<std::logic_error>(
        [&] { p.setBurstTime(15); }
    );
}

// Test 12: Metric consistency after time changes
void testMetricConsistency() {
    Process p("P1", 0, 10);

    p.setStartTime(2);
    p.setCompletionTime(12);

    p.setTurnaroundTime(12);
    p.setWaitingTime(2);
    p.setResponseTime(2);

    // Change arrival time
    p.setArrivalTime(1);

    assert(p.getCompletionTime() - p.getArrivalTime() == 11);

    // Stored turnaround time is still 12
    assert(p.getTurnaroundTime() == 12);

    // Change start time
    p.setStartTime(4);

    // Expected response time is 4 - 1 = 3
    // Stored response time is still 2
    assert(p.getResponseTime() == 2);

    std::cout << "[WARNING] Metric inconsistency detected.\n";
}

// Main function
int main() {

    testDefaultConstructor();
    testParameterizedConstructor();
    testGettersAndSetters();
    testInvalidProcessIds();
    testInvalidArrivalTime();
    testInvalidBurstTime();
    testRemainingTime();
    testTimeValidation();
    testMetricValidation();
    testRuntimeReset();
    testBurstTimeAfterStart();
    testMetricConsistency();

    std::cout << "\nAll Process tests passed successfully!\n";

    return 0;
}
