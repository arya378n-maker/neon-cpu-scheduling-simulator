#include "core/Process.hpp"

#include <cctype>
#include <stdexcept>

namespace core {

namespace {

bool isBlank(const std::string& text) noexcept {
    for (unsigned char ch : text) {
        if (!std::isspace(ch)) {
            return false;
        }
    }
    return true;
}

void validateProcessId(const std::string& processId) {
    if (processId.empty() || isBlank(processId)) {
        throw std::invalid_argument("processId must be non-empty and not whitespace-only.");
    }
}

void validateNonNegative(int value, const char* fieldName) {
    if (value < 0) {
        throw std::invalid_argument(std::string(fieldName) + " must be non-negative.");
    }
}

void validatePositive(int value, const char* fieldName) {
    if (value <= 0) {
        throw std::invalid_argument(std::string(fieldName) + " must be greater than zero.");
    }
}

} // namespace

Process::Process()
    : processId_(),
      arrivalTime_(0),
      burstTime_(0),
      remainingTime_(0),
      startTime_(UNSET),
      completionTime_(UNSET),
      turnaroundTime_(UNSET),
      waitingTime_(UNSET),
      responseTime_(UNSET) {}

Process::Process(const std::string& processId, int arrivalTime, int burstTime)
    : processId_(),
      arrivalTime_(0),
      burstTime_(0),
      remainingTime_(0),
      startTime_(UNSET),
      completionTime_(UNSET),
      turnaroundTime_(UNSET),
      waitingTime_(UNSET),
      responseTime_(UNSET) {
    validateProcessId(processId);
    validateNonNegative(arrivalTime, "arrivalTime");
    validatePositive(burstTime, "burstTime");

    processId_ = processId;
    arrivalTime_ = arrivalTime;
    burstTime_ = burstTime;
    remainingTime_ = burstTime;
}

const std::string& Process::getProcessId() const noexcept {
    return processId_;
}

int Process::getArrivalTime() const noexcept {
    return arrivalTime_;
}

int Process::getBurstTime() const noexcept {
    return burstTime_;
}

int Process::getRemainingTime() const noexcept {
    return remainingTime_;
}

int Process::getStartTime() const noexcept {
    return startTime_;
}

int Process::getCompletionTime() const noexcept {
    return completionTime_;
}

int Process::getTurnaroundTime() const noexcept {
    return turnaroundTime_;
}

int Process::getWaitingTime() const noexcept {
    return waitingTime_;
}

int Process::getResponseTime() const noexcept {
    return responseTime_;
}

bool Process::hasStarted() const noexcept {
    return startTime_ != UNSET;
}

bool Process::isCompleted() const noexcept {
    return completionTime_ != UNSET;
}

void Process::setProcessId(const std::string& processId) {
    validateProcessId(processId);
    processId_ = processId;
}

void Process::setArrivalTime(int arrivalTime) {
    validateNonNegative(arrivalTime, "arrivalTime");
    if (hasStarted() && startTime_ < arrivalTime) {
        throw std::invalid_argument("arrivalTime cannot be greater than startTime.");
    }
    if (isCompleted() && completionTime_ < arrivalTime) {
        throw std::invalid_argument("arrivalTime cannot be greater than completionTime.");
    }
    arrivalTime_ = arrivalTime;
}

void Process::setBurstTime(int burstTime) {
    if (hasStarted()) {
        throw std::logic_error("burstTime cannot be modified after a process has started.");
    }
    validatePositive(burstTime, "burstTime");
    burstTime_ = burstTime;
    remainingTime_ = burstTime;
}

void Process::setRemainingTime(int remainingTime) {
    validateNonNegative(remainingTime, "remainingTime");
    if (remainingTime > burstTime_) {
        throw std::invalid_argument("remainingTime cannot exceed burstTime.");
    }
    remainingTime_ = remainingTime;
}

void Process::setStartTime(int startTime) {
    validateNonNegative(startTime, "startTime");
    if (startTime < arrivalTime_) {
        throw std::invalid_argument("startTime cannot be earlier than arrivalTime.");
    }
    if (isCompleted() && startTime > completionTime_) {
        throw std::invalid_argument("startTime cannot be later than completionTime.");
    }
    startTime_ = startTime;
}

void Process::setCompletionTime(int completionTime) {
    validateNonNegative(completionTime, "completionTime");
    if (completionTime < arrivalTime_) {
        throw std::invalid_argument("completionTime cannot be earlier than arrivalTime.");
    }
    if (hasStarted() && completionTime < startTime_) {
        throw std::invalid_argument("completionTime cannot be earlier than startTime.");
    }
    completionTime_ = completionTime;
}

void Process::setTurnaroundTime(int turnaroundTime) {
    validateNonNegative(turnaroundTime, "turnaroundTime");
    turnaroundTime_ = turnaroundTime;
}

void Process::setWaitingTime(int waitingTime) {
    validateNonNegative(waitingTime, "waitingTime");
    waitingTime_ = waitingTime;
}

void Process::setResponseTime(int responseTime) {
    validateNonNegative(responseTime, "responseTime");
    responseTime_ = responseTime;
}

void Process::resetRuntimeState() noexcept {
    remainingTime_ = burstTime_;
    startTime_ = UNSET;
    completionTime_ = UNSET;
    turnaroundTime_ = UNSET;
    waitingTime_ = UNSET;
    responseTime_ = UNSET;
}

} // namespace core
