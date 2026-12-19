#ifndef CORE_PROCESS_HPP
#define CORE_PROCESS_HPP

#include <string>

namespace core {

class Process {
public:
    // Sentinel value indicating a timing or metric field has not been assigned yet.
    static constexpr int UNSET = -1;

    // Default constructor: creates a safe placeholder instance (useful for array-backed DSA).
    Process();

    // Parameterized constructor: validates inputs and safely initializes runtime fields.
    Process(const std::string& processId, int arrivalTime, int burstTime);

    // Getters
    const std::string& getProcessId() const noexcept;
    int getArrivalTime() const noexcept;
    int getBurstTime() const noexcept;
    int getRemainingTime() const noexcept;
    int getStartTime() const noexcept;
    int getCompletionTime() const noexcept;
    int getTurnaroundTime() const noexcept;
    int getWaitingTime() const noexcept;
    int getResponseTime() const noexcept;

    // Lifecycle queries
    bool hasStarted() const noexcept;
    bool isCompleted() const noexcept;

    // Setters (with validation)
    void setProcessId(const std::string& processId);
    void setArrivalTime(int arrivalTime);
    void setBurstTime(int burstTime);
    void setRemainingTime(int remainingTime);
    void setStartTime(int startTime);
    void setCompletionTime(int completionTime);
    void setTurnaroundTime(int turnaroundTime);
    void setWaitingTime(int waitingTime);
    void setResponseTime(int responseTime);

    // Resets runtime and calculated metric fields back to their initial safe values.
    void resetRuntimeState() noexcept;

private:
    std::string processId_;
    int arrivalTime_;
    int burstTime_;
    int remainingTime_;
    int startTime_;
    int completionTime_;
    int turnaroundTime_;
    int waitingTime_;
    int responseTime_;
};

} // namespace core

#endif // CORE_PROCESS_HPP
