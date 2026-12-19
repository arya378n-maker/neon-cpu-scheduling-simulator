#include "dsa/CircularQueue.hpp"

#include <cassert>
#include <iostream>
#include <stdexcept>
#include <utility>

using core::Process;
using dsa::CircularQueue;

Process makeProcess(const char* id, int arrival = 0, int burst = 5) {
    return Process(id, arrival, burst);
}

// 1. Empty queue and invalid capacity
void testEmptyQueue() {
    CircularQueue q(3);

    assert(q.isEmpty());
    assert(!q.isFull());
    assert(q.getSize() == 0);
    assert(q.getCapacity() == 3);

    bool caught = false;

    try {
        q.dequeue();
    } catch (const std::underflow_error&) {
        caught = true;
    }

    assert(caught);

    caught = false;

    try {
        q.peek();
    } catch (const std::underflow_error&) {
        caught = true;
    }

    assert(caught);

    std::cout << "Empty queue test passed.\n";
}

// 2. Invalid capacity
void testInvalidCapacity() {
    bool caught = false;

    try {
        CircularQueue q(0);
    } catch (const std::invalid_argument&) {
        caught = true;
    }

    assert(caught);

    std::cout << "Invalid capacity test passed.\n";
}

// 3. Enqueue and full condition
void testEnqueueAndFull() {
    CircularQueue q(3);

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));
    q.enqueue(makeProcess("P3"));

    assert(q.getSize() == 3);
    assert(q.isFull());

    bool caught = false;

    try {
        q.enqueue(makeProcess("P4"));
    } catch (const std::overflow_error&) {
        caught = true;
    }

    assert(caught);

    std::cout << "Enqueue and full condition test passed.\n";
}

// 4. FIFO ordering
void testFIFO() {
    CircularQueue q(3);

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));
    q.enqueue(makeProcess("P3"));

    assert(q.dequeue().getProcessId() == "P1");
    assert(q.dequeue().getProcessId() == "P2");
    assert(q.dequeue().getProcessId() == "P3");

    assert(q.isEmpty());

    std::cout << "FIFO test passed.\n";
}

// 5. Circular wrap-around
void testWrapAround() {
    CircularQueue q(3);

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));
    q.enqueue(makeProcess("P3"));

    q.dequeue(); // Remove P1
    q.dequeue(); // Remove P2

    q.enqueue(makeProcess("P4"));
    q.enqueue(makeProcess("P5"));

    assert(q.isFull());

    assert(q.dequeue().getProcessId() == "P3");
    assert(q.dequeue().getProcessId() == "P4");
    assert(q.dequeue().getProcessId() == "P5");

    assert(q.isEmpty());

    std::cout << "Wrap-around test passed.\n";
}

// 6. Peek
void testPeek() {
    CircularQueue q(3);

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));

    assert(q.peek().getProcessId() == "P1");
    assert(q.getSize() == 2);

    assert(q.peek().getProcessId() == "P1");

    std::cout << "Peek test passed.\n";
}

// 7. Single-element queue
void testSingleElement() {
    CircularQueue q(2);

    q.enqueue(makeProcess("P1"));

    assert(q.getSize() == 1);
    assert(q.dequeue().getProcessId() == "P1");
    assert(q.isEmpty());

    q.enqueue(makeProcess("P2"));

    assert(q.peek().getProcessId() == "P2");

    std::cout << "Single-element test passed.\n";
}

// 8. Clear and reuse
void testClearAndReuse() {
    CircularQueue q(3);

    q.enqueue(makeProcess("P1"));
    q.enqueue(makeProcess("P2"));

    q.clear();

    assert(q.isEmpty());
    assert(q.getSize() == 0);
    assert(q.getCapacity() == 3);

    q.enqueue(makeProcess("P3"));

    assert(q.peek().getProcessId() == "P3");

    std::cout << "Clear and reuse test passed.\n";
}

// 9. Deep copy constructor
void testCopyConstructor() {
    CircularQueue original(3);

    original.enqueue(makeProcess("P1"));
    original.enqueue(makeProcess("P2"));
    original.enqueue(makeProcess("P3"));

    original.dequeue();
    original.enqueue(makeProcess("P4"));

    CircularQueue copied(original);

    assert(copied.getSize() == 3);

    assert(copied.dequeue().getProcessId() == "P2");
    assert(copied.dequeue().getProcessId() == "P3");
    assert(copied.dequeue().getProcessId() == "P4");

    assert(original.getSize() == 3);
    assert(original.peek().getProcessId() == "P2");

    std::cout << "Copy constructor test passed.\n";
}

// 10. Copy assignment
void testCopyAssignment() {
    CircularQueue original(3);

    original.enqueue(makeProcess("P1"));
    original.enqueue(makeProcess("P2"));

    CircularQueue copied(2);
    copied.enqueue(makeProcess("OLD"));

    copied = original;

    assert(copied.getCapacity() == 3);
    assert(copied.getSize() == 2);
    assert(copied.peek().getProcessId() == "P1");

    copied.dequeue();

    assert(original.getSize() == 2);

    std::cout << "Copy assignment test passed.\n";
}

// 11. Move constructor
void testMoveConstructor() {
    CircularQueue original(3);

    original.enqueue(makeProcess("P1"));
    original.enqueue(makeProcess("P2"));

    CircularQueue moved(std::move(original));

    assert(moved.getSize() == 2);
    assert(moved.peek().getProcessId() == "P1");

    assert(original.isEmpty());
    assert(original.getCapacity() == 0);

    std::cout << "Move constructor test passed.\n";
}

// 12. Move assignment
void testMoveAssignment() {
    CircularQueue original(3);

    original.enqueue(makeProcess("P1"));
    original.enqueue(makeProcess("P2"));

    CircularQueue destination(2);
    destination.enqueue(makeProcess("OLD"));

    destination = std::move(original);

    assert(destination.getSize() == 2);
    assert(destination.getCapacity() == 3);
    assert(destination.peek().getProcessId() == "P1");

    assert(original.isEmpty());

    std::cout << "Move assignment test passed.\n";
}

int main() {
    std::cout << "\n===== CIRCULAR QUEUE TESTS =====\n\n";

    testEmptyQueue();
    testInvalidCapacity();
    testEnqueueAndFull();
    testFIFO();
    testWrapAround();
    testPeek();
    testSingleElement();
    testClearAndReuse();
    testCopyConstructor();
    testCopyAssignment();
    testMoveConstructor();
    testMoveAssignment();

    std::cout << "\nAll Circular Queue tests passed successfully!\n";

    return 0;
}