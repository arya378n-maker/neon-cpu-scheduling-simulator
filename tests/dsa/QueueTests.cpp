#include "dsa/Queue.hpp"

#include <cassert>
#include <iostream>
#include <stdexcept>
#include <utility>

using core::Process;
using dsa::Queue;

Process makeProcess(const char* id, int arrival = 0, int burst = 5) {
    return Process(id, arrival, burst);
}

// 1. Test empty queue
void testEmptyQueue() {
    Queue q;

    assert(q.isEmpty());
    assert(q.getSize() == 0);

    bool exceptionCaught = false;

    try {
        q.dequeue();
    } catch (const std::underflow_error&) {
        exceptionCaught = true;
    }

    assert(exceptionCaught);

    exceptionCaught = false;

    try {
        q.peek();
    } catch (const std::underflow_error&) {
        exceptionCaught = true;
    }

    assert(exceptionCaught);

    std::cout << "Empty queue test passed.\n";
}

// 2. Test enqueue
void testEnqueue() {
    Queue q;

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));
    q.enqueue(makeProcess("P3"));

    assert(q.getSize() == 3);
    assert(!q.isEmpty());
    assert(q.peek().getProcessId() == "P1");

    std::cout << "Enqueue test passed.\n";
}

// 3. Test FIFO ordering
void testFIFO() {
    Queue q;

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));
    q.enqueue(makeProcess("P3"));

    Process p1 = q.dequeue();
    Process p2 = q.dequeue();
    Process p3 = q.dequeue();

    assert(p1.getProcessId() == "P1");
    assert(p2.getProcessId() == "P2");
    assert(p3.getProcessId() == "P3");

    assert(q.isEmpty());

    std::cout << "FIFO test passed.\n";
}

// 4. Test peek
void testPeek() {
    Queue q;

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));

    assert(q.peek().getProcessId() == "P1");
    assert(q.getSize() == 2);

    // Peek must not remove the front process.
    assert(q.peek().getProcessId() == "P1");

    std::cout << "Peek test passed.\n";
}

// 5. Test dequeue of the only element
void testSingleElementDequeue() {
    Queue q;

    q.enqueue(makeProcess("P1"));

    Process removed = q.dequeue();

    assert(removed.getProcessId() == "P1");
    assert(q.isEmpty());
    assert(q.getSize() == 0);

    // Reuse queue after becoming empty.
    q.enqueue(makeProcess("P2"));

    assert(q.peek().getProcessId() == "P2");

    std::cout << "Single-element dequeue test passed.\n";
}

// 6. Test dequeue of multiple elements
void testDequeueMultipleElements() {
    Queue q;

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));
    q.enqueue(makeProcess("P3"));

    assert(q.dequeue().getProcessId() == "P1");
    assert(q.dequeue().getProcessId() == "P2");

    assert(q.getSize() == 1);
    assert(q.peek().getProcessId() == "P3");

    std::cout << "Multiple dequeue test passed.\n";
}

// 7. Test deep copy constructor
void testDeepCopyConstructor() {
    Queue original;

    original.enqueue(makeProcess("P1"));
    original.enqueue(makeProcess("P2"));

    Queue copied(original);

    assert(copied.getSize() == 2);

    copied.dequeue();

    assert(copied.getSize() == 1);
    assert(original.getSize() == 2);
    assert(original.peek().getProcessId() == "P1");

    std::cout << "Deep copy constructor test passed.\n";
}

// 8. Test copy assignment
void testCopyAssignment() {
    Queue original;

    original.enqueue(makeProcess("P1"));
    original.enqueue(makeProcess("P2"));

    Queue copied;

    copied.enqueue(makeProcess("OLD"));
    copied = original;

    assert(copied.getSize() == 2);
    assert(copied.peek().getProcessId() == "P1");

    copied.dequeue();

    assert(original.getSize() == 2);
    assert(copied.getSize() == 1);

    std::cout << "Copy assignment test passed.\n";
}

// 9. Test move constructor
void testMoveConstructor() {
    Queue original;

    original.enqueue(makeProcess("P1"));
    original.enqueue(makeProcess("P2"));

    Queue moved(std::move(original));

    assert(moved.getSize() == 2);
    assert(moved.peek().getProcessId() == "P1");
    assert(original.isEmpty());

    std::cout << "Move constructor test passed.\n";
}

// 10. Test move assignment
void testMoveAssignment() {
    Queue original;

    original.enqueue(makeProcess("P1"));
    original.enqueue(makeProcess("P2"));

    Queue destination;
    destination.enqueue(makeProcess("OLD"));

    destination = std::move(original);

    assert(destination.getSize() == 2);
    assert(destination.peek().getProcessId() == "P1");
    assert(original.isEmpty());

    std::cout << "Move assignment test passed.\n";
}

// 11. Test clear and reuse
void testClearAndReuse() {
    Queue q;

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));

    q.clear();

    assert(q.isEmpty());
    assert(q.getSize() == 0);

    q.enqueue(makeProcess("P3"));

    assert(q.getSize() == 1);
    assert(q.peek().getProcessId() == "P3");

    std::cout << "Clear and reuse test passed.\n";
}

int main() {
    std::cout << "\n===== QUEUE UNIT TESTS =====\n\n";

    testEmptyQueue();
    testEnqueue();
    testFIFO();
    testPeek();
    testSingleElementDequeue();
    testDequeueMultipleElements();
    testDeepCopyConstructor();
    testCopyAssignment();
    testMoveConstructor();
    testMoveAssignment();
    testClearAndReuse();

    std::cout << "\nAll Queue tests passed successfully!\n";

    return 0;
}