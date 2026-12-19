#include "dsa/DoublyLinkedList.hpp"

#include <cassert>
#include <iostream>
#include <stdexcept>
#include <string>

using core::Process;
using dsa::DoublyLinkedList;

Process makeProcess(const std::string& id, int arrival = 0, int burst = 5) {
    return Process(id, arrival, burst);
}

void testEmptyList() {
    DoublyLinkedList list;

    assert(list.isEmpty());
    assert(list.getProcessCount() == 0);
    assert(list.searchById("P1") == nullptr);
    assert(!list.deleteById("P1"));

    std::cout << "Empty list test passed.\n";
}

void testInsertAtBeginningAndEnd() {
    DoublyLinkedList list;

    list.insertAtBeginning(makeProcess("P2"));
    list.insertAtBeginning(makeProcess("P1"));
    list.insertAtEnd(makeProcess("P3"));

    assert(list.getProcessCount() == 3);
    assert(!list.isEmpty());

    std::string result;

    list.traverseForward([&result](const Process& p) {
        result += p.getProcessId() + " ";
    });

    assert(result == "P1 P2 P3 ");

    std::cout << "Insertion test passed.\n";
}

void testBackwardTraversal() {
    DoublyLinkedList list;

    list.insertAtEnd(makeProcess("P1"));
    list.insertAtEnd(makeProcess("P2"));
    list.insertAtEnd(makeProcess("P3"));

    std::string result;

    list.traverseBackward([&result](const Process& p) {
        result += p.getProcessId() + " ";
    });

    assert(result == "P3 P2 P1 ");

    std::cout << "Backward traversal test passed.\n";
}

void testDuplicateProcessIds() {
    DoublyLinkedList list;

    list.insertAtEnd(makeProcess("P1"));

    bool beginningRejected = false;
    bool endRejected = false;

    try {
        list.insertAtBeginning(makeProcess("P1"));
    } catch (const std::invalid_argument&) {
        beginningRejected = true;
    }

    try {
        list.insertAtEnd(makeProcess("P1"));
    } catch (const std::invalid_argument&) {
        endRejected = true;
    }

    assert(beginningRejected);
    assert(endRejected);
    assert(list.getProcessCount() == 1);

    std::cout << "Duplicate ID test passed.\n";
}

void testSearch() {
    DoublyLinkedList list;

    list.insertAtEnd(makeProcess("P1", 0, 5));
    list.insertAtEnd(makeProcess("P2", 2, 7));

    Process* found = list.searchById("P2");

    assert(found != nullptr);
    assert(found->getProcessId() == "P2");
    assert(found->getArrivalTime() == 2);
    assert(found->getBurstTime() == 7);

    assert(list.searchById("P99") == nullptr);

    // Confirm that the const search overload works.
    const DoublyLinkedList& constList = list;
    const Process* constFound = constList.searchById("P1");

    assert(constFound != nullptr);
    assert(constFound->getProcessId() == "P1");

    std::cout << "Search test passed.\n";
}

void testDeleteSingleNode() {
    DoublyLinkedList list;

    list.insertAtEnd(makeProcess("P1"));

    assert(list.deleteById("P1"));
    assert(list.isEmpty());
    assert(list.getProcessCount() == 0);

    std::cout << "Single-node deletion test passed.\n";
}

void testDeleteFirstNode() {
    DoublyLinkedList list;

    list.insertAtEnd(makeProcess("P1"));
    list.insertAtEnd(makeProcess("P2"));
    list.insertAtEnd(makeProcess("P3"));

    assert(list.deleteById("P1"));
    assert(list.getProcessCount() == 2);

    std::string result;

    list.traverseForward([&result](const Process& p) {
        result += p.getProcessId() + " ";
    });

    assert(result == "P2 P3 ");

    std::cout << "First-node deletion test passed.\n";
}

void testDeleteLastNode() {
    DoublyLinkedList list;

    list.insertAtEnd(makeProcess("P1"));
    list.insertAtEnd(makeProcess("P2"));
    list.insertAtEnd(makeProcess("P3"));

    assert(list.deleteById("P3"));
    assert(list.getProcessCount() == 2);

    std::string result;

    list.traverseBackward([&result](const Process& p) {
        result += p.getProcessId() + " ";
    });

    assert(result == "P2 P1 ");

    std::cout << "Last-node deletion test passed.\n";
}

void testDeleteMiddleNode() {
    DoublyLinkedList list;

    list.insertAtEnd(makeProcess("P1"));
    list.insertAtEnd(makeProcess("P2"));
    list.insertAtEnd(makeProcess("P3"));

    assert(list.deleteById("P2"));
    assert(list.getProcessCount() == 2);

    std::string result;

    list.traverseForward([&result](const Process& p) {
        result += p.getProcessId() + " ";
    });

    assert(result == "P1 P3 ");

    std::cout << "Middle-node deletion test passed.\n";
}

void testDeleteMissingProcess() {
    DoublyLinkedList list;

    list.insertAtEnd(makeProcess("P1"));

    assert(!list.deleteById("P99"));
    assert(list.getProcessCount() == 1);

    std::cout << "Missing-process deletion test passed.\n";
}

void testDeepCopyConstructor() {
    DoublyLinkedList original;

    original.insertAtEnd(makeProcess("P1"));
    original.insertAtEnd(makeProcess("P2"));

    DoublyLinkedList copied(original);

    assert(copied.getProcessCount() == 2);

    // Modifying the copy must not modify the original.
    assert(copied.deleteById("P1"));

    assert(copied.getProcessCount() == 1);
    assert(original.getProcessCount() == 2);
    assert(original.searchById("P1") != nullptr);

    std::cout << "Deep-copy constructor test passed.\n";
}

void testCopyAssignment() {
    DoublyLinkedList original;
    original.insertAtEnd(makeProcess("P1"));
    original.insertAtEnd(makeProcess("P2"));

    DoublyLinkedList copied;
    copied.insertAtEnd(makeProcess("OLD"));

    copied = original;

    assert(copied.getProcessCount() == 2);
    assert(copied.searchById("P1") != nullptr);

    // Self-assignment must remain safe.
    copied = copied;

    assert(copied.getProcessCount() == 2);

    assert(copied.deleteById("P1"));
    assert(original.searchById("P1") != nullptr);

    std::cout << "Copy-assignment test passed.\n";
}

void testMoveConstructor() {
    DoublyLinkedList original;

    original.insertAtEnd(makeProcess("P1"));
    original.insertAtEnd(makeProcess("P2"));

    DoublyLinkedList moved(std::move(original));

    assert(moved.getProcessCount() == 2);
    assert(moved.searchById("P1") != nullptr);

    assert(original.isEmpty());
    assert(original.getProcessCount() == 0);

    std::cout << "Move-constructor test passed.\n";
}

void testMoveAssignment() {
    DoublyLinkedList original;
    original.insertAtEnd(makeProcess("P1"));
    original.insertAtEnd(makeProcess("P2"));

    DoublyLinkedList destination;
    destination.insertAtEnd(makeProcess("OLD"));

    destination = std::move(original);

    assert(destination.getProcessCount() == 2);
    assert(destination.searchById("P2") != nullptr);

    assert(original.isEmpty());

    // Self-move assignment should not corrupt the list.
    destination = std::move(destination);

    assert(destination.getProcessCount() == 2);

    std::cout << "Move-assignment test passed.\n";
}

void testClearAndReuse() {
    DoublyLinkedList list;

    list.insertAtEnd(makeProcess("P1"));
    list.insertAtEnd(makeProcess("P2"));

    list.clear();

    assert(list.isEmpty());
    assert(list.getProcessCount() == 0);

    // The list should work normally after clear().
    list.insertAtEnd(makeProcess("P3"));

    assert(list.getProcessCount() == 1);
    assert(list.searchById("P3") != nullptr);

    std::cout << "Clear and reuse test passed.\n";
}

void testEmptyTraversalAndNullVisitor() {
    DoublyLinkedList list;

    int count = 0;

    list.traverseForward([&count](const Process&) {
        ++count;
    });

    list.traverseBackward([&count](const Process&) {
        ++count;
    });

    assert(count == 0);

    // Empty callbacks should be safely ignored.
    list.traverseForward({});
    list.traverseBackward({});

    std::cout << "Empty traversal test passed.\n";
}

int main() {
    std::cout << "\n===== DOUBLY LINKED LIST TESTS =====\n\n";

    testEmptyList();
    testInsertAtBeginningAndEnd();
    testBackwardTraversal();
    testDuplicateProcessIds();
    testSearch();

    testDeleteSingleNode();
    testDeleteFirstNode();
    testDeleteLastNode();
    testDeleteMiddleNode();
    testDeleteMissingProcess();

    testDeepCopyConstructor();
    testCopyAssignment();
    testMoveConstructor();
    testMoveAssignment();

    testClearAndReuse();
    testEmptyTraversalAndNullVisitor();

    std::cout << "\nAll Doubly Linked List tests passed successfully!\n";

    return 0;
}