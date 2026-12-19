
cmake_minimum_required(VERSION 3.16)

project(CPUSchedulingSimulator LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Compiler warnings
add_compile_options(-Wall -Wextra -Wpedantic)

# Main backend executable
add_executable(cpu_scheduling_simulator
    src/main.cpp
    src/core/Process.cpp

    # DSA implementations
    src/dsa/DoublyLinkedList.cpp
    src/dsa/Queue.cpp
    src/dsa/CircularQueue.cpp
    src/dsa/Stack.cpp
    src/dsa/BinarySearchTree.cpp

    # CPU Scheduling algorithms
    src/schedulers/Scheduler.cpp
)

target_include_directories(cpu_scheduling_simulator
    PRIVATE include
)

# Enable testing
enable_testing()

# Process unit test executable
add_executable(process_tests
    ../tests/core/ProcessTests.cpp
    src/core/Process.cpp
)

target_include_directories(process_tests
    PRIVATE include
)

# Register Process test
add_test(
    NAME ProcessTests
    COMMAND process_tests
)
