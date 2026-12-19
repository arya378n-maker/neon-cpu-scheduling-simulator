
#include "../../backend/include/dsa/BinarySearchTree.hpp"

#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>
#include <utility>

using core::Process;
using dsa::BinarySearchTree;

void check(bool condition, const std::string& message) {
    if (!condition) {
        throw std::runtime_error("FAILED: " + message);
    }
}

Process makeProcess(const std::string& id) {
    return Process(id, 0, 5);
}

void testEmptyTree() {
    BinarySearchTree tree;

    check(tree.isEmpty(), "Tree should be empty");
    check(tree.getSize() == 0, "Initial size should be zero");
    check(tree.search("P1") == nullptr, "Search in empty tree");

    std::cout << "Empty tree test passed.\n";
}

void testInsertion() {
    BinarySearchTree tree;

    check(tree.insert(makeProcess("P2")), "Insert P2");
    check(tree.insert(makeProcess("P1")), "Insert P1");
    check(tree.insert(makeProcess("P3")), "Insert P3");

    check(tree.getSize() == 3, "Tree size after insertion");

    std::cout << "Insertion test passed.\n";
}

void testDuplicateInsertion() {
    BinarySearchTree tree;

    check(tree.insert(makeProcess("P1")), "First insertion");
    check(!tree.insert(makeProcess("P1")), "Duplicate should be rejected");

    check(tree.getSize() == 1, "Duplicate must not increase size");

    std::cout << "Duplicate insertion test passed.\n";
}

void testSearch() {
    BinarySearchTree tree;

    tree.insert(makeProcess("P20"));
    tree.insert(makeProcess("P10"));
    tree.insert(makeProcess("P30"));

    check(tree.search("P10") != nullptr, "Find P10");
    check(tree.search("P20") != nullptr, "Find P20");
    check(tree.search("P30") != nullptr, "Find P30");
    check(tree.search("P99") == nullptr, "Missing process");

    std::cout << "Search test passed.\n";
}

void testInorderTraversal() {
    BinarySearchTree tree;

    tree.insert(makeProcess("P30"));
    tree.insert(makeProcess("P10"));
    tree.insert(makeProcess("P20"));

    std::vector<std::string> result;

    tree.inorderTraversal([&result](const Process& process) {
        result.push_back(process.getProcessId());
    });

    check(result.size() == 3, "Traversal count");
    check(result[0] == "P10", "First sorted ID");
    check(result[1] == "P20", "Second sorted ID");
    check(result[2] == "P30", "Third sorted ID");

    std::cout << "Inorder traversal test passed.\n";
}

void testDeleteLeaf() {
    BinarySearchTree tree;

    tree.insert(makeProcess("P20"));
    tree.insert(makeProcess("P10"));
    tree.insert(makeProcess("P30"));

    check(tree.remove("P10"), "Delete leaf");
    check(tree.search("P10") == nullptr, "Leaf should be removed");
    check(tree.getSize() == 2, "Size after leaf deletion");

    std::cout << "Leaf deletion test passed.\n";
}

void testDeleteNodeWithOneChild() {
    BinarySearchTree tree;

    tree.insert(makeProcess("P20"));
    tree.insert(makeProcess("P10"));
    tree.insert(makeProcess("P5"));

    check(tree.remove("P10"), "Delete node with one child");
    check(tree.search("P5") != nullptr, "Child should remain");
    check(tree.getSize() == 2, "Size after deletion");

    std::cout << "One-child deletion test passed.\n";
}

void testDeleteNodeWithTwoChildren() {
    BinarySearchTree tree;

    tree.insert(makeProcess("P20"));
    tree.insert(makeProcess("P10"));
    tree.insert(makeProcess("P30"));
    tree.insert(makeProcess("P25"));
    tree.insert(makeProcess("P35"));

    check(tree.remove("P30"), "Delete node with two children");
    check(tree.search("P30") == nullptr, "Deleted node not found");
    check(tree.search("P25") != nullptr, "Successor remains");
    check(tree.search("P35") != nullptr, "Other child remains");
    check(tree.getSize() == 4, "Size after deletion");

    std::cout << "Two-child deletion test passed.\n";
}

void testCopyConstructor() {
    BinarySearchTree original;

    original.insert(makeProcess("P20"));
    original.insert(makeProcess("P10"));

    BinarySearchTree copy(original);

    check(copy.getSize() == 2, "Copied size");
    check(copy.search("P10") != nullptr, "Copied process");

    copy.remove("P10");

    check(original.search("P10") != nullptr,
          "Original must remain unchanged");

    std::cout << "Copy constructor test passed.\n";
}

void testCopyAssignment() {
    BinarySearchTree original;
    BinarySearchTree copy;

    original.insert(makeProcess("P1"));
    original.insert(makeProcess("P2"));

    copy = original;

    check(copy.getSize() == 2, "Copy assignment size");

    copy.remove("P1");

    check(original.search("P1") != nullptr,
          "Original must remain unchanged");

    std::cout << "Copy assignment test passed.\n";
}

void testMoveOperations() {
    BinarySearchTree original;
    original.insert(makeProcess("P1"));

    BinarySearchTree moved(std::move(original));

    check(moved.search("P1") != nullptr, "Move constructor");
    check(original.isEmpty(), "Moved-from tree should be empty");

    BinarySearchTree assigned;
    assigned.insert(makeProcess("P2"));
    assigned = std::move(moved);

    check(assigned.search("P1") != nullptr, "Move assignment");
    check(moved.isEmpty(), "Moved-from tree after assignment");

    std::cout << "Move operations test passed.\n";
}

void testClearAndReuse() {
    BinarySearchTree tree;

    tree.insert(makeProcess("P1"));
    tree.insert(makeProcess("P2"));

    tree.clear();

    check(tree.isEmpty(), "Tree should be empty after clear");
    check(tree.getSize() == 0, "Size after clear");

    tree.insert(makeProcess("P3"));

    check(tree.search("P3") != nullptr, "Reuse after clear");

    std::cout << "Clear and reuse test passed.\n";
}

int main() {
    try {
        std::cout << "\n===== BINARY SEARCH TREE TESTS =====\n\n";

        testEmptyTree();
        testInsertion();
        testDuplicateInsertion();
        testSearch();
        testInorderTraversal();
        testDeleteLeaf();
        testDeleteNodeWithOneChild();
        testDeleteNodeWithTwoChildren();
        testCopyConstructor();
        testCopyAssignment();
        testMoveOperations();
        testClearAndReuse();

        std::cout << "\nAll Binary Search Tree tests passed successfully!\n";
    } catch (const std::exception& error) {
        std::cerr << "\n" << error.what() << '\n';
        return 1;
    }

    return 0;
}
