#ifndef DSA_CIRCULAR_QUEUE_HPP
#define DSA_CIRCULAR_QUEUE_HPP

#include "core/Process.hpp"

#include <cstddef>

namespace dsa {

class CircularQueue {
private:
    core::Process* arr_;
    std::size_t front_;
    std::size_t rear_;
    std::size_t size_;
    std::size_t capacity_;

public:
    // Creates a circular queue with the given capacity.
    explicit CircularQueue(std::size_t capacity);

    // Releases the dynamically allocated array.
    ~CircularQueue() noexcept;

    // Deep copy operations.
    CircularQueue(const CircularQueue& other);
    CircularQueue& operator=(const CircularQueue& other);

    // Move operations.
    CircularQueue(CircularQueue&& other) noexcept;
    CircularQueue& operator=(CircularQueue&& other) noexcept;

    // Inserts a process at the rear.
    // Throws overflow_error when the queue is full.
    void enqueue(const core::Process& process);

    // Removes and returns the front process.
    // Throws underflow_error when empty.
    core::Process dequeue();

    // Returns the front process without removing it.
    // Throws underflow_error when empty.
    core::Process& peek();
    const core::Process& peek() const;

    bool isEmpty() const noexcept;
    bool isFull() const noexcept;

    std::size_t getSize() const noexcept;
    std::size_t getCapacity() const noexcept;

    // Removes all elements without releasing the array.
    void clear() noexcept;

private:
    void swap(CircularQueue& other) noexcept;
};

} // namespace dsa

#endif // DSA_CIRCULAR_QUEUE_HPP