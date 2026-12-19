
#include "../../include/dsa/BinarySearchTree.hpp"

#include <utility>

namespace dsa {

BinarySearchTree::BinarySearchTree()
    : root_(nullptr), size_(0) {}

BinarySearchTree::~BinarySearchTree() {
    clear();
}

// Deep copy constructor
BinarySearchTree::BinarySearchTree(const BinarySearchTree& other)
    : root_(nullptr), size_(0) {
    root_ = copyTree(other.root_);
    size_ = other.size_;
}

// Copy assignment
BinarySearchTree& BinarySearchTree::operator=(const BinarySearchTree& other) {
    if (this != &other) {
        BinarySearchTree temp(other);
        *this = std::move(temp);
    }
    return *this;
}

// Move constructor
BinarySearchTree::BinarySearchTree(BinarySearchTree&& other) noexcept
    : root_(other.root_), size_(other.size_) {
    other.root_ = nullptr;
    other.size_ = 0;
}

// Move assignment
BinarySearchTree& BinarySearchTree::operator=(BinarySearchTree&& other) noexcept {
    if (this != &other) {
        clear();

        root_ = other.root_;
        size_ = other.size_;

        other.root_ = nullptr;
        other.size_ = 0;
    }
    return *this;
}

// Insert a process into the BST
bool BinarySearchTree::insert(const core::Process& process) {
    if (search(process.getProcessId()) != nullptr) {
        return false;
    }

    root_ = insertNode(root_, process);
    ++size_;
    return true;
}

BinarySearchTree::Node* BinarySearchTree::insertNode(
    Node* node, const core::Process& process) {

    if (node == nullptr) {
        return new Node(process);
    }

    if (process.getProcessId() < node->data.getProcessId()) {
        node->left = insertNode(node->left, process);
    } else {
        node->right = insertNode(node->right, process);
    }

    return node;
}

// Search for a process
core::Process* BinarySearchTree::search(const std::string& processId) {
    Node* result = searchNode(root_, processId);
    return result == nullptr ? nullptr : &result->data;
}

const core::Process* BinarySearchTree::search(
    const std::string& processId) const {

    Node* result = searchNode(root_, processId);
    return result == nullptr ? nullptr : &result->data;
}

BinarySearchTree::Node* BinarySearchTree::searchNode(
    Node* node, const std::string& processId) const {

    if (node == nullptr) {
        return nullptr;
    }

    if (processId == node->data.getProcessId()) {
        return node;
    }

    if (processId < node->data.getProcessId()) {
        return searchNode(node->left, processId);
    }

    return searchNode(node->right, processId);
}

// Find the smallest node in a subtree
BinarySearchTree::Node* BinarySearchTree::findMinimum(Node* node) const {
    while (node != nullptr && node->left != nullptr) {
        node = node->left;
    }
    return node;
}

// Remove a process
bool BinarySearchTree::remove(const std::string& processId) {
    if (search(processId) == nullptr) {
        return false;
    }

    root_ = removeNode(root_, processId);
    --size_;
    return true;
}

BinarySearchTree::Node* BinarySearchTree::removeNode(
    Node* node, const std::string& processId) {

    if (node == nullptr) {
        return nullptr;
    }

    if (processId < node->data.getProcessId()) {
        node->left = removeNode(node->left, processId);
    } else if (processId > node->data.getProcessId()) {
        node->right = removeNode(node->right, processId);
    } else {
        // Case 1: No left child
        if (node->left == nullptr) {
            Node* replacement = node->right;
            delete node;
            return replacement;
        }

        // Case 2: No right child
        if (node->right == nullptr) {
            Node* replacement = node->left;
            delete node;
            return replacement;
        }

        // Case 3: Two children
        Node* successor = findMinimum(node->right);
        node->data = successor->data;
        node->right = removeNode(
            node->right, successor->data.getProcessId());
    }

    return node;
}

// Inorder traversal: Left -> Root -> Right
void BinarySearchTree::inorderTraversal(
    const std::function<void(const core::Process&)>& visit) const {

    if (!visit) {
        return;
    }

    inorderNode(root_, visit);
}

void BinarySearchTree::inorderNode(
    Node* node,
    const std::function<void(const core::Process&)>& visit) const {

    if (node == nullptr) {
        return;
    }

    inorderNode(node->left, visit);
    visit(node->data);
    inorderNode(node->right, visit);
}

// Preorder structural traversal: Root -> Left -> Right
void BinarySearchTree::preorderLinks(
    const std::function<void(const std::string&, const std::string&, const std::string&)>& visit) const {

    if (!visit) {
        return;
    }

    preorderLinksNode(root_, visit);
}

void BinarySearchTree::preorderLinksNode(
    Node* node,
    const std::function<void(const std::string&, const std::string&, const std::string&)>& visit) const {

    if (node == nullptr) {
        return;
    }

    const std::string leftId = node->left != nullptr ? node->left->data.getProcessId() : "";
    const std::string rightId = node->right != nullptr ? node->right->data.getProcessId() : "";

    visit(node->data.getProcessId(), leftId, rightId);
    preorderLinksNode(node->left, visit);
    preorderLinksNode(node->right, visit);
}

// Deep copy of a subtree
BinarySearchTree::Node* BinarySearchTree::copyTree(Node* node) {
    if (node == nullptr) {
        return nullptr;
    }

    Node* newNode = new Node(node->data);

    try {
        newNode->left = copyTree(node->left);
        newNode->right = copyTree(node->right);
    } catch (...) {
        clearNode(newNode);
        throw;
    }

    return newNode;
}

// Delete all nodes in a subtree
void BinarySearchTree::clearNode(Node* node) noexcept {
    if (node == nullptr) {
        return;
    }

    clearNode(node->left);
    clearNode(node->right);
    delete node;
}

std::size_t BinarySearchTree::getSize() const noexcept {
    return size_;
}

bool BinarySearchTree::isEmpty() const noexcept {
    return size_ == 0;
}

void BinarySearchTree::clear() noexcept {
    clearNode(root_);
    root_ = nullptr;
    size_ = 0;
}

} // namespace dsa
