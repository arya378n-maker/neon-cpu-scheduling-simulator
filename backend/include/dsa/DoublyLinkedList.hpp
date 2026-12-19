#ifndef DSA_DOUBLY_LINKED_LIST_HPP
#define DSA_DOUBLY_LINKED_LIST_HPP

#include "core/Process.hpp"

#include <cstddef>
#include <functional>
#include <string>

namespace dsa {

/**
 * Custom doubly linked list storing core::Process objects.
 *
 * Uses manual dynamic memory allocation (new/delete) with no STL containers.
 * Enforces unique process IDs on insertion so ID-based search and deletion
 * remain unambiguous for CPU scheduling simulations.
 */
class DoublyLinkedList {
public:
    /**
     * Node storing a single core::Process and bidirectional links.
     */
    struct Node {
        core::Process data;
        Node* prev;
        Node* next;

        explicit Node(
            const core::Process& process,
            Node* prevNode = nullptr,
            Node* nextNode = nullptr);
    };

    // Callback type used by forward and backward traversal.
    using ConstVisitor = std::function<void(const core::Process&)>;

    // Default constructor: creates an empty list.
    DoublyLinkedList() noexcept;

    // Destructor: releases all dynamically allocated nodes.
    ~DoublyLinkedList() noexcept;

    // Deep copy constructor and copy assignment (strong exception guarantee).
    DoublyLinkedList(const DoublyLinkedList& other);
    DoublyLinkedList& operator=(const DoublyLinkedList& other);

    // Move constructor and move assignment (transfers node ownership in O(1)).
    DoublyLinkedList(DoublyLinkedList&& other) noexcept;
    DoublyLinkedList& operator=(DoublyLinkedList&& other) noexcept;

    // Inserts a process at the head. Throws std::invalid_argument on duplicate ID.
    void insertAtBeginning(const core::Process& process);

    // Inserts a process at the tail. Throws std::invalid_argument on duplicate ID.
    void insertAtEnd(const core::Process& process);

    // Deletes the node matching processId. Returns true if removed, false if not found.
    bool deleteById(const std::string& processId) noexcept;

    // Searches for a process by ID. Returns nullptr if not found.
    core::Process* searchById(const std::string& processId) noexcept;
    const core::Process* searchById(const std::string& processId) const noexcept;

    // Traverses from head to tail, invoking visit on each process.
    void traverseForward(const ConstVisitor& visit) const;

    // Traverses from tail to head, invoking visit on each process.
    void traverseBackward(const ConstVisitor& visit) const;

    // Returns the number of processes currently stored in the list.
    std::size_t getProcessCount() const noexcept;

    // Returns true when the list contains no nodes.
    bool isEmpty() const noexcept;

    // Deletes all nodes and resets the list to an empty state.
    void clear() noexcept;

private:
    Node* findNode(const std::string& processId) const noexcept;
    void swap(DoublyLinkedList& other) noexcept;

    Node* head_;
    Node* tail_;
    std::size_t size_;
};

} // namespace dsa

#endif // DSA_DOUBLY_LINKED_LIST_HPP
