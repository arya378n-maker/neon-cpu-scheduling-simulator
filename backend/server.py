
import json
import os
import subprocess
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


# Project paths
BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_DIR = BACKEND_DIR.parent
FRONTEND_DIR = PROJECT_DIR / "frontend"
EXECUTABLE = BACKEND_DIR / "build" / "cpu_simulator"

# Hosting configuration
HOST = "0.0.0.0"
PORT = int(os.environ.get("PORT", 8000))


class SimulatorHandler(SimpleHTTPRequestHandler):

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(FRONTEND_DIR), **kwargs)

    def send_json(self, status_code, data):
        response = json.dumps(data).encode("utf-8")

        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(response)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

        self.wfile.write(response)

    def do_GET(self):
        if self.path == "/api/health":
            self.send_json(200, {
                "success": True,
                "message": "CPU Scheduling Simulator server is running."
            })
            return

        if self.path == "/":
            self.path = "/index.html"

        super().do_GET()

    def do_POST(self):
        if self.path != "/api/simulate":
            self.send_json(404, {
                "success": False,
                "error": "API endpoint not found."
            })
            return

        try:
            content_length = int(self.headers.get("Content-Length", 0))

            if content_length <= 0 or content_length > 100000:
                raise ValueError("Invalid request size.")

            request_data = json.loads(
                self.rfile.read(content_length).decode("utf-8")
            )

            algorithm = request_data.get("algorithm", "")
            processes = request_data.get("processes", [])
            quantum = request_data.get("quantum", 0)

            if algorithm not in ("FCFS", "SJF", "RR"):
                raise ValueError("Choose FCFS, SJF or RR.")

            if not isinstance(processes, list) or not processes:
                raise ValueError("Add at least one process.")

            if len(processes) > 100:
                raise ValueError("Maximum 100 processes are allowed.")

            input_lines = []

            for process in processes:
                process_id = str(process["processId"]).strip()
                arrival = process["arrivalTime"]
                burst = process["burstTime"]

                if not process_id or len(process_id) > 30:
                    raise ValueError(
                        "Process ID must contain 1 to 30 characters."
                    )

                if not isinstance(arrival, int) or isinstance(arrival, bool):
                    raise ValueError("Arrival time must be an integer.")

                if not isinstance(burst, int) or isinstance(burst, bool):
                    raise ValueError("Burst time must be an integer.")

                if arrival < 0 or burst <= 0:
                    raise ValueError(
                        "Arrival time must be non-negative and burst time must be positive."
                    )

                if any(ch.isspace() for ch in process_id):
                    raise ValueError("Process ID cannot contain spaces.")

                input_lines.append(
                    f"{process_id} {arrival} {burst}"
                )

            if algorithm == "RR":
                if (
                    not isinstance(quantum, int)
                    or isinstance(quantum, bool)
                    or quantum <= 0
                ):
                    raise ValueError(
                        "Round Robin requires a positive integer time quantum."
                    )

            if not EXECUTABLE.exists():
                raise RuntimeError(
                    "C++ executable not found. Compile the backend first."
                )

            command = [str(EXECUTABLE), algorithm]

            if algorithm == "RR":
                command.append(str(quantum))

            completed = subprocess.run(
                command,
                input="\n".join(input_lines) + "\n",
                capture_output=True,
                text=True,
                timeout=10
            )

            result = json.loads(completed.stdout)

            if completed.returncode != 0:
                self.send_json(400, result)
                return

            self.send_json(200, result)

        except (ValueError, KeyError, TypeError, json.JSONDecodeError) as error:
            self.send_json(400, {
                "success": False,
                "error": str(error)
            })

        except subprocess.TimeoutExpired:
            self.send_json(504, {
                "success": False,
                "error": "Scheduling request timed out."
            })

        except Exception as error:
            self.send_json(500, {
                "success": False,
                "error": str(error)
            })


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), SimulatorHandler)

    print("=" * 50)
    print("CPU SCHEDULING SIMULATOR")
    print("=" * 50)
    print(f"Server listening on {HOST}:{PORT}")
    print(f"Local access: http://127.0.0.1:{PORT}")
    print("Press Ctrl+C to stop the server.")
    print("=" * 50)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()
