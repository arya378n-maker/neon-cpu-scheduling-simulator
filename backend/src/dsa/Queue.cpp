#include "dsa/Queue.hpp"

#include <stdexcept>
#include <utility>

namespace dsa {

// Node constructor
Queue::Node::Node(const core::Process& process)
    : data(process), next(nullptr) {}

// Queue constructor
Queue::Queue() noexcept
    : front_(nullptr), rear_(nullptr), size_(0) {}

// Queue destructor
Queue::~Queue() noexcept {
    clear();
}

// Deep copy constructor
Queue::Queue(const Queue& other)
    : front_(nullptr), rear_(nullptr), size_(0) {

    Queue temp;

    Node* current = other.front_;

    while (current != nullptr) {
        temp.enqueue(current->data);
        current = current->next;
    }

    swap(temp);
}

// Copy assignment using copy-and-swap
Queue& Queue::operator=(const Queue& other) {
    if (this != &other) {
        Queue temp(other);
        swap(temp);
    }

    return *this;
}

// Move constructor
Queue::Queue(Queue&& other) noexcept
    : front_(other.front_),
      rear_(other.rear_),
      size_(other.size_) {

    other.front_ = nullptr;
    other.rear_ = nullptr;
    other.size_ = 0;
}

// Move assignment
Queue& Queue::operator=(Queue&& other) noexcept {
    if (this != &other) {
        clear();

        front_ = other.front_;
        rear_ = other.rear_;
        size_ = other.size_;

        other.front_ = nullptr;
        other.rear_ = nullptr;
        other.size_ = 0;
    }

    return *this;
}

// Insert process at the rear
void Queue::enqueue(const core::Process& process) {
    Node* newNode = new Node(process);

    if (isEmpty()) {
        front_ = newNode;
        rear_ = newNode;
    } else {
        rear_->next = newNode;
        rear_ = newNode;
    }

    ++size_;
}

// Remove and return the front process
core::Process Queue::dequeue() {
    if (isEmpty()) {
        throw std::underflow_error("Cannot dequeue from an empty queue.");
    }

    Node* temp = front_;

    // Copy the process before deleting its node.
    core::Process removedProcess = temp->data;

    front_ = front_->next;

    // If the last node was removed, rear must also become nullptr.
    if (front_ == nullptr) {
        rear_ = nullptr;
    }

    delete temp;
    --size_;

    return removedProcess;
}

// Return front process (modifiable)
core::Process& Queue::peek() {
    if (isEmpty()) {
        throw std::underflow_error("Cannot peek into an empty queue.");
    }

    return front_->data;
}

// Return front process (read-only)
const core::Process& Queue::peek() const {
    if (isEmpty()) {
        throw std::underflow_error("Cannot peek into an empty queue.");
    }

    return front_->data;
}

// Check whether queue is empty
bool Queue::isEmpty() const noexcept {
    return size_ == 0;
}

// Return number of processes
std::size_t Queue::getSize() const noexcept {
    return size_;
}

// Delete all nodes
void Queue::clear() noexcept {
    while (front_ != nullptr) {
        Node* temp = front_;
        front_ = front_->next;
        delete temp;
    }

    rear_ = nullptr;
    size_ = 0;
}

// Exchange ownership of both queues
void Queue::swap(Queue& other) noexcept {
    std::swap(front_, other.front_);
    std::swap(rear_, other.rear_);
    std::swap(size_, other.size_);
}

} // namespace dsa