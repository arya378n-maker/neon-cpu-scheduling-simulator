
#ifndef DSA_BINARY_SEARCH_TREE_HPP
#define DSA_BINARY_SEARCH_TREE_HPP

#include "../core/Process.hpp"
#include <cstddef>
#include <functional>
#include <string>

namespace dsa {

class BinarySearchTree {
private:
    struct Node {
        core::Process data;
        Node* left;
        Node* right;

        explicit Node(const core::Process& process)
            : data(process), left(nullptr), right(nullptr) {}
    };

    Node* root_;
    std::size_t size_;

    Node* insertNode(Node* node, const core::Process& process);
    Node* searchNode(Node* node, const std::string& processId) const;
    Node* removeNode(Node* node, const std::string& processId);
    Node* findMinimum(Node* node) const;
    void clearNode(Node* node) noexcept;
    void inorderNode(Node* node,
                     const std::function<void(const core::Process&)>& visit) const;
    void preorderLinksNode(
        Node* node,
        const std::function<void(const std::string&, const std::string&, const std::string&)>& visit) const;
    Node* copyTree(Node* node);

public:
    BinarySearchTree();
    ~BinarySearchTree();

    // Prevent accidental shallow copying of tree nodes.
    BinarySearchTree(const BinarySearchTree& other);
    BinarySearchTree& operator=(const BinarySearchTree& other);

    BinarySearchTree(BinarySearchTree&& other) noexcept;
    BinarySearchTree& operator=(BinarySearchTree&& other) noexcept;

    // Insert a process. Returns false if the ID already exists.
    bool insert(const core::Process& process);

    // Search for a process using its ID.
    core::Process* search(const std::string& processId);
    const core::Process* search(const std::string& processId) const;

    // Remove a process using its ID.
    bool remove(const std::string& processId);

    // Visit processes in sorted Process ID order.
    void inorderTraversal(
        const std::function<void(const core::Process&)>& visit) const;

    // Visit nodes in preorder with (processId, leftChildId, rightChildId).
    // Empty strings indicate missing children.
    void preorderLinks(
        const std::function<void(const std::string&, const std::string&, const std::string&)>& visit) const;

    std::size_t getSize() const noexcept;
    bool isEmpty() const noexcept;

    void clear() noexcept;
};

} // namespace dsa

#endif // DSA_BINARY_SEARCH_TREE_HPP
