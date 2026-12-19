#ifndef DSA_STACK_HPP
#define DSA_STACK_HPP

#include "core/Process.hpp"

#include <cstddef>

namespace dsa {

class Stack {
private:
    // Node stores a Process and points to the next node below it.
    struct Node {
        core::Process data;
        Node* next;

        explicit Node(const core::Process& process);
    };

    Node* top_;
    std::size_t size_;

public:
    // Constructor and destructor
    Stack() noexcept;
    ~Stack() noexcept;

    // Deep copy operations
    Stack(const Stack& other);
    Stack& operator=(const Stack& other);

    // Move operations
    Stack(Stack&& other) noexcept;
    Stack& operator=(Stack&& other) noexcept;

    // Stack operations
    void push(const core::Process& process);

    // Removes and returns the top process.
    // Throws std::underflow_error when empty.
    core::Process pop();

    // Returns the top process without removing it.
    // Throws std::underflow_error when empty.
    core::Process& peek();
    const core::Process& peek() const;

    bool isEmpty() const noexcept;
    std::size_t getSize() const noexcept;

    // Deletes all nodes.
    void clear() noexcept;

private:
    void swap(Stack& other) noexcept;
};

} // namespace dsa

#endif // DSA_STACK_HPP