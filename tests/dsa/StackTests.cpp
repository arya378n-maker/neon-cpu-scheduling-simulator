#include "dsa/Stack.hpp"

#include <cassert>
#include <iostream>
#include <stdexcept>
#include <utility>

using core::Process;
using dsa::Stack;

Process makeProcess(const char* id, int arrival = 0, int burst = 5) {
    return Process(id, arrival, burst);
}

// 1. Test empty stack
void testEmptyStack() {
    Stack s;

    assert(s.isEmpty());
    assert(s.getSize() == 0);

    bool caught = false;

    try {
        s.pop();
    } catch (const std::underflow_error&) {
        caught = true;
    }

    assert(caught);

    caught = false;

    try {
        s.peek();
    } catch (const std::underflow_error&) {
        caught = true;
    }

    assert(caught);

    std::cout << "Empty stack test passed.\n";
}

// 2. Test push
void testPush() {
    Stack s;

    s.push(makeProcess("P1"));
    s.push(makeProcess("P2"));
    s.push(makeProcess("P3"));

    assert(s.getSize() == 3);
    assert(!s.isEmpty());
    assert(s.peek().getProcessId() == "P3");

    std::cout << "Push test passed.\n";
}

// 3. Test LIFO ordering
void testLIFO() {
    Stack s;

    s.push(makeProcess("P1"));
    s.push(makeProcess("P2"));
    s.push(makeProcess("P3"));

    assert(s.pop().getProcessId() == "P3");
    assert(s.pop().getProcessId() == "P2");
    assert(s.pop().getProcessId() == "P1");

    assert(s.isEmpty());

    std::cout << "LIFO test passed.\n";
}

// 4. Test peek
void testPeek() {
    Stack s;

    s.push(makeProcess("P1"));
    s.push(makeProcess("P2"));

    assert(s.peek().getProcessId() == "P2");
    assert(s.getSize() == 2);

    // Peek must not remove the top element.
    assert(s.peek().getProcessId() == "P2");

    std::cout << "Peek test passed.\n";
}

// 5. Test single element
void testSingleElement() {
    Stack s;

    s.push(makeProcess("P1"));

    assert(s.getSize() == 1);
    assert(s.pop().getProcessId() == "P1");
    assert(s.isEmpty());

    std::cout << "Single element test passed.\n";
}

// 6. Test deep copy constructor
void testCopyConstructor() {
    Stack original;

    original.push(makeProcess("P1"));
    original.push(makeProcess("P2"));

    Stack copied(original);

    assert(copied.getSize() == 2);
    assert(copied.pop().getProcessId() == "P2");

    assert(original.getSize() == 2);
    assert(original.peek().getProcessId() == "P2");

    std::cout << "Copy constructor test passed.\n";
}

// 7. Test copy assignment
void testCopyAssignment() {
    Stack original;

    original.push(makeProcess("P1"));
    original.push(makeProcess("P2"));

    Stack copied;
    copied.push(makeProcess("OLD"));

    copied = original;

    assert(copied.getSize() == 2);
    assert(copied.peek().getProcessId() == "P2");

    copied.pop();

    assert(original.getSize() == 2);

    std::cout << "Copy assignment test passed.\n";
}

// 8. Test move constructor
void testMoveConstructor() {
    Stack original;

    original.push(makeProcess("P1"));
    original.push(makeProcess("P2"));

    Stack moved(std::move(original));

    assert(moved.getSize() == 2);
    assert(moved.peek().getProcessId() == "P2");

    assert(original.isEmpty());

    std::cout << "Move constructor test passed.\n";
}

// 9. Test move assignment
void testMoveAssignment() {
    Stack original;

    original.push(makeProcess("P1"));
    original.push(makeProcess("P2"));

    Stack destination;
    destination.push(makeProcess("OLD"));

    destination = std::move(original);

    assert(destination.getSize() == 2);
    assert(destination.peek().getProcessId() == "P2");

    assert(original.isEmpty());

    std::cout << "Move assignment test passed.\n";
}

// 10. Test clear and reuse
void testClearAndReuse() {
    Stack s;

    s.push(makeProcess("P1"));
    s.push(makeProcess("P2"));

    s.clear();

    assert(s.isEmpty());
    assert(s.getSize() == 0);

    s.push(makeProcess("P3"));

    assert(s.getSize() == 1);
    assert(s.peek().getProcessId() == "P3");

    std::cout << "Clear and reuse test passed.\n";
}

int main() {
    std::cout << "\n===== STACK UNIT TESTS =====\n\n";

    testEmptyStack();
    testPush();
    testLIFO();
    testPeek();
    testSingleElement();
    testCopyConstructor();
    testCopyAssignment();
    testMoveConstructor();
    testMoveAssignment();
    testClearAndReuse();

    std::cout << "\nAll Stack tests passed successfully!\n";

    return 0;
}