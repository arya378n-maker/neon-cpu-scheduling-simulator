#include "dsa/Stack.hpp"

#include <stdexcept>
#include <utility>

namespace dsa {

// Node constructor
Stack::Node::Node(const core::Process& process)
    : data(process), next(nullptr) {}

// Stack constructor
Stack::Stack() noexcept
    : top_(nullptr), size_(0) {}

// Stack destructor
Stack::~Stack() noexcept {
    clear();
}

// Deep copy constructor
Stack::Stack(const Stack& other)
    : top_(nullptr), size_(0) {

    // Copy nodes in the same top-to-bottom order.
    Stack temp;
    Node* current = other.top_;

    while (current != nullptr) {
        // Build in reverse temporarily, then reverse links below.
        Node* newNode = new Node(current->data);
        newNode->next = temp.top_;
        temp.top_ = newNode;
        ++temp.size_;

        current = current->next;
    }

    // Reverse temporary stack to restore original order.
    Node* previous = nullptr;
    Node* currentNode = temp.top_;

    while (currentNode != nullptr) {
        Node* nextNode = currentNode->next;
        currentNode->next = previous;
        previous = currentNode;
        currentNode = nextNode;
    }

    temp.top_ = previous;
    swap(temp);
}

// Copy assignment using copy-and-swap
Stack& Stack::operator=(const Stack& other) {
    if (this != &other) {
        Stack temp(other);
        swap(temp);
    }

    return *this;
}

// Move constructor
Stack::Stack(Stack&& other) noexcept
    : top_(other.top_), size_(other.size_) {

    other.top_ = nullptr;
    other.size_ = 0;
}

// Move assignment
Stack& Stack::operator=(Stack&& other) noexcept {
    if (this != &other) {
        clear();

        top_ = other.top_;
        size_ = other.size_;

        other.top_ = nullptr;
        other.size_ = 0;
    }

    return *this;
}

// Push a process onto the top
void Stack::push(const core::Process& process) {
    Node* newNode = new Node(process);

    newNode->next = top_;
    top_ = newNode;

    ++size_;
}

// Remove and return the top process
core::Process Stack::pop() {
    if (isEmpty()) {
        throw std::underflow_error("Cannot pop from an empty Stack.");
    }

    Node* temp = top_;
    core::Process removedProcess = temp->data;

    top_ = top_->next;

    delete temp;
    --size_;

    return removedProcess;
}

// Return top process (modifiable)
core::Process& Stack::peek() {
    if (isEmpty()) {
        throw std::underflow_error("Cannot peek into an empty Stack.");
    }

    return top_->data;
}

// Return top process (read-only)
const core::Process& Stack::peek() const {
    if (isEmpty()) {
        throw std::underflow_error("Cannot peek into an empty Stack.");
    }

    return top_->data;
}

// Check whether stack is empty
bool Stack::isEmpty() const noexcept {
    return size_ == 0;
}

// Return number of elements
std::size_t Stack::getSize() const noexcept {
    return size_;
}

// Delete all nodes
void Stack::clear() noexcept {
    while (top_ != nullptr) {
        Node* temp = top_;
        top_ = top_->next;
        delete temp;
    }

    size_ = 0;
}

// Swap two stacks
void Stack::swap(Stack& other) noexcept {
    std::swap(top_, other.top_);
    std::swap(size_, other.size_);
}

} // namespace dsa