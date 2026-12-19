#ifndef DSA_QUEUE_HPP
#define DSA_QUEUE_HPP

#include "core/Process.hpp"

#include <cstddef>

namespace dsa {

class Queue {
private:
    // Each node stores one Process and a pointer to the next node.
    struct Node {
        core::Process data;
        Node* next;

        explicit Node(const core::Process& process);
    };

    Node* front_;
    Node* rear_;
    std::size_t size_;

public:
    // Constructor and destructor
    Queue() noexcept;
    ~Queue() noexcept;

    // Copy control: deep copy
    Queue(const Queue& other);
    Queue& operator=(const Queue& other);

    // Move control
    Queue(Queue&& other) noexcept;
    Queue& operator=(Queue&& other) noexcept;

    // Queue operations
    void enqueue(const core::Process& process);

    // Throws std::underflow_error if the queue is empty.
    core::Process dequeue();

    // Returns the front process without removing it.
    // Throws std::underflow_error if the queue is empty.
    core::Process& peek();
    const core::Process& peek() const;

    bool isEmpty() const noexcept;
    std::size_t getSize() const noexcept;

    // Deletes all nodes.
    void clear() noexcept;

private:
    void swap(Queue& other) noexcept;
};

} // namespace dsa

#endif // DSA_QUEUE_HPP