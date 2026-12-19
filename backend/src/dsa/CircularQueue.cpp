#include "dsa/CircularQueue.hpp"

#include <stdexcept>
#include <utility>

namespace dsa {

// Constructor
CircularQueue::CircularQueue(std::size_t capacity)
    : arr_(nullptr),
      front_(0),
      rear_(capacity > 0 ? capacity - 1 : 0),
      size_(0),
      capacity_(capacity) {

    if (capacity == 0) {
        throw std::invalid_argument(
            "Circular Queue capacity must be greater than zero.");
    }

    arr_ = new core::Process[capacity_];
}

// Destructor
CircularQueue::~CircularQueue() noexcept {
    delete[] arr_;
}

// Deep copy constructor
CircularQueue::CircularQueue(const CircularQueue& other)
    : arr_(nullptr),
      front_(0),
      rear_(other.capacity_ > 0 ? other.capacity_ - 1 : 0),
      size_(other.size_),
      capacity_(other.capacity_) {

    if (capacity_ == 0) {
        return;
    }

    arr_ = new core::Process[capacity_];

    try {
        // Copy processes in their logical FIFO order.
        for (std::size_t i = 0; i < size_; ++i) {
            arr_[i] =
                other.arr_[(other.front_ + i) % other.capacity_];
        }
    } catch (...) {
        delete[] arr_;
        arr_ = nullptr;
        throw;
    }

    front_ = 0;
    rear_ = (size_ == 0) ? capacity_ - 1 : size_ - 1;
}

// Copy assignment using copy-and-swap
CircularQueue& CircularQueue::operator=(const CircularQueue& other) {
    if (this != &other) {
        CircularQueue temp(other);
        swap(temp);
    }

    return *this;
}

// Move constructor
CircularQueue::CircularQueue(CircularQueue&& other) noexcept
    : arr_(other.arr_),
      front_(other.front_),
      rear_(other.rear_),
      size_(other.size_),
      capacity_(other.capacity_) {

    other.arr_ = nullptr;
    other.front_ = 0;
    other.rear_ = 0;
    other.size_ = 0;
    other.capacity_ = 0;
}

// Move assignment
CircularQueue& CircularQueue::operator=(CircularQueue&& other) noexcept {
    if (this != &other) {
        delete[] arr_;

        arr_ = other.arr_;
        front_ = other.front_;
        rear_ = other.rear_;
        size_ = other.size_;
        capacity_ = other.capacity_;

        other.arr_ = nullptr;
        other.front_ = 0;
        other.rear_ = 0;
        other.size_ = 0;
        other.capacity_ = 0;
    }

    return *this;
}

// Insert a process at the rear
void CircularQueue::enqueue(const core::Process& process) {
    if (isFull()) {
        throw std::overflow_error("Circular Queue is full.");
    }

    if (arr_ == nullptr) {
        throw std::logic_error(
            "Cannot enqueue into a moved-from Circular Queue.");
    }

    if (isEmpty()) {
        // First element occupies index zero.
        front_ = 0;
        rear_ = 0;
    } else {
        // Move rear forward circularly.
        rear_ = (rear_ + 1) % capacity_;
    }

    arr_[rear_] = process;
    ++size_;
}

// Remove and return the front process
core::Process CircularQueue::dequeue() {
    if (isEmpty()) {
        throw std::underflow_error(
            "Cannot dequeue from an empty Circular Queue.");
    }

    core::Process removedProcess = arr_[front_];

    --size_;

    if (size_ == 0) {
        // Queue becomes empty.
        front_ = 0;
        rear_ = capacity_ - 1;
    } else {
        // Move front forward circularly.
        front_ = (front_ + 1) % capacity_;
    }

    return removedProcess;
}

// Return front process without removing it
core::Process& CircularQueue::peek() {
    if (isEmpty()) {
        throw std::underflow_error(
            "Cannot peek into an empty Circular Queue.");
    }

    return arr_[front_];
}

// Const version of peek
const core::Process& CircularQueue::peek() const {
    if (isEmpty()) {
        throw std::underflow_error(
            "Cannot peek into an empty Circular Queue.");
    }

    return arr_[front_];
}

// Check whether queue is empty
bool CircularQueue::isEmpty() const noexcept {
    return size_ == 0;
}

// Check whether queue is full
bool CircularQueue::isFull() const noexcept {
    return size_ == capacity_;
}

// Return current number of elements
std::size_t CircularQueue::getSize() const noexcept {
    return size_;
}

// Return maximum capacity
std::size_t CircularQueue::getCapacity() const noexcept {
    return capacity_;
}

// Remove all elements but retain allocated memory
void CircularQueue::clear() noexcept {
    size_ = 0;
    front_ = 0;
    rear_ = (capacity_ > 0) ? capacity_ - 1 : 0;
}

// Swap two Circular Queue objects
void CircularQueue::swap(CircularQueue& other) noexcept {
    std::swap(arr_, other.arr_);
    std::swap(front_, other.front_);
    std::swap(rear_, other.rear_);
    std::swap(size_, other.size_);
    std::swap(capacity_, other.capacity_);
}

} // namespace dsa