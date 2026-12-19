#include "dsa/DoublyLinkedList.hpp"

#include <stdexcept>
#include <utility>

namespace dsa {

DoublyLinkedList::Node::Node(
    const core::Process& process,
    Node* prevNode,
    Node* nextNode)
    : data(process),
      prev(prevNode),
      next(nextNode) {}

DoublyLinkedList::DoublyLinkedList() noexcept
    : head_(nullptr),
      tail_(nullptr),
      size_(0) {}

DoublyLinkedList::~DoublyLinkedList() noexcept {
    clear();
}

DoublyLinkedList::DoublyLinkedList(const DoublyLinkedList& other)
    : head_(nullptr),
      tail_(nullptr),
      size_(0) {
    // Copy into a temporary list first so any allocation failure leaves no leaks.
    DoublyLinkedList temp;
    for (const Node* current = other.head_; current != nullptr; current = current->next) {
        Node* newNode = new Node(current->data, temp.tail_, nullptr);
        if (temp.tail_ != nullptr) {
            temp.tail_->next = newNode;
        } else {
            temp.head_ = newNode;
        }
        temp.tail_ = newNode;
        ++temp.size_;
    }
    swap(temp);
}

DoublyLinkedList& DoublyLinkedList::operator=(const DoublyLinkedList& other) {
    if (this != &other) {
        // Copy-and-swap guarantees self-assignment safety and strong exception safety.
        DoublyLinkedList temp(other);
        swap(temp);
    }
    return *this;
}

DoublyLinkedList::DoublyLinkedList(DoublyLinkedList&& other) noexcept
    : head_(other.head_),
      tail_(other.tail_),
      size_(other.size_) {
    other.head_ = nullptr;
    other.tail_ = nullptr;
    other.size_ = 0;
}

DoublyLinkedList& DoublyLinkedList::operator=(DoublyLinkedList&& other) noexcept {
    if (this != &other) {
        clear();
        head_ = other.head_;
        tail_ = other.tail_;
        size_ = other.size_;

        other.head_ = nullptr;
        other.tail_ = nullptr;
        other.size_ = 0;
    }
    return *this;
}

void DoublyLinkedList::insertAtBeginning(const core::Process& process) {
    if (findNode(process.getProcessId()) != nullptr) {
        throw std::invalid_argument(
            "Duplicate processId '" + process.getProcessId() + "' cannot be inserted.");
    }

    Node* newNode = new Node(process, nullptr, head_);
    if (head_ != nullptr) {
        head_->prev = newNode;
    } else {
        // List was empty, so the new node is also the tail.
        tail_ = newNode;
    }
    head_ = newNode;
    ++size_;
}

void DoublyLinkedList::insertAtEnd(const core::Process& process) {
    if (findNode(process.getProcessId()) != nullptr) {
        throw std::invalid_argument(
            "Duplicate processId '" + process.getProcessId() + "' cannot be inserted.");
    }

    Node* newNode = new Node(process, tail_, nullptr);
    if (tail_ != nullptr) {
        tail_->next = newNode;
    } else {
        // List was empty, so the new node is also the head.
        head_ = newNode;
    }
    tail_ = newNode;
    ++size_;
}

bool DoublyLinkedList::deleteById(const std::string& processId) noexcept {
    Node* target = findNode(processId);
    if (target == nullptr) {
        return false;
    }

    // Relink predecessor (or update head_ when deleting the first node).
    if (target->prev != nullptr) {
        target->prev->next = target->next;
    } else {
        head_ = target->next;
    }

    // Relink successor (or update tail_ when deleting the last node).
    if (target->next != nullptr) {
        target->next->prev = target->prev;
    } else {
        tail_ = target->prev;
    }

    delete target;
    --size_;
    return true;
}

core::Process* DoublyLinkedList::searchById(const std::string& processId) noexcept {
    Node* match = findNode(processId);
    return match != nullptr ? &match->data : nullptr;
}

const core::Process* DoublyLinkedList::searchById(const std::string& processId) const noexcept {
    const Node* match = findNode(processId);
    return match != nullptr ? &match->data : nullptr;
}

void DoublyLinkedList::traverseForward(const ConstVisitor& visit) const {
    if (!visit) {
        return;
    }
    for (const Node* current = head_; current != nullptr; current = current->next) {
        visit(current->data);
    }
}

void DoublyLinkedList::traverseBackward(const ConstVisitor& visit) const {
    if (!visit) {
        return;
    }
    for (const Node* current = tail_; current != nullptr; current = current->prev) {
        visit(current->data);
    }
}

std::size_t DoublyLinkedList::getProcessCount() const noexcept {
    return size_;
}

bool DoublyLinkedList::isEmpty() const noexcept {
    return size_ == 0;
}

void DoublyLinkedList::clear() noexcept {
    Node* current = head_;
    while (current != nullptr) {
        Node* nextNode = current->next;
        delete current;
        current = nextNode;
    }
    head_ = nullptr;
    tail_ = nullptr;
    size_ = 0;
}

DoublyLinkedList::Node* DoublyLinkedList::findNode(const std::string& processId) const noexcept {
    for (Node* current = head_; current != nullptr; current = current->next) {
        if (current->data.getProcessId() == processId) {
            return current;
        }
    }
    return nullptr;
}

void DoublyLinkedList::swap(DoublyLinkedList& other) noexcept {
    std::swap(head_, other.head_);
    std::swap(tail_, other.tail_);
    std::swap(size_, other.size_);
}

} // namespace dsa
